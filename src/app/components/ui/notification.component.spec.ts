import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';
import { provideTranslateService } from '@ngx-translate/core';
import { NotificationComponent, NotificationData } from './notification.component';

describe('NotificationComponent', () => {
  const snackBarRef = { dismiss: vi.fn() };

  const render = (data: NotificationData) => {
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: MAT_SNACK_BAR_DATA, useValue: data },
        { provide: MatSnackBarRef, useValue: snackBarRef },
      ],
    });
    const fixture = TestBed.createComponent(NotificationComponent);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => vi.clearAllMocks());

  it.each([
    ['success', 'check_circle'],
    ['error', 'error'],
    ['warning', 'warning'],
  ] as const)('renders a %s notification with the %s icon', (type, icon) => {
    const element = render({ message: 'Saved', type });

    expect(element.querySelector('p')?.textContent).toBe('Saved');
    expect(element.firstElementChild?.classList).toContain(type);
    expect(element.querySelector('mat-icon')?.textContent?.trim()).toBe(icon);
  });

  it('dismisses the snack bar from the close button', () => {
    const element = render({ message: 'Saved', type: 'success' });

    const closeButton = element.querySelector<HTMLButtonElement>('button')!;
    expect(closeButton.getAttribute('aria-label')).toBe('a11y.closeNotification');
    closeButton.click();

    expect(snackBarRef.dismiss).toHaveBeenCalledOnce();
  });
});
