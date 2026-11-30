import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';

const now = () => new Date().toISOString();

const signupProfile = (uid: string) => ({
  name: `Cat ${uid}`,
  handle: uid,
  description: '',
  createdAt: now(),
});

const profileUpdate = () => ({
  name: 'Kiku the Great',
  handle: 'kiku',
  description: 'Naps a lot',
  image: 'https://res.cloudinary.com/demo/image/upload/kiku.jpg',
  updatedAt: now(),
});

const newPost = (uid: string, postId: string) => ({
  id: postId,
  userId: uid,
  title: 'Nap time',
  image: 'https://res.cloudinary.com/demo/image/upload/nap.jpg',
  description: 'Sunbeam',
  favorites: 0,
  comments: [],
  createdAt: now(),
});

let testEnv: RulesTestEnvironment;

const as = (uid: string) => testEnv.authenticatedContext(uid).firestore();
const guest = () => testEnv.unauthenticatedContext().firestore();

beforeAll(async () => {
  testEnv = await initializeTestEnvironment({
    projectId: 'demo-catspace',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  });
});

afterAll(async () => {
  await testEnv.cleanup();
});

beforeEach(async () => {
  await testEnv.clearFirestore();
  await testEnv.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore();
    await db.doc('users/alice').set(signupProfile('alice'));
    await db.doc('users/bob').set(signupProfile('bob'));
    await db.doc('users/bob/posts/post1').set(newPost('bob', 'post1'));
    await db.doc('users/bob/posts/post1/favorites/carol').set({ userId: 'carol', favoritedAt: now() });
    await db.doc('users/carol/favorites/post1').set({ postId: 'post1', postOwnerId: 'bob', favoritedAt: now() });
    await db.doc('users/bob/following/carol').set({ userId: 'carol', followedAt: now() });
    await db.doc('users/bob/followers/carol').set({ userId: 'carol', followedAt: now() });
    await db.doc('profiles/legacy').set({ handle: 'legacy' });
  });
});

describe('reads', () => {
  it.each([
    'users/bob',
    'users/bob/posts/post1',
    'users/bob/posts/post1/favorites/carol',
    'users/carol/favorites/post1',
    'users/bob/following/carol',
    'users/bob/followers/carol',
  ])('lets guests read %s', async (path) => {
    await assertSucceeds(guest().doc(path).get());
  });

  it('lets guests list users and posts', async () => {
    await assertSucceeds(guest().collection('users').get());
    await assertSucceeds(guest().collection('users/bob/posts').get());
  });

  it('blocks the unused profiles collection', async () => {
    await assertFails(guest().doc('profiles/legacy').get());
    await assertFails(as('alice').doc('profiles/legacy').get());
    await assertFails(as('alice').doc('profiles/new').set({ handle: 'x' }));
  });
});

describe('user profiles', () => {
  it('lets a user create their own profile at signup', async () => {
    await assertSucceeds(as('dave').doc('users/dave').set(signupProfile('dave')));
  });

  it('blocks creating a profile for someone else or as a guest', async () => {
    await assertFails(as('dave').doc('users/erin').set(signupProfile('erin')));
    await assertFails(guest().doc('users/dave').set(signupProfile('dave')));
  });

  it('blocks extra fields at signup', async () => {
    await assertFails(as('dave').doc('users/dave').set({ ...signupProfile('dave'), admin: true }));
  });

  it('blocks storing an email in the public profile', async () => {
    await assertFails(
      as('dave').doc('users/dave').set({ ...signupProfile('dave'), email: 'dave@example.com' }),
    );
  });

  it('lets a user edit their own profile fields', async () => {
    await assertSucceeds(as('alice').doc('users/alice').update(profileUpdate()));
  });

  it("blocks editing someone else's profile", async () => {
    await assertFails(as('alice').doc('users/bob').update(profileUpdate()));
  });

  it.each([
    ['email', { email: 'new@example.com' }],
    ['createdAt', { createdAt: now() }],
    ['an unknown field', { followers: ['alice'] }],
  ])('blocks changing %s', async (_, change) => {
    await assertFails(as('alice').doc('users/alice').update({ ...change, updatedAt: now() }));
  });

  it('blocks oversized or non-text profile fields', async () => {
    await assertFails(as('alice').doc('users/alice').update({ ...profileUpdate(), name: 'x'.repeat(101) }));
    await assertFails(as('alice').doc('users/alice').update({ ...profileUpdate(), description: 42 }));
  });

  it('blocks deleting a profile', async () => {
    await assertFails(as('alice').doc('users/alice').delete());
  });
});

