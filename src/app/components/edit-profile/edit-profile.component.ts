import { Component, inject, OnInit, signal, ChangeDetectionStrategy } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { CustomDialogComponent } from '../ui/custom-dialog.component';
import {
  LoaderService,
  NotificationService,
  AuthService,
  UserService,
  MediaService,
  User,
} from '../../services';
import { catchError, finalize, of, tap } from 'rxjs';

interface ProfileUpdates {
  name: string;
  handle: string;
  description?: string;
  image?: string;
}

@Component({
  selector: 'app-edit-profile',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    FormsModule,
    ReactiveFormsModule,
    CustomDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './edit-profile.component.html',
})
export class EditProfileComponent implements OnInit {
  form: FormGroup;
  selectedFile = signal<File | null>(null);
  previewUrl = signal<string | null>(null);
  isSaving = signal(false);

  private readonly dialog = inject(MatDialog);
  private readonly loader = inject(LoaderService);
  private readonly notificationService = inject(NotificationService);
  private readonly formBuilder = inject(FormBuilder);
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly mediaService = inject(MediaService);
  private readonly translate = inject(TranslateService);

  constructor() {
    this.form = this.formBuilder.group({
      name: ['', [Validators.required, Validators.minLength(2)]],
      handle: ['', [Validators.required]],
      description: ['', [Validators.maxLength(400)]],
      avatar: [''],
    });
  }

  ngOnInit(): void {
    const currentUser = this.authService.currentUserSignal();

    if (currentUser) {
      this.form.patchValue({
        name: currentUser.name || '',
        handle: currentUser.handle || '',
        description: currentUser.description || '',
        avatar: currentUser.image || '',
      });
    }
  }

  cancel(): void {
    this.selectedFile.set(null);
    this.previewUrl.set(null);
    this.dialog.closeAll();
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];

    if (file) {
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png'];
      if (!allowedTypes.includes(file.type)) {
        this.notificationService.error(
          this.translate.instant('form.error.invalidFileType')
        );
        return;
      }

      const maxSize = 5 * 1024 * 1024; // 5MB
      if (file.size > maxSize) {
        this.notificationService.error(
          this.translate.instant('form.error.fileTooLarge')
        );
        return;
      }

      this.selectedFile.set(file);

      const reader = new FileReader();
      reader.onload = (fileReadEvent) => {
        const previewUrl = fileReadEvent.target?.result as string;
        this.previewUrl.set(previewUrl);
        this.form.patchValue({ avatar: previewUrl });
      };
      reader.readAsDataURL(file);
    }
  }

  save(): void {
    if (this.form.valid) {
      this.isSaving.set(true);
      this.loader.show();

      const currentUser = this.authService.currentUserSignal();

      if (!currentUser) {
        this.loader.hide();
        this.notificationService.error(
          this.translate.instant('form.error.userNotFound')
        );
        return;
      }

      const selectedFile = this.selectedFile();
      if (selectedFile) {
        this.mediaService
          .uploadUserAvatar(selectedFile, currentUser.id)
          .pipe(
            tap((imageUrl) => {
              this.updateProfile(currentUser, imageUrl);
            }),
            catchError((error) => {
              const errorMessage =
                error?.message ||
                this.translate.instant('form.error.uploadFailed');
              this.notificationService.error(errorMessage);
              this.isSaving.set(false);
              this.loader.hide();
              return of(null);
            })
          )
          .subscribe();
      } else {
        const existingImageUrl = this.form.value.avatar ?? '';
        this.updateProfile(currentUser, existingImageUrl);
      }
    }
  }

  private updateProfile(currentUser: User, imageUrl: string): void {
    const profileUpdates: ProfileUpdates = {
      name: this.form.value.name,
      handle: this.form.value.handle,
      description: this.form.value.description ?? '',
      image: imageUrl,
    };

    this.userService
      .updateUserProfile(currentUser.id, profileUpdates)
      .pipe(
        tap(() => {
          const updatedUser = { ...currentUser, ...profileUpdates };
          this.authService.currentUserSignal.set(updatedUser);

          this.notificationService.success(
            this.translate.instant('editProfile.success.profileUpdated')
          );
          this.dialog.closeAll();
        }),
        catchError(() => {
          this.notificationService.error(
            this.translate.instant('editProfile.error.updateProfile')
          );
          return of(null);
        }),
        finalize(() => {
          this.isSaving.set(false);
          this.loader.hide();
        })
      )
      .subscribe();
  }
}
