import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { PostDetailComponent } from './post-detail.component';
import { AuthService, FavoriteService, NotificationService, Post } from '../../services';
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
  const favoriteService = {
    isPostFavorited: vi.fn(() => of(false)),
    getPostFavoriteCount: vi.fn(() => of(5)),
  };
  const dialogRef = { close: vi.fn() };

  const configure = (dialogData: { post?: Post } | null = { post }) =>
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: { currentUserSignal: signal(USERS[0]!) } },
        { provide: FavoriteService, useValue: favoriteService },
        { provide: NotificationService, useValue: { error: vi.fn() } },
        { provide: MatDialog, useValue: { open: vi.fn() } },
        { provide: MatDialogRef, useValue: dialogRef },
        { provide: MAT_DIALOG_DATA, useValue: dialogData },
      ],
    });

  beforeEach(() => vi.clearAllMocks());

  const render = (inputPost?: Post) => {
    const fixture = TestBed.createComponent(PostDetailComponent);
    if (inputPost) fixture.componentRef.setInput('post', inputPost);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('renders the post passed as dialog data', () => {
    configure();
    const element = render();

    expect(element.querySelector('h2')?.textContent).toBe('Nap time');
    expect(element.textContent).toContain('Sunbeam');
  });

  it('falls back to the post input outside a dialog', () => {
    configure(null);

    expect(render({ ...post, title: 'Input post' }).querySelector('h2')?.textContent).toBe('Input post');
  });

  it('shows a large favorite toggle for the displayed post', () => {
    configure();
    const toggle = render().querySelector('app-favorite-toggle')!;

    expect(favoriteService.getPostFavoriteCount).toHaveBeenCalledWith('owner-1', 'post-1');
    expect(toggle.textContent).toContain('5 common.favorites');
    expect(toggle.querySelector('.material-icons')?.classList).toContain('icon-24');
  });

  it('closes the dialog', () => {
    configure();

    render().querySelector<HTMLButtonElement>('button[aria-label="button.close"]')!.click();

    expect(dialogRef.close).toHaveBeenCalledOnce();
  });
});
