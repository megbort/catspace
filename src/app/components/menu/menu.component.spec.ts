import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { MenuComponent } from './menu.component';
import { AuthService, LazyDialogService, ThemeService, User } from '../../services';
import { USERS } from '../../services/mocks';

describe('MenuComponent', () => {
  const user = USERS[0]!;
  const currentUserSignal = signal<User | null>(null);
  const theme = signal<'light' | 'dark'>('light');
  const authService = { currentUserSignal, logout: vi.fn() };
  const themeService = { theme, toggleTheme: vi.fn() };
  const lazyDialog = { open: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    currentUserSignal.set(null);
    theme.set('light');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: AuthService, useValue: authService },
        { provide: ThemeService, useValue: themeService },
        { provide: LazyDialogService, useValue: lazyDialog },
      ],
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(MenuComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const desktopLinks = () =>
      [...element.querySelectorAll('ul a[href]')].map((a) => a.getAttribute('href'));
    const desktopButton = (label: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('.md\\:flex button')].find(
        (b) => b.textContent?.trim() === label || b.getAttribute('aria-label') === label,
      );
    const openMobileMenu = () => {
      element.querySelector<HTMLButtonElement>('button[aria-label="a11y.openMenu"]')!.click();
      fixture.detectChanges();
      const panel = [...document.querySelectorAll('.mat-mdc-menu-panel')].at(-1)!;
      return [...panel.querySelectorAll<HTMLElement>('[mat-menu-item]')];
    };
    return { fixture, component: fixture.componentInstance, element, desktopLinks, desktopButton, openMobileMenu };
  };

  const loadedDialog = async () => lazyDialog.open.mock.calls[0]![0]();

  it('labels the main navigation', () => {
    const nav = render().element.querySelector('nav')!;

    expect(nav.getAttribute('aria-label')).toBe('a11y.mainNavigation');
  });

  describe('when logged out', () => {
    it('shows public links with sign up and login', () => {
      const { desktopLinks, desktopButton } = render();

      expect(desktopLinks()).toEqual(['/home', '/featured']);
      expect(desktopButton('button.signUp')).toBeDefined();
      expect(desktopButton('button.login')).toBeDefined();
      expect(desktopButton('button.newPost')).toBeUndefined();
    });

    it.each([
      {
        label: 'button.signUp',
        dialog: () => import('../auth/signup/signup.component').then((m) => m.SignupComponent),
      },
      {
        label: 'button.login',
        dialog: () => import('../auth/login/login.component').then((m) => m.LoginComponent),
      },
    ])('opens the $label dialog lazily', async ({ label, dialog }) => {
      const { desktopButton } = render();

      desktopButton(label)!.click();

      expect(lazyDialog.open).toHaveBeenCalledWith(expect.any(Function), {
        width: '500px',
        autoFocus: false,
      });
      expect(await loadedDialog()).toBe(await dialog());
    });
  });

  describe('when logged in', () => {
    beforeEach(() => currentUserSignal.set(user));

    it('shows member links and the account avatar', () => {
      const { element, desktopLinks, desktopButton } = render();
      const avatar = element.querySelector<HTMLImageElement>('button[aria-label="a11y.openAccountMenu"] img')!;

      expect(desktopLinks()).toEqual(['/featured', '/following', '/profile/me']);
      expect(avatar.getAttribute('src')).toBe(user.image);
      expect(avatar.getAttribute('alt')).toBe('a11y.avatar');
      expect(desktopButton('button.login')).toBeUndefined();
    });

    it('falls back to the default avatar', () => {
      currentUserSignal.set({ ...user, image: '' });
      const avatar = render().element.querySelector('button[aria-label="a11y.openAccountMenu"] img')!;

      expect(avatar.getAttribute('src')).toContain('no-avatar');
    });

    it('emits open from the account button', () => {
      const { component, desktopButton } = render();
      const opened = vi.fn();
      component.open.subscribe(opened);

      desktopButton('a11y.openAccountMenu')!.click();

      expect(opened).toHaveBeenCalledOnce();
    });

    it('opens the create post dialog lazily', async () => {
      const { desktopButton } = render();

      desktopButton('button.newPost')!.click();

      expect(lazyDialog.open).toHaveBeenCalledWith(expect.any(Function), { width: '550px', autoFocus: false });
      const { CreatePostComponent } = await import('../create-post/create-post.component');
      expect(await loadedDialog()).toBe(CreatePostComponent);
    });

    it('logs out from the mobile menu', () => {
      const items = render().openMobileMenu();

      items.find((item) => item.textContent?.includes('button.logout'))!.click();

      expect(authService.logout).toHaveBeenCalledOnce();
    });
  });

  describe('theme toggle', () => {
    it('reflects and toggles the current theme', () => {
      const { fixture, element } = render();
      const toggles = () => [...element.querySelectorAll<HTMLButtonElement>('.theme-toggle')];

      expect(toggles().map((t) => t.getAttribute('aria-pressed'))).toEqual(['false', 'false']);
      expect(toggles()[0]!.getAttribute('title')).toBe('a11y.darkMode');

      toggles()[0]!.click();
      expect(themeService.toggleTheme).toHaveBeenCalledOnce();

      theme.set('dark');
      fixture.detectChanges();

      expect(toggles().map((t) => t.getAttribute('aria-pressed'))).toEqual(['true', 'true']);
      expect(toggles()[0]!.getAttribute('title')).toBe('a11y.lightMode');
      expect(toggles()[0]!.textContent?.trim()).toBe('light_mode');
    });
  });

  it('lists public links in the mobile menu when logged out', () => {
    const items = render().openMobileMenu();

    const labels = ['menu.home', 'menu.featured', 'button.signUp', 'button.login'];
    expect(items).toHaveLength(labels.length);
    labels.forEach((label, index) => expect(items[index]!.textContent).toContain(label));
  });
});
