import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { FavoriteToggleComponent, FavoriteToggleSize } from './favorite-toggle.component';
import { AuthMessageComponent } from '../auth/auth-message.component';
import { AuthService, FavoriteService, NotificationService, Post, User } from '../../services';
import { USERS } from '../../services/mocks';

describe('FavoriteToggleComponent', () => {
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
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: { currentUserSignal } },
        { provide: FavoriteService, useValue: favoriteService },
        { provide: NotificationService, useValue: notificationService },
        { provide: MatDialog, useValue: dialog },
      ],
    });
  });

  const render = (input: Post = post, size?: FavoriteToggleSize) => {
    const fixture = TestBed.createComponent(FavoriteToggleComponent);
    fixture.componentRef.setInput('post', input);
    if (size) fixture.componentRef.setInput('size', size);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const heart = () => element.querySelector<HTMLButtonElement>('.heart-button')!;
    const icon = () => heart().querySelector('.material-icons')!;
    const count = () => element.querySelector('p')!;
    const click = () => {
      heart().click();
      fixture.detectChanges();
    };
    return { element, heart, icon, count, click };
  };

  it('loads favorite state and count', () => {
    favoriteService.isPostFavorited.mockReturnValue(of(true));
    const { heart, icon, count } = render();

    expect(favoriteService.isPostFavorited).toHaveBeenCalledWith(USERS[0]!.id, 'post-1');
    expect(favoriteService.getPostFavoriteCount).toHaveBeenCalledWith('owner-1', 'post-1');
    expect(count().textContent?.trim()).toBe('5 common.favorites');
    expect(heart().getAttribute('aria-label')).toBe('a11y.removeFavorite');
    expect(icon().textContent?.trim()).toBe('favorite');
  });

  it('uses the stored count when the post has no owner', () => {
    const { count } = render({ ...post, userId: '' });

    expect(favoriteService.getPostFavoriteCount).not.toHaveBeenCalled();
    expect(count().textContent?.trim()).toBe('2 common.favorites');
  });

  it.each([
    ['small', 'text-body-2', 'icon-18'],
    ['large', 'subtitle-2', 'icon-24'],
  ] as const)('applies the %s size', (size, countClass, iconClass) => {
    const { count, icon } = render(post, size);

    expect(count().classList).toContain(countClass);
    expect(icon().classList).toContain(iconClass);
    expect(icon().classList).toContain('material-icons');
  });

  it('favorites a post and shows sparkles', () => {
    favoriteService.favoritePost.mockReturnValue(of(undefined));
    const { element, heart, icon, count, click } = render();

    click();

    expect(favoriteService.favoritePost).toHaveBeenCalledWith(USERS[0]!.id, 'post-1', 'owner-1');
    expect(count().textContent?.trim()).toBe('6 common.favorites');
    expect(heart().getAttribute('aria-label')).toBe('a11y.removeFavorite');
    expect(icon().textContent?.trim()).toBe('favorite');
    expect(element.querySelectorAll('.sparkle')).toHaveLength(5);
    expect(heart().disabled).toBe(false);
  });

  it('stops the click from reaching parent handlers', () => {
    favoriteService.favoritePost.mockReturnValue(of(undefined));
    const { element, heart } = render();
    const parentClick = vi.fn();
    element.addEventListener('click', parentClick);

    heart().click();

    expect(parentClick).not.toHaveBeenCalled();
  });

  it('unfavorites a favorited post', () => {
    favoriteService.isPostFavorited.mockReturnValue(of(true));
    favoriteService.unfavoritePost.mockReturnValue(of(undefined));
    const { heart, count, click } = render();

    click();

    expect(favoriteService.unfavoritePost).toHaveBeenCalledWith(USERS[0]!.id, 'post-1', 'owner-1');
    expect(count().textContent?.trim()).toBe('4 common.favorites');
    expect(heart().getAttribute('aria-label')).toBe('a11y.addFavorite');
  });

  it.each([
    [false, 'favoritePost', 'favorite.error.favoritePost'],
    [true, 'unfavoritePost', 'favorite.error.unfavoritePost'],
  ] as const)('keeps state and notifies when the request fails (favorited: %s)', (favorited, method, message) => {
    favoriteService.isPostFavorited.mockReturnValue(of(favorited));
    favoriteService[method].mockReturnValue(throwError(() => new Error('denied')));
    const { heart, count, click } = render();

    click();

    expect(notificationService.error).toHaveBeenCalledWith(message);
    expect(count().textContent?.trim()).toBe('5 common.favorites');
    expect(heart().disabled).toBe(false);
  });

  it('rejects favoriting a post with missing ids', () => {
    const { click } = render({ ...post, id: '' });

    click();

    expect(notificationService.error).toHaveBeenCalledWith('favorite.error.favoritePost');
    expect(favoriteService.favoritePost).not.toHaveBeenCalled();
  });

  it('asks guests to log in instead of favoriting', () => {
    currentUserSignal.set(null);
    const { click } = render();

    click();

    expect(dialog.open).toHaveBeenCalledWith(AuthMessageComponent, { autoFocus: false });
    expect(favoriteService.isPostFavorited).not.toHaveBeenCalled();
    expect(favoriteService.favoritePost).not.toHaveBeenCalled();
  });
});
