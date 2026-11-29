import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { UserSidenavComponent } from './user-sidenav.component';
import { AuthService, LazyDialogService, User } from '../../services';
import { USERS } from '../../services/mocks';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class PageStubComponent {}

describe('UserSidenavComponent', () => {
  const user = USERS[0]!;
  const currentUserSignal = signal<User | null>(user);
  const authService = { currentUserSignal, logout: vi.fn() };
  const lazyDialog = { open: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    currentUserSignal.set(user);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', component: PageStubComponent }]),
        provideTranslateService(),
        { provide: AuthService, useValue: authService },
        { provide: LazyDialogService, useValue: lazyDialog },
      ],
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(UserSidenavComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const closed = vi.fn();
    fixture.componentInstance.sidenavClose.subscribe(closed);
    const button = (label: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
      )!;
    const menuItem = (label: string) =>
      [...element.querySelectorAll<HTMLElement>('.menu-item')].find(
        (item) => item.textContent?.includes(label),
      )!;
    return { element, closed, button, menuItem };
  };

  it('shows the current user', () => {
    const { element } = render();
    const avatar = element.querySelector('img')!;

    expect(element.textContent).toContain(user.name);
    expect(element.textContent).toContain(`@${user.handle}`);
    expect(element.textContent).toContain(user.email);
    expect(avatar.getAttribute('src')).toBe(user.image);
    expect(avatar.getAttribute('alt')).toBe('a11y.avatar');
  });

  it('closes from the close button', () => {
    const { closed, button } = render();

    button('button.close').click();

    expect(closed).toHaveBeenCalledOnce();
  });

  it('exposes menu items as keyboard-reachable links and a logout button', () => {
    const { element, menuItem } = render();
    const links = [...element.querySelectorAll('a.menu-item')].map((a) => a.getAttribute('href'));

    expect(links).toEqual(['/my-page', '/following', '/favorites']);
    expect(menuItem('menu.logout').tagName).toBe('BUTTON');
    expect(menuItem('menu.logout').getAttribute('type')).toBe('button');
  });

  it('navigates and closes from a menu item', async () => {
    const { closed, menuItem } = render();
    const router = TestBed.inject(Router);

    menuItem('menu.following').click();

    expect(closed).toHaveBeenCalledOnce();
    await vi.waitFor(() => expect(router.url).toBe('/following'));
  });

  it('logs out and closes', () => {
    const { closed, menuItem } = render();

    menuItem('menu.logout').click();

    expect(authService.logout).toHaveBeenCalledOnce();
    expect(closed).toHaveBeenCalledOnce();
  });

  it.each([
    {
      label: 'button.editProfile',
      width: '500px',
      dialog: () => import('../edit-profile/edit-profile.component').then((m) => m.EditProfileComponent),
    },
    {
      label: 'button.newPost',
      width: '550px',
      dialog: () => import('../create-post/create-post.component').then((m) => m.CreatePostComponent),
    },
  ])('opens the $label dialog and closes once it is open', async ({ label, width, dialog }) => {
    lazyDialog.open.mockResolvedValue({});
    const { closed, button } = render();

    button(label).click();

    await vi.waitFor(() => expect(closed).toHaveBeenCalledOnce());
    expect(lazyDialog.open).toHaveBeenCalledWith(expect.any(Function), { width, autoFocus: false });
    expect(await lazyDialog.open.mock.calls[0]![0]()).toBe(await dialog());
  });

  it('stays open when the dialog fails to open', async () => {
    lazyDialog.open.mockResolvedValue(null);
    const { closed, button } = render();

    button('button.newPost').click();

    await vi.waitFor(() => expect(lazyDialog.open).toHaveBeenCalled());
    await Promise.resolve();
    expect(closed).not.toHaveBeenCalled();
  });
});
