import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { EditProfileComponent } from './edit-profile.component';
import {
  AuthService,
  LoaderService,
  MediaService,
  NotificationService,
  User,
  UserService,
} from '../../services';
import { USERS } from '../../services/mocks';

describe('EditProfileComponent', () => {
  const user = USERS[0]!;
  const currentUserSignal = signal<User | null>(user);
  const authService = { currentUserSignal };
  const notificationService = { success: vi.fn(), error: vi.fn() };
  const loader = { show: vi.fn(), hide: vi.fn() };
  const dialog = { closeAll: vi.fn() };
  const mediaService = { uploadUserAvatar: vi.fn() };
  const userService = { updateUserProfile: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    currentUserSignal.set(user);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: authService },
        { provide: NotificationService, useValue: notificationService },
        { provide: LoaderService, useValue: loader },
        { provide: MatDialog, useValue: dialog },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: MediaService, useValue: mediaService },
        { provide: UserService, useValue: userService },
      ],
    });
  });

  let submit: () => Promise<void>;

  const render = () => {
    const fixture = TestBed.createComponent(EditProfileComponent);
    fixture.detectChanges();
    submit = async () => {
      (fixture.nativeElement as HTMLElement)
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };
    return fixture.componentInstance;
  };

  const selectFile = async (component: EditProfileComponent, file: File) => {
    component.onFileSelected({ target: { files: [file] } } as unknown as Event);
    await vi.waitFor(() => expect(component.previewUrl()).not.toBeNull());
  };

  it('prefills the form and avatar from the current user', () => {
    const component = render();

    expect(component.profile()).toEqual({
      name: user.name,
      handle: user.handle,
      description: user.description,
    });
    expect(component.avatarUrl()).toBe(user.image);
  });

  it.each([
    ['name', 'x'.repeat(101)],
    ['handle', 'x'.repeat(51)],
    ['description', 'x'.repeat(401)],
    ['name', 'K'],
    ['handle', ''],
  ] as const)('does not save an invalid %s', async (field, value) => {
    const component = render();
    component.profile.update((profile) => ({ ...profile, [field]: value }));

    await submit();

    expect(component.profileForm[field]().invalid()).toBe(true);
    expect(userService.updateUserProfile).not.toHaveBeenCalled();
  });

  it('rejects unsupported avatar types', () => {
    const component = render();

    component.onFileSelected({
      target: { files: [new File(['x'], 'cat.gif', { type: 'image/gif' })] },
    } as unknown as Event);

    expect(notificationService.error).toHaveBeenCalledWith('form.error.invalidFileType');
    expect(component.selectedFile()).toBeNull();
  });

  it('saves profile changes with the existing avatar', async () => {
    userService.updateUserProfile.mockReturnValue(of(undefined));
    const component = render();
    component.profile.update((profile) => ({ ...profile, name: 'Kiku the Great' }));

    await submit();

    const updates = { name: 'Kiku the Great', handle: user.handle, description: user.description, image: user.image };
    expect(mediaService.uploadUserAvatar).not.toHaveBeenCalled();
    expect(userService.updateUserProfile).toHaveBeenCalledWith(user.id, updates);
    expect(currentUserSignal()).toEqual({ ...user, ...updates });
    expect(notificationService.success).toHaveBeenCalledWith('editProfile.success.profileUpdated');
    expect(dialog.closeAll).toHaveBeenCalledOnce();
    expect(component.profileForm().submitting()).toBe(false);
    expect(loader.hide).toHaveBeenCalledOnce();
  });

  it('uploads a new avatar before saving', async () => {
    mediaService.uploadUserAvatar.mockReturnValue(of('https://img/new-avatar.jpg'));
    userService.updateUserProfile.mockReturnValue(of(undefined));
    const component = render();
    const file = new File(['x'], 'avatar.png', { type: 'image/png' });
    await selectFile(component, file);
    expect(component.avatarUrl()).toMatch(/^data:image\/png;base64,/);

    await submit();

    expect(mediaService.uploadUserAvatar).toHaveBeenCalledWith(file, user.id);
    expect(userService.updateUserProfile).toHaveBeenCalledWith(
      user.id,
      expect.objectContaining({ image: 'https://img/new-avatar.jpg' }),
    );
  });

  it('reports avatar upload failures', async () => {
    mediaService.uploadUserAvatar.mockReturnValue(throwError(() => new Error('Upload failed')));
    const component = render();
    await selectFile(component, new File(['x'], 'avatar.png', { type: 'image/png' }));

    await submit();

    expect(notificationService.error).toHaveBeenCalledWith('Upload failed');
    expect(userService.updateUserProfile).not.toHaveBeenCalled();
    expect(component.profileForm().submitting()).toBe(false);
    expect(loader.hide).toHaveBeenCalledOnce();
  });

  it('reports profile update failures and keeps the dialog open', async () => {
    userService.updateUserProfile.mockReturnValue(throwError(() => new Error('denied')));
    const component = render();

    await submit();

    expect(notificationService.error).toHaveBeenCalledWith('editProfile.error.updateProfile');
    expect(currentUserSignal()).toBe(user);
    expect(dialog.closeAll).not.toHaveBeenCalled();
    expect(component.profileForm().submitting()).toBe(false);
    expect(loader.hide).toHaveBeenCalledOnce();
  });

  it('closes all dialogs on cancel', () => {
    render().cancel();

    expect(dialog.closeAll).toHaveBeenCalledOnce();
  });
});
