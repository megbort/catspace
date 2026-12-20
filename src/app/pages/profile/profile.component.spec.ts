import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi, type MockInstance } from 'vitest';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { ProfileComponent } from './profile.component';
import { PostCardComponent } from '../../components/post-card/post-card.component';
import { PostDetailComponent } from '../../components/post-detail/post-detail.component';
import { CreatePostComponent } from '../../components/create-post/create-post.component';
import { EditProfileComponent } from '../../components/edit-profile/edit-profile.component';
import { AuthMessageComponent } from '../../components/auth/auth-message.component';
import {
  AuthService,
  FollowService,
  NotificationService,
  Post,
  PostService,
  User,
  UserService,
} from '../../services';
import { POSTS, USERS } from '../../services/mocks';
import { GlobalStore } from '../../shared';

@Component({
  selector: 'app-post-card',
  template: '{{ post().title }}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class PostCardStubComponent {
  readonly post = input.required<Post>();
  readonly open = output<void>();
}

describe('ProfileComponent', () => {
  const me = USERS[0]!;
  const visited: User = { ...USERS[1]!, id: 'cat-2', name: 'Mochi', handle: 'mochi' };
  const posts = POSTS.slice(0, 2);
  const currentUserSignal = signal<User | null>(me);
  let firebaseUser$: BehaviorSubject<{ uid: string } | null>;
  let paramMap$: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  const postCreatedSignal = signal<{ uid: string; timestamp: number } | null>(null);
  const userService = { getUserById: vi.fn(), getUserProfileById: vi.fn() };
  const postService = { getPostsByProfileId: vi.fn(), postCreatedSignal };
  const followService = {
    getFollowers: vi.fn(),
    getFollowing: vi.fn(),
    followUser: vi.fn(),
    unfollowUser: vi.fn(),
  };
  const notificationService = { success: vi.fn(), error: vi.fn() };
  let dialogOpen: MockInstance<MatDialog['open']>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    currentUserSignal.set(me);
    postCreatedSignal.set(null);
    firebaseUser$ = new BehaviorSubject<{ uid: string } | null>({ uid: me.id });
    paramMap$ = new BehaviorSubject(convertToParamMap({ id: visited.id }));
    userService.getUserById.mockReturnValue(of(visited));
    userService.getUserProfileById.mockResolvedValue(me);
    postService.getPostsByProfileId.mockReturnValue(of(posts));
    followService.getFollowers.mockReturnValue(of([{}, {}, {}]));
    followService.getFollowing.mockReturnValue(of([]));
    followService.followUser.mockReturnValue(of(undefined));
    followService.unfollowUser.mockReturnValue(of(undefined));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        GlobalStore,
        { provide: ActivatedRoute, useValue: { paramMap: paramMap$ } },
        { provide: AuthService, useValue: { currentUserSignal, user$: firebaseUser$ } },
        { provide: UserService, useValue: userService },
        { provide: PostService, useValue: postService },
        { provide: FollowService, useValue: followService },
        { provide: NotificationService, useValue: notificationService },
      ],
    });
    TestBed.overrideComponent(ProfileComponent, {
      remove: { imports: [PostCardComponent] },
      add: { imports: [PostCardStubComponent] },
    });
  });

  const render = async (id = visited.id) => {
    paramMap$.next(convertToParamMap({ id }));
    const fixture = TestBed.createComponent(ProfileComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const dialog = fixture.debugElement.injector.get(MatDialog);
    dialogOpen = vi.spyOn(dialog, 'open').mockReturnValue(undefined as never);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const text = () => element.textContent ?? '';
    const cards = () => element.querySelectorAll('app-post-card');
    const button = (label: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('button')].find(
        (candidate) => candidate.textContent?.trim() === label,
      );
    const followToggle = () => element.querySelector<HTMLButtonElement>('mat-button-toggle button')!;
    const clickFollow = () => {
      followToggle().click();
      fixture.detectChanges();
    };
    return { fixture, element, text, cards, button, followToggle, clickFollow };
  };

  describe('visiting another profile', () => {
    it('shows the profile, follower count and posts', async () => {
      const { element, text, cards, followToggle } = await render();

      expect(userService.getUserById).toHaveBeenCalledWith(visited.id);
      expect(postService.getPostsByProfileId).toHaveBeenCalledWith(visited.id);
      expect(followService.getFollowers).toHaveBeenCalledWith(visited.id);
      expect(element.querySelector('h1')?.textContent).toBe('Mochi');
      expect(text()).toContain('@mochi');
      expect(text()).toContain('3 common.followers');
      expect(cards()).toHaveLength(2);
      expect(followToggle().textContent?.trim()).toBe('button.follow');
    });

    it('shows unfollow when already following', async () => {
      followService.getFollowing.mockReturnValue(of([{ userId: visited.id }]));
      const { followToggle } = await render();

      expect(followService.getFollowing).toHaveBeenCalledWith(me.id);
      expect(followToggle().textContent?.trim()).toBe('button.unfollow');
    });

    it('follows and refreshes the follower count', async () => {
      const { followToggle, clickFollow } = await render();
      followService.getFollowers.mockReturnValue(of([{}, {}, {}, {}]));

      clickFollow();

      expect(followService.followUser).toHaveBeenCalledWith(me.id, visited.id);
      expect(notificationService.success).toHaveBeenCalledWith('profile.followingSuccess');
      expect(followToggle().textContent?.trim()).toBe('button.unfollow');
    });

    it('rolls back and notifies when following fails', async () => {
      followService.followUser.mockReturnValue(throwError(() => new Error('denied')));
      const { followToggle, clickFollow } = await render();

      clickFollow();

      expect(notificationService.error).toHaveBeenCalledWith('profile.followingError');
      expect(followToggle().textContent?.trim()).toBe('button.follow');
    });

    it('unfollows a followed profile', async () => {
      followService.getFollowing.mockReturnValue(of([{ userId: visited.id }]));
      const { followToggle, clickFollow } = await render();

      clickFollow();

      expect(followService.unfollowUser).toHaveBeenCalledWith(me.id, visited.id);
      expect(followToggle().textContent?.trim()).toBe('button.follow');
    });

    it('rolls back and notifies when unfollowing fails', async () => {
      followService.getFollowing.mockReturnValue(of([{ userId: visited.id }]));
      followService.unfollowUser.mockReturnValue(throwError(() => new Error('denied')));
      const { followToggle, clickFollow } = await render();

      clickFollow();

      expect(notificationService.error).toHaveBeenCalledWith('profile.unfollowError');
      expect(followToggle().textContent?.trim()).toBe('button.unfollow');
    });

    it('asks guests to log in instead of following', async () => {
      currentUserSignal.set(null);
      firebaseUser$.next(null);
      const { clickFollow } = await render();

      clickFollow();

      expect(dialogOpen).toHaveBeenCalledWith(AuthMessageComponent, { autoFocus: false });
      expect(followService.followUser).not.toHaveBeenCalled();
    });

    it('shows the empty state when the profile has no posts', async () => {
      postService.getPostsByProfileId.mockReturnValue(of([]));
      const { text, cards } = await render();

      expect(cards()).toHaveLength(0);
      expect(text()).toContain('profile.noPosts');
    });

    it('opens a post in the detail dialog', async () => {
      const { fixture } = await render();

      const card = fixture.debugElement.query((debug) => debug.name === 'app-post-card');
      (card.componentInstance as PostCardStubComponent).open.emit();

      expect(dialogOpen).toHaveBeenCalledWith(PostDetailComponent, {
        width: '750px',
        autoFocus: false,
        data: { post: posts[0] },
      });
    });
  });

  describe('viewing my own profile', () => {
    it('shows owner actions instead of follow controls', async () => {
      const { element, text, button } = await render(me.id);

      expect(userService.getUserProfileById).toHaveBeenCalledWith(me.id);
      expect(element.querySelector('h1')?.textContent).toBe(me.name);
      expect(element.querySelector('mat-button-toggle')).toBeNull();
      expect(text()).not.toContain('common.followers');

      button('button.newPost')!.click();
      button('button.editProfile')!.click();

      expect(dialogOpen).toHaveBeenCalledWith(CreatePostComponent, { width: '550px', autoFocus: false });
      expect(dialogOpen).toHaveBeenCalledWith(EditProfileComponent, { width: '500px', autoFocus: false });
    });

    it('resolves the me route to the current user', async () => {
      const { element } = await render('me');

      expect(userService.getUserProfileById).toHaveBeenCalledWith(me.id);
      expect(element.querySelector('h1')?.textContent).toBe(me.name);
    });

    it('sends guests on the me route home', async () => {
      currentUserSignal.set(null);
      firebaseUser$.next(null);
      const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

      await render('me');

      expect(navigate).toHaveBeenCalledWith(['/home']);
    });

    it('reloads posts after I create one', async () => {
      const { fixture } = await render(me.id);
      postService.getPostsByProfileId.mockClear();

      postCreatedSignal.set({ uid: me.id, timestamp: 1 });
      fixture.detectChanges();

      expect(postService.getPostsByProfileId).toHaveBeenCalledWith(me.id);
    });
  });
});
