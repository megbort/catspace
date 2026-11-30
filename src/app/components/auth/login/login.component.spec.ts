import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { LoginComponent } from './login.component';
import { SignupComponent } from '../signup/signup.component';
import { AuthService, LoaderService, NotificationService } from '../../../services';

describe('LoginComponent', () => {
  const authService = { login: vi.fn() };
  const notificationService = { success: vi.fn(), error: vi.fn() };
  const loader = { show: vi.fn(), hide: vi.fn() };
  const dialog = { open: vi.fn() };
  const dialogRef = { close: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: authService },
        { provide: NotificationService, useValue: notificationService },
        { provide: LoaderService, useValue: loader },
        { provide: MatDialog, useValue: dialog },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    });
  });

  const credentials = { email: 'kiku@example.com', password: 'secret1' };

  const render = () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.componentInstance.credentials.set(credentials);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const button = (label: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === label,
      )!;
    const submit = async () => {
      element.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };
    return { fixture, component: fixture.componentInstance, button, submit };
  };

  it('prefills the demo account', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();
    const email = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[type=email]')!;

    expect(email.value).toBe('demo3@example.com');
  });

  it('disables login while the form is invalid', async () => {
    const { fixture, component, button, submit } = render();

    component.credentials.update((value) => ({ ...value, email: 'not-an-email' }));
    fixture.detectChanges();

    expect(button('button.login').disabled).toBe(true);
    await submit();
    expect(authService.login).not.toHaveBeenCalled();
  });

  it('logs in, notifies and closes the dialog on success', async () => {
    authService.login.mockReturnValue(of({ user: { uid: 'uid1' } }));
    const { component, submit } = render();

    await submit();

    expect(authService.login).toHaveBeenCalledWith('kiku@example.com', 'secret1');
    expect(notificationService.success).toHaveBeenCalledWith('auth.login.success.loggedIn');
    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(loader.show).toHaveBeenCalledOnce();
    expect(loader.hide).toHaveBeenCalledOnce();
    expect(component.loginForm().submitting()).toBe(false);
  });

  it('shows an error and keeps the dialog open on failure', async () => {
    authService.login.mockReturnValue(throwError(() => new Error('bad credentials')));
    const { component, submit } = render();

    await submit();

    expect(notificationService.error).toHaveBeenCalledWith('form.error.login');
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(loader.hide).toHaveBeenCalledOnce();
    expect(component.loginForm().submitting()).toBe(false);
  });

  it('switches to the sign up dialog', () => {
    const { button } = render();

    button('button.signUp').click();

    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(dialog.open).toHaveBeenCalledWith(SignupComponent, { width: '500px', autoFocus: false });
  });
});
