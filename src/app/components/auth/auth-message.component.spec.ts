import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { AuthMessageComponent } from './auth-message.component';
import { SignupComponent } from './signup/signup.component';
import { LoginComponent } from './login/login.component';

describe('AuthMessageComponent', () => {
  const dialog = { open: vi.fn() };
  const dialogRef = { close: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MatDialog, useValue: dialog },
        { provide: MatDialogRef, useValue: dialogRef },
      ],
    });
  });

  const clickButton = (label: string) => {
    const fixture = TestBed.createComponent(AuthMessageComponent);
    fixture.detectChanges();
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button');
    [...buttons].find((b) => b.textContent?.trim() === label)!.click();
  };

  it.each([
    ['button.signUp', SignupComponent],
    ['button.login', LoginComponent],
  ])('closes itself and opens the dialog for %s', (label, target) => {
    clickButton(label);

    expect(dialogRef.close).toHaveBeenCalledOnce();
    expect(dialog.open).toHaveBeenCalledWith(target, { width: '500px', autoFocus: false });
  });
});
