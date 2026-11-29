import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { PostCardComponent } from './post-card.component';
import { AuthMessageComponent } from '../auth/auth-message.component';
import { AuthService, FavoriteService, NotificationService, Post, User } from '../../services';
import { USERS } from '../../services/mocks';

describe('PostCardComponent', () => {
  const post: Post = {
    id: 'post-1',
    userId: 'owner-1',
    title: 'Nap time',
    image: 'https://img/nap.jpg',
    description: 'Sunbeam',
    favorites: 2,
    comments: [],
  };
  const currentUserSignal = signal<User | null>(USERS[0]!);
  const favoriteService = {
    isPostFavorited: vi.fn(),
    getPostFavoriteCount: vi.fn(),
    favoritePost: vi.fn(),
    unfavoritePost: vi.fn(),
  };
  const notificationService = { error: vi.fn() };
  const dialog = { open: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    currentUserSignal.set(USERS[0]!);
    favoriteService.isPostFavorited.mockReturnValue(of(false));
    favoriteService.getPostFavoriteCount.mockReturnValue(of(5));
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: { currentUserSignal } },
        { provide: FavoriteService, useValue: favoriteService },
        { provide: NotificationService, useValue: notificationService },
        { provide: MatDialog, useValue: dialog },
      ],
    });
  });

  const render = (input: Post = post) => {
    const fixture = TestBed.createComponent(PostCardComponent);
    fixture.componentRef.setInput('post', input);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const heart = () => element.querySelector<HTMLButtonElement>('.heart-button')!;
    const count = () => element.querySelector('.text-body-2')?.textContent?.trim();
    return { fixture, component: fixture.componentInstance, element, heart, count };
  };

  it('renders the title and a labelled view button that emits open', () => {
    const { component, element } = render();
    const opened = vi.fn();
    component.open.subscribe(opened);

    const viewButton = element.querySelector<HTMLButtonElement>('.post-image')!;
    expect(element.querySelector('.subtitle-2')?.textContent).toBe('Nap time');
    expect(viewButton.getAttribute('aria-label')).toBe('a11y.viewPost');

    viewButton.click();

    expect(opened).toHaveBeenCalledOnce();
  });

  it('loads favorite state and count', () => {
    favoriteService.isPostFavorited.mockReturnValue(of(true));
    const { heart, count } = render();

    expect(favoriteService.isPostFavorited).toHaveBeenCalledWith(USERS[0]!.id, 'post-1');
    expect(favoriteService.getPostFavoriteCount).toHaveBeenCalledWith('owner-1', 'post-1');
    expect(count()).toBe('5 common.favorites');
    expect(heart().getAttribute('aria-label')).toBe('a11y.removeFavorite');
  });

  it('uses the stored count when the post has no owner', () => {
    const { count } = render({ ...post, userId: '' });

    expect(favoriteService.getPostFavoriteCount).not.toHaveBeenCalled();
    expect(count()).toBe('2 common.favorites');
  });

  it('favorites a post without opening it', () => {
    favoriteService.favoritePost.mockReturnValue(of(undefined));
    const { fixture, component, heart, count } = render();
    const opened = vi.fn();
    component.open.subscribe(opened);

    heart().click();
    fixture.detectChanges();

    expect(favoriteService.favoritePost).toHaveBeenCalledWith(USERS[0]!.id, 'post-1', 'owner-1');
    expect(count()).toBe('6 common.favorites');
    expect(heart().getAttribute('aria-label')).toBe('a11y.removeFavorite');
    expect(opened).not.toHaveBeenCalled();
  });

  it('unfavorites a favorited post', () => {
    favoriteService.isPostFavorited.mockReturnValue(of(true));
    favoriteService.unfavoritePost.mockReturnValue(of(undefined));
    const { fixture, heart, count } = render();

    heart().click();
    fixture.detectChanges();

    expect(favoriteService.unfavoritePost).toHaveBeenCalledWith(USERS[0]!.id, 'post-1', 'owner-1');
    expect(count()).toBe('4 common.favorites');
    expect(heart().getAttribute('aria-label')).toBe('a11y.addFavorite');
  });

  it('notifies and keeps state when unfavoriting fails', () => {
    favoriteService.isPostFavorited.mockReturnValue(of(true));
    favoriteService.unfavoritePost.mockReturnValue(throwError(() => new Error('denied')));
    const { fixture, heart, count } = render();

    heart().click();
    fixture.detectChanges();

    expect(notificationService.error).toHaveBeenCalledWith('favorite.error.unfavoritePost');
    expect(count()).toBe('5 common.favorites');
    expect(heart().disabled).toBe(false);
  });

  it('rejects favoriting a post with missing ids', () => {
    const { heart } = render({ ...post, id: '' });

    heart().click();

    expect(notificationService.error).toHaveBeenCalledWith('favorite.error.favoritePost');
    expect(favoriteService.favoritePost).not.toHaveBeenCalled();
  });

  it('asks guests to log in instead of favoriting', () => {
    currentUserSignal.set(null);
    const { heart } = render();

    heart().click();

    expect(dialog.open).toHaveBeenCalledWith(AuthMessageComponent, { autoFocus: false });
    expect(favoriteService.isPostFavorited).not.toHaveBeenCalled();
    expect(favoriteService.favoritePost).not.toHaveBeenCalled();
  });
});
