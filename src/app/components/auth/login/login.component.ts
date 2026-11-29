import { Component, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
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
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { SignupComponent } from '../signup/signup.component';
import { catchError, finalize, of, tap } from 'rxjs';

@Component({
  selector: 'app-login',
  imports: [
    MatButtonModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    FormsModule,
    ReactiveFormsModule,
    CustomDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.component.html',
})
export class LoginComponent implements OnInit {
  form: FormGroup;
  isLoggingIn = signal(false);

  private readonly dialog = inject(MatDialog);
  private readonly dialogRef = inject(MatDialogRef<LoginComponent>);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly loader = inject(LoaderService);
  private readonly formBuilder = inject(FormBuilder);

  constructor() {
    this.form = this.formBuilder.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(6)]],
    });
  }

  ngOnInit(): void {
    this.form.patchValue({
      email: 'demo3@example.com', // Default email for testing
      password: '123456', // Default password for testing
    });
  }

  login(): void {
    if (this.form.valid) {
      this.isLoggingIn.set(true);
      this.loader.show();

      const rawForm = this.form.getRawValue();
      this.authService
        .login(rawForm.email, rawForm.password)
        .pipe(
          catchError((error) => {
            console.error('Login error:', error);
            this.notificationService.error(
              this.translate.instant('form.error.login')
            );
            return of(null);
          }),
          tap((result) => {
            if (result) {
              this.notificationService.success(
                this.translate.instant('auth.login.success.loggedIn')
              );

              this.dialogRef.close();
            }
          }),
          finalize(() => {
            this.isLoggingIn.set(false);
            this.loader.hide();
          })
        )
        .subscribe();
    }
  }

  signUp(): void {
    this.dialogRef.close();
    this.dialog.open(SignupComponent, { width: '500px', autoFocus: false });
  }
}
