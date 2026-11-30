import { DeferBlockBehavior, TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { PostCardComponent } from './post-card.component';
import { AuthService, FavoriteService, NotificationService, Post } from '../../services';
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
  const favoriteService = {
    isPostFavorited: vi.fn(() => of(false)),
    getPostFavoriteCount: vi.fn(() => of(5)),
    favoritePost: vi.fn(() => of(undefined)),
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      deferBlockBehavior: DeferBlockBehavior.Manual,
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: { currentUserSignal: signal(USERS[0]!) } },
        { provide: FavoriteService, useValue: favoriteService },
        { provide: NotificationService, useValue: { error: vi.fn() } },
        { provide: MatDialog, useValue: { open: vi.fn() } },
      ],
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(PostCardComponent);
    fixture.componentRef.setInput('post', post);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const opened = vi.fn();
    fixture.componentInstance.open.subscribe(opened);
    return { element, opened };
  };

  it('renders the title and a labelled view button that emits open', () => {
    const { element, opened } = render();
    const viewButton = element.querySelector<HTMLButtonElement>('.post-image')!;

    expect(element.querySelector('.subtitle-2')?.textContent).toBe('Nap time');
    expect(viewButton.getAttribute('aria-label')).toBe('a11y.viewPost');

    viewButton.click();

    expect(opened).toHaveBeenCalledOnce();
  });

  it('shows a small favorite toggle for the post', () => {
    const { element } = render();
    const toggle = element.querySelector('app-favorite-toggle')!;

    expect(favoriteService.getPostFavoriteCount).toHaveBeenCalledWith('owner-1', 'post-1');
    expect(toggle.textContent).toContain('5 common.favorites');
    expect(toggle.querySelector('.material-icons')?.classList).toContain('icon-18');
  });

  it('favorites without opening the post', () => {
    const { element, opened } = render();

    element.querySelector<HTMLButtonElement>('.heart-button')!.click();

    expect(favoriteService.favoritePost).toHaveBeenCalledOnce();
    expect(opened).not.toHaveBeenCalled();
  });
});
