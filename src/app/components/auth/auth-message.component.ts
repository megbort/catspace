import { Component, ChangeDetectionStrategy, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { TranslatePipe } from '@ngx-translate/core';
import { Dialog, DialogType } from '../../shared';
import { SignupComponent } from './signup/signup.component';
import { LoginComponent } from './login/login.component';
import { CustomDialogComponent } from '../ui/custom-dialog.component';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';

@Component({
  selector: 'app-auth-message',
  imports: [
    MatButtonModule,
    MatInputModule,
    TranslatePipe,
    CustomDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: ` <app-custom-dialog>
    <div class="flex flex-col gap-4">
      <p class="subtitle-2 p-2">
        {{ 'auth.authMessage' | translate }}
      </p>
      <div class="flex justify-between gap-4">
        <button
          type="button"
          mat-stroked-button
          class="w-full"
          (click)="openDialog('signUp')"
        >
          {{ 'button.signUp' | translate }}
        </button>
        <button type="button" mat-flat-button class="w-full" (click)="openDialog('login')">
          {{ 'button.login' | translate }}
        </button>
      </div>
    </div>
  </app-custom-dialog>`,
})
export class AuthMessageComponent {
  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<AuthMessageComponent>);

  openDialog(dialog: DialogType): void {
    this.dialogRef.close();
    if (dialog === Dialog.SignUp) {
      this.dialog.open(SignupComponent, { width: '500px', autoFocus: false });
    } else {
      this.dialog.open(LoginComponent, { width: '500px', autoFocus: false });
    }
  }
}
