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
    fixture.detectChanges();
    fixture.componentInstance.form.setValue(credentials);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const button = (label: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === label,
      )!;
    return { fixture, component: fixture.componentInstance, button };
  };

  it('disables login while the form is invalid', () => {
    const { fixture, component, button } = render();

    component.form.patchValue({ email: 'not-an-email' });
    fixture.detectChanges();

    expect(button('button.login').disabled).toBe(true);
    component.login();
    expect(authService.login).not.toHaveBeenCalled();
  });

  it('logs in, notifies and closes the dialog on success', () => {
    authService.login.mockReturnValue(of({ user: { uid: 'uid1' } }));
    const { component, button } = render();

    button('button.login').click();

    expect(authService.login).toHaveBeenCalledWith('kiku@example.com', 'secret1');
    expect(notificationService.success).toHaveBeenCalledWith('auth.login.success.loggedIn');
    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(loader.show).toHaveBeenCalledOnce();
    expect(loader.hide).toHaveBeenCalledOnce();
    expect(component.isLoggingIn()).toBe(false);
  });

  it('shows an error and keeps the dialog open on failure', () => {
    authService.login.mockReturnValue(throwError(() => new Error('bad credentials')));
    const { component } = render();

    component.login();

    expect(notificationService.error).toHaveBeenCalledWith('form.error.login');
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(loader.hide).toHaveBeenCalledOnce();
    expect(component.isLoggingIn()).toBe(false);
  });

  it('switches to the sign up dialog', () => {
    const { button } = render();

    button('button.signUp').click();

    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(dialog.open).toHaveBeenCalledWith(SignupComponent, { width: '500px', autoFocus: false });
  });
});
