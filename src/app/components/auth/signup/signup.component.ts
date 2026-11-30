import { Component, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import {
  email,
  form,
  FormField,
  FormRoot,
  maxLength,
  minLength,
  required,
} from '@angular/forms/signals';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import {
  AuthService,
  NotificationService,
  LoaderService,
} from '../../../services';
import { LoginComponent } from '../login/login.component';
import { CustomDialogComponent } from '../../ui/custom-dialog.component';
import { catchError, finalize, lastValueFrom, of, tap } from 'rxjs';
import { FirebaseError } from 'firebase/app';
import { Router } from '@angular/router';
import { PROFILE_LIMITS } from '../../../shared';

@Component({
  selector: 'app-signup',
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
  templateUrl: './signup.component.html',
})
export class SignupComponent {
  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<SignupComponent>);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly loader = inject(LoaderService);
  private readonly translate = inject(TranslateService);
  private readonly router = inject(Router);

  readonly step = signal<1 | 2>(1);

  readonly account = signal({
    name: '',
    handle: '',
    description: '',
    email: '',
    password: '',
  });

  readonly signupForm = form(
    this.account,
    (path) => {
      required(path.name);
      maxLength(path.name, PROFILE_LIMITS.name);
      required(path.handle);
      maxLength(path.handle, PROFILE_LIMITS.handle);
      maxLength(path.description, PROFILE_LIMITS.description);
      required(path.email);
      email(path.email);
      required(path.password);
      minLength(path.password, 6);
    },
    { submission: { action: () => this.signUp() } },
  );

  private async signUp(): Promise<void> {
    this.loader.show();
    const { password, ...profile } = this.account();

    await lastValueFrom(
      this.authService
        .register(profile.email, password, {
          name: profile.name,
          handle: profile.handle,
          description: profile.description,
        })
        .pipe(
          tap(() => {
            this.notificationService.success(
              this.translate.instant('auth.signUp.success.accountCreated')
            );
            this.dialogRef.close();
            this.router.navigate(['/featured']);
          }),
          catchError((error) => {
            console.error('Registration error:', error);
            this.notificationService.error(this.getErrorMessage(error));
            return of(undefined);
          }),
          finalize(() => this.loader.hide())
        ),
      { defaultValue: undefined }
    );
  }

  login(): void {
    this.dialogRef.close();
    this.dialog.open(LoginComponent, { width: '500px', autoFocus: false });
  }

  private getErrorMessage(error: unknown): string {
    if (error instanceof FirebaseError && error.code === 'auth/email-already-in-use') {
      return this.translate.instant('form.error.emailInUse');
    } else {
      return this.translate.instant('form.error.signUpDefault');
    }
  }
}
