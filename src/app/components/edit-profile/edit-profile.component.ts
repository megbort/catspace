import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import {
  form,
  FormField,
  FormRoot,
  maxLength,
  minLength,
  required,
} from '@angular/forms/signals';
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
import { catchError, finalize, lastValueFrom, Observable, of, switchMap, tap } from 'rxjs';
import { PROFILE_LIMITS } from '../../shared';

const DEFAULT_AVATAR =
  'https://res.cloudinary.com/dm1yyjg7i/image/upload/v1753057717/catspace/no-avatar_mm3idt.png';

@Component({
  selector: 'app-edit-profile',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatInputModule,
    MatFormFieldModule,
    MatProgressSpinnerModule,
    TranslatePipe,
    FormField,
    FormRoot,
    CustomDialogComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './edit-profile.component.html',
})
export class EditProfileComponent {
  private readonly dialog = inject(MatDialog);
  private readonly loader = inject(LoaderService);
  private readonly notificationService = inject(NotificationService);
  private readonly authService = inject(AuthService);
  private readonly userService = inject(UserService);
  private readonly mediaService = inject(MediaService);
  private readonly translate = inject(TranslateService);

  private readonly currentUser = this.authService.currentUserSignal();

  readonly selectedFile = signal<File | null>(null);
  readonly previewUrl = signal<string | null>(null);
  readonly avatarUrl = computed(
    () => this.previewUrl() || this.currentUser?.image || DEFAULT_AVATAR,
  );

  readonly profile = signal({
    name: this.currentUser?.name || '',
    handle: this.currentUser?.handle || '',
    description: this.currentUser?.description || '',
  });

  readonly profileForm = form(
    this.profile,
    (path) => {
      required(path.name);
      minLength(path.name, 2);
      maxLength(path.name, PROFILE_LIMITS.name);
      required(path.handle);
      maxLength(path.handle, PROFILE_LIMITS.handle);
      maxLength(path.description, PROFILE_LIMITS.description);
    },
    { submission: { action: () => this.save() } },
  );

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
        this.previewUrl.set(fileReadEvent.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  }

  private async save(): Promise<void> {
    const currentUser = this.currentUser;

    if (!currentUser) {
      this.notificationService.error(
        this.translate.instant('form.error.userNotFound')
      );
      return;
    }

    this.loader.show();
    await lastValueFrom(
      this.resolveImageUrl(currentUser).pipe(
        switchMap((image) => {
          if (image === null) {
            return of(undefined);
          }
          const updates = { ...this.profile(), image };
          return this.userService.updateUserProfile(currentUser.id, updates).pipe(
            tap(() => {
              this.authService.currentUserSignal.set({ ...currentUser, ...updates });
              this.notificationService.success(
                this.translate.instant('editProfile.success.profileUpdated')
              );
              this.dialog.closeAll();
            }),
            catchError(() => {
              this.notificationService.error(
                this.translate.instant('editProfile.error.updateProfile')
              );
              return of(undefined);
            })
          );
        }),
        finalize(() => this.loader.hide())
      ),
      { defaultValue: undefined }
    );
  }

  private resolveImageUrl(currentUser: User): Observable<string | null> {
    const selectedFile = this.selectedFile();
    if (!selectedFile) {
      return of(currentUser.image || '');
    }

    return this.mediaService.uploadUserAvatar(selectedFile, currentUser.id).pipe(
      catchError((error: unknown) => {
        this.notificationService.error(
          (error instanceof Error && error.message) ||
            this.translate.instant('form.error.uploadFailed')
        );
        return of(null);
      })
    );
  }
}
