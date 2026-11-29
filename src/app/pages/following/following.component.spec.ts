import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi, type MockInstance } from 'vitest';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { FollowingComponent } from './following.component';
import { PostCardComponent } from '../../components/post-card/post-card.component';
import { PostDetailComponent } from '../../components/post-detail/post-detail.component';
import { AuthService, FollowService, Post, PostService, User } from '../../services';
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

describe('FollowingComponent', () => {
  const user = USERS[0]!;
  const posts = POSTS.slice(0, 2);
  const currentUserSignal = signal<User | null | undefined>(undefined);
  const isInitialized = signal(false);
  let currentUser$: BehaviorSubject<User | null | undefined>;
  const followService = { getFollowing: vi.fn() };
  const postService = { getPostsFromFollowedUsers: vi.fn() };
  let dialogOpen: MockInstance<MatDialog['open']>;

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    currentUserSignal.set(undefined);
    isInitialized.set(false);
    currentUser$ = new BehaviorSubject<User | null | undefined>(undefined);
    followService.getFollowing.mockReturnValue(of([{ userId: 'cat-a' }, { userId: 'cat-b' }]));
    postService.getPostsFromFollowedUsers.mockReturnValue(of(posts));
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        GlobalStore,
        { provide: AuthService, useValue: { currentUserSignal, isInitialized, currentUser$ } },
        { provide: FollowService, useValue: followService },
        { provide: PostService, useValue: postService },
      ],
    });
    TestBed.overrideComponent(FollowingComponent, {
      remove: { imports: [PostCardComponent] },
      add: { imports: [PostCardStubComponent] },
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(FollowingComponent);
    const dialog = fixture.debugElement.injector.get(MatDialog);
    dialogOpen = vi.spyOn(dialog, 'open').mockReturnValue(undefined as never);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const cards = () => element.querySelectorAll('app-post-card');
    const skeletons = () => element.querySelectorAll('.animate-pulse');
    const signIn = (signedIn: User | null = user) => {
      currentUserSignal.set(signedIn);
      isInitialized.set(true);
      currentUser$.next(signedIn);
      fixture.detectChanges();
    };
    return { fixture, element, cards, skeletons, signIn };
  };

  it('shows skeletons until the user is known', () => {
    const { skeletons, cards } = render();

    expect(skeletons()).toHaveLength(8);
    expect(cards()).toHaveLength(0);
    expect(followService.getFollowing).not.toHaveBeenCalled();
  });

  it('loads posts from followed users', () => {
    const { element, cards, skeletons, signIn } = render();

    signIn();

    expect(followService.getFollowing).toHaveBeenCalledWith(user.id);
    expect(postService.getPostsFromFollowedUsers).toHaveBeenCalledWith(['cat-a', 'cat-b']);
    expect(skeletons()).toHaveLength(0);
    expect(cards()).toHaveLength(2);
    expect(element.querySelector('[role="list"]')?.getAttribute('aria-label')).toBe('a11y.followingFeed');
  });

  it('shows the empty state when following nobody', () => {
    followService.getFollowing.mockReturnValue(of([]));
    const { element, cards, signIn } = render();

    signIn();

    expect(postService.getPostsFromFollowedUsers).not.toHaveBeenCalled();
    expect(cards()).toHaveLength(0);
    expect(element.textContent).toContain('following.empty1');
    expect(element.querySelector('[routerLink="/featured"]')).not.toBeNull();
  });

  it('shows the empty state when loading fails', () => {
    followService.getFollowing.mockReturnValue(throwError(() => new Error('denied')));
    const { element, cards, signIn } = render();

    signIn();

    expect(console.error).toHaveBeenCalled();
    expect(cards()).toHaveLength(0);
    expect(element.textContent).toContain('following.empty1');
  });

  it('clears the feed on logout', () => {
    const { cards, skeletons, signIn } = render();
    signIn();

    signIn(null);

    expect(cards()).toHaveLength(0);
    expect(skeletons()).toHaveLength(8);
  });

  it('opens a post in the detail dialog', () => {
    const { fixture, signIn } = render();
    signIn();

    const card = fixture.debugElement.query((debug) => debug.name === 'app-post-card');
    (card.componentInstance as PostCardStubComponent).open.emit();

    expect(dialogOpen).toHaveBeenCalledWith(PostDetailComponent, {
      width: '750px',
      autoFocus: false,
      data: { post: posts[0] },
    });
  });
});
