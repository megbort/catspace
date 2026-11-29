import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { PostDetailComponent } from './post-detail.component';
import { AuthMessageComponent } from '../auth/auth-message.component';
import { AuthService, FavoriteService, NotificationService, Post, User } from '../../services';
import { USERS } from '../../services/mocks';

describe('PostDetailComponent', () => {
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
  const dialogRef = { close: vi.fn() };

  const configure = (dialogData: { post?: Post } | null = { post }) =>
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: { currentUserSignal } },
        { provide: FavoriteService, useValue: favoriteService },
        { provide: NotificationService, useValue: notificationService },
        { provide: MatDialog, useValue: dialog },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
      ],
    });

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    currentUserSignal.set(USERS[0]!);
    favoriteService.isPostFavorited.mockReturnValue(of(false));
    favoriteService.getPostFavoriteCount.mockReturnValue(of(5));
  });

  const render = () => {
    const fixture = TestBed.createComponent(PostDetailComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const heart = () => element.querySelector<HTMLButtonElement>('.heart-button')!;
    const count = () => element.querySelector('.subtitle-2')?.textContent?.trim();
    return { fixture, component: fixture.componentInstance, element, heart, count };
  };

  it('renders the post passed as dialog data', () => {
    configure();
    const { element } = render();

    expect(element.querySelector('h2')?.textContent).toBe('Nap time');
    expect(element.textContent).toContain('Sunbeam');
  });

  it('falls back to the post input outside a dialog', () => {
    configure(null);
    const fixture = TestBed.createComponent(PostDetailComponent);
    fixture.componentRef.setInput('post', { ...post, title: 'Input post' });
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('h2')?.textContent).toBe('Input post');
  });

  it('loads favorite state and count', () => {
    configure();
    favoriteService.isPostFavorited.mockReturnValue(of(true));
    const { heart, count } = render();

    expect(favoriteService.isPostFavorited).toHaveBeenCalledWith(USERS[0]!.id, 'post-1');
    expect(favoriteService.getPostFavoriteCount).toHaveBeenCalledWith('owner-1', 'post-1');
    expect(count()).toBe('5 common.favorites');
    expect(heart().getAttribute('aria-label')).toBe('a11y.removeFavorite');
  });

  it('uses the stored count when the post has no owner', () => {
    configure({ post: { ...post, userId: '' } });
    const { count } = render();

    expect(favoriteService.getPostFavoriteCount).not.toHaveBeenCalled();
    expect(count()).toBe('2 common.favorites');
  });

  it('favorites a post', () => {
    configure();
    favoriteService.favoritePost.mockReturnValue(of(undefined));
    const { fixture, heart, count } = render();

    heart().click();
    fixture.detectChanges();

    expect(favoriteService.favoritePost).toHaveBeenCalledWith(USERS[0]!.id, 'post-1', 'owner-1');
    expect(count()).toBe('6 common.favorites');
    expect(heart().getAttribute('aria-label')).toBe('a11y.removeFavorite');
    expect(heart().disabled).toBe(false);
  });

  it('unfavorites a favorited post', () => {
    configure();
    favoriteService.isPostFavorited.mockReturnValue(of(true));
    favoriteService.unfavoritePost.mockReturnValue(of(undefined));
    const { fixture, heart, count } = render();

    heart().click();
    fixture.detectChanges();

    expect(favoriteService.unfavoritePost).toHaveBeenCalledWith(USERS[0]!.id, 'post-1', 'owner-1');
    expect(count()).toBe('4 common.favorites');
    expect(heart().getAttribute('aria-label')).toBe('a11y.addFavorite');
  });

  it('keeps state and notifies when favoriting fails', () => {
    configure();
    favoriteService.favoritePost.mockReturnValue(throwError(() => new Error('denied')));
    const { fixture, heart, count } = render();

    heart().click();
    fixture.detectChanges();

    expect(notificationService.error).toHaveBeenCalledWith('favorite.error.favoritePost');
    expect(count()).toBe('5 common.favorites');
    expect(heart().disabled).toBe(false);
  });

  it('asks guests to log in instead of favoriting', () => {
    configure();
    currentUserSignal.set(null);
    const { heart } = render();

    heart().click();

    expect(dialog.open).toHaveBeenCalledWith(AuthMessageComponent, { autoFocus: false });
    expect(favoriteService.favoritePost).not.toHaveBeenCalled();
  });

  it('closes the dialog', () => {
    configure();
    const { element } = render();

    element.querySelector<HTMLButtonElement>('button[aria-label="button.close"]')!.click();

    expect(dialogRef.close).toHaveBeenCalledOnce();
  });
});
