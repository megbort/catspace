import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { CustomDialogComponent } from './custom-dialog.component';

@Component({
  imports: [CustomDialogComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-custom-dialog [heading]="heading()"><p class="body">Dialog body</p></app-custom-dialog>`,
})
class HostComponent {
  readonly heading = signal<string | undefined>(undefined);
}

describe('CustomDialogComponent', () => {
  const dialogRef = { close: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [provideTranslateService(), { provide: MatDialogRef, useValue: dialogRef }],
    });
  });

  const render = (heading?: string) => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.componentInstance.heading.set(heading);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('projects its content', () => {
    expect(render().querySelector('.body')?.textContent).toBe('Dialog body');
  });

  it('renders the heading when provided', () => {
    expect(render('Log in').querySelector('h3')?.textContent).toBe('Log in');
  });

  it('omits the heading when not provided', () => {
    expect(render().querySelector('h3')).toBeNull();
  });

  it('closes the dialog from the close button', () => {
    const closeButton = render().querySelector<HTMLButtonElement>('button')!;
    expect(closeButton.getAttribute('aria-label')).toBe('button.close');

    closeButton.click();

    expect(dialogRef.close).toHaveBeenCalledOnce();
  });
});
