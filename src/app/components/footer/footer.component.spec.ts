import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { FooterComponent } from './footer.component';
import { AuthService, LazyDialogService, User } from '../../services';
import { USERS } from '../../services/mocks';

describe('FooterComponent', () => {
  const currentUserSignal = signal<User | null>(null);
  const authService = { currentUserSignal, logout: vi.fn() };
  const lazyDialog = { open: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    currentUserSignal.set(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: AuthService, useValue: authService },
        { provide: LazyDialogService, useValue: lazyDialog },
      ],
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(FooterComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const links = () => [...element.querySelectorAll('a[href]')].map((a) => a.getAttribute('href'));
    const button = (label: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === label,
      );
    return { fixture, links, button };
  };

  describe('when logged out', () => {
    it('shows home and featured links with login and sign up buttons', () => {
      const { links, button } = render();

      expect(links()).toEqual(['/home', '/featured']);
      expect(button('button.login')).toBeDefined();
      expect(button('button.signUp')).toBeDefined();
      expect(button('button.logout')).toBeUndefined();
    });

    it('opens the login dialog lazily', async () => {
      const { button } = render();

      button('button.login')!.click();

      expect(lazyDialog.open).toHaveBeenCalledWith(expect.any(Function), {
        width: '500px',
        autoFocus: false,
      });
      const { LoginComponent } = await import('../auth/login/login.component');
      expect(await lazyDialog.open.mock.calls[0]![0]()).toBe(LoginComponent);
    });

    it('opens the sign up dialog lazily', async () => {
      const { button } = render();

      button('button.signUp')!.click();

      const { SignupComponent } = await import('../auth/signup/signup.component');
      expect(await lazyDialog.open.mock.calls[0]![0]()).toBe(SignupComponent);
    });
  });

  describe('when logged in', () => {
    beforeEach(() => currentUserSignal.set(USERS[0]!));

    it('shows member links and a logout button', () => {
      const { links, button } = render();

      expect(links()).toEqual(['/featured', '/following', '/my-page']);
      expect(button('button.logout')).toBeDefined();
      expect(button('button.login')).toBeUndefined();
    });

    it('logs out from the logout button', () => {
      const { button } = render();

      button('button.logout')!.click();

      expect(authService.logout).toHaveBeenCalledOnce();
    });
  });
});
