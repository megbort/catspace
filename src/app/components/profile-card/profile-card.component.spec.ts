import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MatDialog } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { ProfileCardComponent } from './profile-card.component';
import { AuthMessageComponent } from '../auth/auth-message.component';
import { AuthService, FollowService, NotificationService, User } from '../../services';
import { USERS } from '../../services/mocks';

describe('ProfileCardComponent', () => {
  const profile: User = { ...USERS[1]!, id: 'cat-2', tags: ['sleepy', 'orange'], followers: ['a', 'b', 'c'] };
  const firebaseUser$ = new BehaviorSubject<{ uid: string } | null>({ uid: 'me' });
  const followService = {
    getFollowers: vi.fn(),
    getFollowing: vi.fn(),
    followUser: vi.fn(),
    unfollowUser: vi.fn(),
  };
  const notificationService = { success: vi.fn(), error: vi.fn() };
  const dialog = { open: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    firebaseUser$.next({ uid: 'me' });
    followService.getFollowers.mockReturnValue(of([{}, {}]));
    followService.getFollowing.mockReturnValue(of([]));
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: { user$: firebaseUser$ } },
        { provide: FollowService, useValue: followService },
        { provide: NotificationService, useValue: notificationService },
        { provide: MatDialog, useValue: dialog },
      ],
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(ProfileCardComponent);
    fixture.componentRef.setInput('profile', profile);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const toggle = () => element.querySelector<HTMLButtonElement>('mat-button-toggle button')!;
    const text = () => element.textContent ?? '';
    return { fixture, component: fixture.componentInstance, element, toggle, text };
  };

  it('renders the profile summary and formatted tags', () => {
    const { text } = render();

    expect(text()).toContain(profile.name);
    expect(text()).toContain(`@${profile.handle}`);
    expect(text()).toContain('#sleepy #orange');
    expect(text()).toContain('2 common.followers');
    expect(followService.getFollowers).toHaveBeenCalledWith('cat-2');
  });

  it('falls back to the stored follower list when counting fails', () => {
    followService.getFollowers.mockReturnValue(throwError(() => new Error('offline')));

    expect(render().text()).toContain('3 common.followers');
  });

  it('shows the current follow status', () => {
    followService.getFollowing.mockReturnValue(of([{ userId: 'cat-2' }]));
    const { text } = render();

    expect(followService.getFollowing).toHaveBeenCalledWith('me');
    expect(text()).toContain('button.unfollow');
  });

  it('follows a profile and refreshes the follower count', () => {
    followService.followUser.mockReturnValue(of(undefined));
    const { fixture, toggle, text } = render();
    followService.getFollowers.mockReturnValue(of([{}, {}, {}]));

    toggle().click();
    fixture.detectChanges();

    expect(followService.followUser).toHaveBeenCalledWith('me', 'cat-2');
    expect(notificationService.success).toHaveBeenCalledWith('profile.followingSuccess');
    expect(text()).toContain('button.unfollow');
    expect(text()).toContain('3 common.followers');
  });

  it('unfollows a followed profile', () => {
    followService.getFollowing.mockReturnValue(of([{ userId: 'cat-2' }]));
    followService.unfollowUser.mockReturnValue(of(undefined));
    const { fixture, toggle, text } = render();

    toggle().click();
    fixture.detectChanges();

    expect(followService.unfollowUser).toHaveBeenCalledWith('me', 'cat-2');
    expect(text()).toContain('button.follow');
  });

  it('reverts and notifies when following fails', () => {
    followService.followUser.mockReturnValue(throwError(() => new Error('denied')));
    const { fixture, toggle, text } = render();

    toggle().click();
    fixture.detectChanges();

    expect(notificationService.error).toHaveBeenCalledWith('profile.followingError');
    expect(text()).toContain('button.follow');
    expect(text()).not.toContain('button.unfollow');
  });

  it('reverts and notifies when unfollowing fails', () => {
    followService.getFollowing.mockReturnValue(of([{ userId: 'cat-2' }]));
    followService.unfollowUser.mockReturnValue(throwError(() => new Error('denied')));
    const { fixture, toggle, text } = render();

    toggle().click();
    fixture.detectChanges();

    expect(notificationService.error).toHaveBeenCalledWith('profile.unfollowError');
    expect(text()).toContain('button.unfollow');
  });

  it('asks guests to log in instead of following', () => {
    firebaseUser$.next(null);
    const { fixture, toggle, text } = render();

    toggle().click();
    fixture.detectChanges();

    expect(dialog.open).toHaveBeenCalledWith(AuthMessageComponent, { autoFocus: false });
    expect(followService.followUser).not.toHaveBeenCalled();
    expect(text()).toContain('button.follow');
  });

  it('emits the profile id from the view button', () => {
    const { component, element } = render();
    const viewed = vi.fn();
    component.view.subscribe(viewed);

    [...element.querySelectorAll<HTMLButtonElement>('button')]
      .find((b) => b.textContent?.trim() === 'button.viewProfile')!
      .click();

    expect(viewed).toHaveBeenCalledWith('cat-2');
  });
});
