import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatInputModule } from '@angular/material/input';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CustomDialogComponent } from '../../ui/custom-dialog.component';
import {
  AuthService,
  LoaderService,
  NotificationService,
} from '../../../services';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { email, form, FormField, FormRoot, minLength, required } from '@angular/forms/signals';
import { SignupComponent } from '../signup/signup.component';
import { catchError, finalize, lastValueFrom, of, tap } from 'rxjs';

const DEMO_CREDENTIALS = { email: 'demo3@example.com', password: '123456' };

@Component({
  selector: 'app-login',
  imports: [
    MatButtonModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    FormField,
    FormRoot,
    CustomDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.component.html',
})
export class LoginComponent {
  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<LoginComponent>);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly loader = inject(LoaderService);

  readonly credentials = signal({ ...DEMO_CREDENTIALS });

  readonly loginForm = form(
    this.credentials,
    (path) => {
      required(path.email);
      email(path.email);
      required(path.password);
      minLength(path.password, 6);
    },
    { submission: { action: () => this.login() } },
  );

  private async login(): Promise<void> {
    this.loader.show();
    const credentials = this.credentials();

    await lastValueFrom(
      this.authService.login(credentials.email, credentials.password).pipe(
        tap(() => {
          this.notificationService.success(
            this.translate.instant('auth.login.success.loggedIn')
          );
          this.dialogRef.close();
        }),
        catchError((error) => {
          console.error('Login error:', error);
          this.notificationService.error(
            this.translate.instant('form.error.login')
          );
          return of(undefined);
        }),
        finalize(() => this.loader.hide())
      ),
      { defaultValue: undefined }
    );
  }

  signUp(): void {
    this.dialogRef.close();
    this.dialog.open(SignupComponent, { width: '500px', autoFocus: false });
  }
}