describe('posts', () => {
  it('lets a user create a post under their own profile', async () => {
    await assertSucceeds(as('alice').doc('users/alice/posts/p1').set(newPost('alice', 'p1')));
  });

  it("blocks posting under someone else's profile", async () => {
    await assertFails(as('alice').doc('users/bob/posts/p1').set(newPost('bob', 'p1')));
  });

  it.each([
    ['a different userId', { userId: 'bob' }],
    ['an id that does not match the path', { id: 'other' }],
    ['a starting favourite count', { favorites: 99 }],
    ['an empty title', { title: '' }],
    ['an extra field', { pinned: true }],
  ])('blocks a post with %s', async (_, change) => {
    await assertFails(as('alice').doc('users/alice/posts/p1').set({ ...newPost('alice', 'p1'), ...change }));
  });

  it('blocks editing or deleting posts, even your own', async () => {
    await assertFails(as('bob').doc('users/bob/posts/post1').update({ title: 'Changed' }));
    await assertFails(as('bob').doc('users/bob/posts/post1').delete());
    await assertFails(as('alice').doc('users/bob/posts/post1').delete());
  });
});

describe('favourites', () => {
  const postFavorite = (uid: string) => ({ userId: uid, favoritedAt: now() });
  const userFavorite = () => ({ postId: 'post1', postOwnerId: 'bob', favoritedAt: now() });

  it('lets a user favourite a post, including favouriting it again', async () => {
    const db = as('alice');
    await assertSucceeds(db.doc('users/alice/favorites/post1').set(userFavorite()));
    await assertSucceeds(db.doc('users/bob/posts/post1/favorites/alice').set(postFavorite('alice')));
    await assertSucceeds(db.doc('users/alice/favorites/post1').set(userFavorite()));
    await assertSucceeds(db.doc('users/bob/posts/post1/favorites/alice').set(postFavorite('alice')));
  });

  it('blocks favouriting on behalf of someone else', async () => {
    await assertFails(as('alice').doc('users/bob/posts/post1/favorites/dave').set(postFavorite('dave')));
    await assertFails(as('alice').doc('users/bob/posts/post1/favorites/alice').set(postFavorite('dave')));
    await assertFails(as('alice').doc('users/dave/favorites/post1').set(userFavorite()));
  });

  it('blocks favouriting a post that does not exist', async () => {
    await assertFails(as('alice').doc('users/bob/posts/missing/favorites/alice').set(postFavorite('alice')));
    await assertFails(
      as('alice').doc('users/alice/favorites/missing').set({ ...userFavorite(), postId: 'missing' }),
    );
  });

  it('blocks a favourite whose postId does not match the path', async () => {
    await assertFails(as('alice').doc('users/alice/favorites/post1').set({ ...userFavorite(), postId: 'other' }));
  });

  it('lets a user remove only their own favourites', async () => {
    await assertFails(as('alice').doc('users/bob/posts/post1/favorites/carol').delete());
    await assertFails(as('alice').doc('users/carol/favorites/post1').delete());
    await assertSucceeds(as('carol').doc('users/bob/posts/post1/favorites/carol').delete());
    await assertSucceeds(as('carol').doc('users/carol/favorites/post1').delete());
  });
});

describe('follows', () => {
  const follow = (uid: string) => ({ userId: uid, followedAt: now() });

  it('lets a user follow someone, writing both sides', async () => {
    const db = as('alice');
    await assertSucceeds(db.doc('users/alice/following/bob').set(follow('bob')));
    await assertSucceeds(db.doc('users/bob/followers/alice').set(follow('alice')));
  });

  it('blocks following on behalf of someone else', async () => {
    await assertFails(as('alice').doc('users/bob/following/alice').set(follow('alice')));
    await assertFails(as('alice').doc('users/bob/followers/carol').set(follow('carol')));
    await assertFails(as('alice').doc('users/alice/following/bob').set(follow('carol')));
  });

  it('blocks following a user that does not exist', async () => {
    await assertFails(as('alice').doc('users/alice/following/ghost').set(follow('ghost')));
    await assertFails(as('alice').doc('users/ghost/followers/alice').set(follow('alice')));
  });

  it('lets a user unfollow, but not remove other people\'s follows', async () => {
    await assertFails(as('alice').doc('users/bob/following/carol').delete());
    await assertFails(as('alice').doc('users/bob/followers/carol').delete());
    await assertSucceeds(as('bob').doc('users/bob/following/carol').delete());
    await assertSucceeds(as('carol').doc('users/bob/followers/carol').delete());
  });

  it('blocks guests from following', async () => {
    await assertFails(guest().doc('users/alice/following/bob').set(follow('bob')));
  });
});
