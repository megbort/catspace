import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { FirebaseError } from 'firebase/app';
import { of, throwError } from 'rxjs';
import { SignupComponent } from './signup.component';
import { LoginComponent } from '../login/login.component';
import { AuthService, LoaderService, NotificationService } from '../../../services';

describe('SignupComponent', () => {
  const authService = { register: vi.fn() };
  const notificationService = { success: vi.fn(), error: vi.fn() };
  const loader = { show: vi.fn(), hide: vi.fn() };
  const dialog = { open: vi.fn() };
  const dialogRef = { close: vi.fn() };
  const router = { navigate: vi.fn() };

  const validForm = {
    name: 'Kiku',
    handle: 'kiku',
    description: 'Fluffy boss',
    email: 'kiku@example.com',
    password: 'secret1',
  };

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
        { provide: Router, useValue: router },
      ],
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(SignupComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const text = () => element.textContent ?? '';
    const button = (label: string) =>
      [...element.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === label,
      )!;
    const submit = async () => {
      element.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };
    return { fixture, component: fixture.componentInstance, element, text, button, submit };
  };

  it('moves between the profile and credentials steps', () => {
    const { fixture, text, button } = render();
    expect(text()).toContain('auth.signUp.step1');

    button('button.next').click();
    fixture.detectChanges();
    expect(text()).toContain('auth.signUp.step2');

    button('button.back').click();
    fixture.detectChanges();
    expect(text()).toContain('auth.signUp.step1');
  });

  it('does not register while the form is invalid', async () => {
    const { submit } = render();

    await submit();

    expect(authService.register).not.toHaveBeenCalled();
  });

  it.each([
    ['name', 101],
    ['handle', 51],
    ['description', 401],
  ] as const)('does not register when the %s is longer than the database allows', async (field, length) => {
    const { component, submit } = render();
    component.account.set({ ...validForm, [field]: 'x'.repeat(length) });

    await submit();

    expect(component.signupForm[field]().getError('maxLength')).toBeTruthy();
    expect(authService.register).not.toHaveBeenCalled();
  });

  it('disables sign up until the credentials are valid', () => {
    const { fixture, component, button } = render();
    component.account.set({ ...validForm, password: '123' });
    button('button.next').click();
    fixture.detectChanges();

    expect(button('button.signUp').disabled).toBe(true);

    component.account.set(validForm);
    fixture.detectChanges();
    expect(button('button.signUp').disabled).toBe(false);
  });

  it('registers, notifies, closes and navigates to featured on success', async () => {
    authService.register.mockReturnValue(of(undefined));
    const { component, submit } = render();
    component.account.set(validForm);

    await submit();

    expect(authService.register).toHaveBeenCalledWith('kiku@example.com', 'secret1', {
      name: 'Kiku',
      handle: 'kiku',
      description: 'Fluffy boss',
    });
    expect(notificationService.success).toHaveBeenCalledWith('auth.signUp.success.accountCreated');
    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(router.navigate).toHaveBeenCalledWith(['/featured']);
    expect(loader.hide).toHaveBeenCalledOnce();
    expect(component.signupForm().submitting()).toBe(false);
  });

  it.each([
    [new FirebaseError('auth/email-already-in-use', 'in use'), 'form.error.emailInUse'],
    [new FirebaseError('auth/network-request-failed', 'offline'), 'form.error.signUpDefault'],
    [new Error('unknown'), 'form.error.signUpDefault'],
  ])('maps %s to %s', async (error, message) => {
    authService.register.mockReturnValue(throwError(() => error));
    const { component, submit } = render();
    component.account.set(validForm);

    await submit();

    expect(notificationService.error).toHaveBeenCalledWith(message);
    expect(dialogRef.close).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(component.signupForm().submitting()).toBe(false);
  });

  it('switches to the login dialog', () => {
    const { button } = render();

    button('button.login').click();

    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(dialog.open).toHaveBeenCalledWith(LoginComponent, { width: '500px', autoFocus: false });
  });
});
