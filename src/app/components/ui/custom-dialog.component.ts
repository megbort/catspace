import { Component, inject, input, ChangeDetectionStrategy } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatDialogRef } from '@angular/material/dialog';

import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-custom-dialog',
  imports: [MatButtonModule, MatIconModule, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col p-4">
      <div class="flex justify-end">
        <button
          type="button"
          class="small"
          mat-icon-button
          (click)="close()"
          [attr.aria-label]="'button.close' | translate"
        >
          <mat-icon class="icon-16">close</mat-icon>
        </button>
      </div>

      @if (heading()) {
      <div class="text-center pb-1">
        <h3>{{ heading() }}</h3>
      </div>
      }

      <div class="p-2 grow">
        <ng-content></ng-content>
      </div>
    </div>
  `,
})
export class CustomDialogComponent {
  readonly heading = input<string>();

  private readonly dialogRef = inject(MatDialogRef<CustomDialogComponent>);

  close(): void {
    this.dialogRef.close();
  }
}
