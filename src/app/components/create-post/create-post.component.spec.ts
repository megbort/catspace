import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { signal } from '@angular/core';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { provideTranslateService } from '@ngx-translate/core';
import { of, throwError } from 'rxjs';
import { CreatePostComponent } from './create-post.component';
import {
  AuthService,
  LoaderService,
  MediaService,
  NotificationService,
  PostService,
  User,
} from '../../services';
import { USERS } from '../../services/mocks';

describe('CreatePostComponent', () => {
  const currentUserSignal = signal<User | null>(USERS[0]!);
  const authService = { currentUserSignal };
  const notificationService = { success: vi.fn(), error: vi.fn() };
  const loader = { show: vi.fn(), hide: vi.fn() };
  const dialog = { closeAll: vi.fn() };
  const mediaService = { uploadPostImage: vi.fn() };
  const postService = { generatePostId: vi.fn(() => 'post-1'), createPost: vi.fn() };

  const imageFile = (type = 'image/png', size = 1024) => {
    const file = new File(['x'], 'cat.png', { type });
    Object.defineProperty(file, 'size', { value: size });
    return file;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    currentUserSignal.set(USERS[0]!);
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    TestBed.configureTestingModule({
      providers: [
        provideTranslateService(),
        { provide: AuthService, useValue: authService },
        { provide: NotificationService, useValue: notificationService },
        { provide: LoaderService, useValue: loader },
        { provide: MatDialog, useValue: dialog },
        { provide: MatDialogRef, useValue: { close: vi.fn() } },
        { provide: MediaService, useValue: mediaService },
        { provide: PostService, useValue: postService },
      ],
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(CreatePostComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const byLabel = (label: string) =>
      element.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
    const submit = async () => {
      element.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await fixture.whenStable();
    };
    const setContent = (title: string, description = '') =>
      fixture.componentInstance.postContent.set({ title, description });
    return { fixture, component: fixture.componentInstance, element, byLabel, submit, setContent };
  };

  const selectFile = async (component: CreatePostComponent, file: File) => {
    component.onFileSelected({ target: { files: [file] } } as unknown as Event);
    await vi.waitFor(() => expect(component.previewUrl()).not.toBeNull());
  };

  describe('file selection', () => {
    it('rejects unsupported file types', () => {
      const { component } = render();

      component.onFileSelected({ target: { files: [imageFile('image/gif')] } } as unknown as Event);

      expect(notificationService.error).toHaveBeenCalledWith('form.error.invalidFileType');
      expect(component.selectedFile()).toBeNull();
    });

    it('rejects files over 5MB', () => {
      const { component } = render();

      component.onFileSelected({
        target: { files: [imageFile('image/png', 5 * 1024 * 1024 + 1)] },
      } as unknown as Event);

      expect(notificationService.error).toHaveBeenCalledWith('form.error.fileTooLarge');
      expect(component.selectedFile()).toBeNull();
    });

    it('previews a valid image and shows the zoom controls', async () => {
      const { fixture, component, byLabel } = render();

      await selectFile(component, imageFile());
      fixture.detectChanges();

      expect(component.previewUrl()).toMatch(/^data:image\/png;base64,/);
      expect(byLabel('a11y.zoomOut').disabled).toBe(true);

      byLabel('a11y.zoomIn').click();
      fixture.detectChanges();

      expect(byLabel('a11y.zoomOut').disabled).toBe(false);
    });

    it('clears the image on remove', async () => {
      const { component } = render();
      await selectFile(component, imageFile());

      component.removeImage();

      expect(component.selectedFile()).toBeNull();
      expect(component.previewUrl()).toBeNull();
    });
  });

  describe('posting', () => {
    it('requires an image', async () => {
      const { submit, setContent } = render();
      setContent('Nap time');

      await submit();

      expect(notificationService.error).toHaveBeenCalledWith('form.error.imageRequired');
      expect(mediaService.uploadPostImage).not.toHaveBeenCalled();
      expect(loader.show).not.toHaveBeenCalled();
    });

    it.each([
      ['an empty title', '', 'form.error.required'],
      ['a one-letter title', 'N', 'form.error.titleLength'],
      ['a title over 200 characters', 'x'.repeat(201), 'form.error.titleMaxLength'],
    ])('shows an error and does not post with %s', async (_, title, message) => {
      const { fixture, component, element, submit, setContent } = render();
      await selectFile(component, imageFile());
      setContent(title);

      await submit();
      fixture.detectChanges();

      expect(element.querySelector('mat-error')?.textContent?.trim()).toBe(message);
      expect(loader.show).not.toHaveBeenCalled();
      expect(mediaService.uploadPostImage).not.toHaveBeenCalled();
    });

    it('does not post a description over 400 characters', async () => {
      const { component, submit, setContent } = render();
      await selectFile(component, imageFile());
      setContent('Nap time', 'x'.repeat(401));

      await submit();

      expect(component.postForm.description().getError('maxLength')).toBeTruthy();
      expect(mediaService.uploadPostImage).not.toHaveBeenCalled();
    });

    it('uploads the image then creates the post', async () => {
      mediaService.uploadPostImage.mockReturnValue(of('https://img/cat.jpg'));
      postService.createPost.mockReturnValue(of(undefined));
      const { component, submit, setContent } = render();
      const file = imageFile();
      await selectFile(component, file);
      setContent('Nap time', 'Sunbeam');

      await submit();

      expect(mediaService.uploadPostImage).toHaveBeenCalledWith(file, 'post-1');
      expect(postService.createPost).toHaveBeenCalledWith(
        USERS[0]!.id,
        { title: 'Nap time', image: 'https://img/cat.jpg', description: 'Sunbeam', favorites: 0, comments: [] },
        'post-1',
      );
      expect(notificationService.success).toHaveBeenCalledWith('createPost.success.postCreated');
      expect(dialog.closeAll).toHaveBeenCalledOnce();
      expect(loader.hide).toHaveBeenCalledOnce();
      expect(component.postForm().submitting()).toBe(false);
    });

    it('reports a failed post save and keeps the dialog open', async () => {
      mediaService.uploadPostImage.mockReturnValue(of('https://img/cat.jpg'));
      postService.createPost.mockReturnValue(throwError(() => new Error('denied')));
      const { component, submit, setContent } = render();
      await selectFile(component, imageFile());
      setContent('Nap time');

      await submit();

      expect(notificationService.error).toHaveBeenCalledWith('createPost.error.postFailed');
      expect(dialog.closeAll).not.toHaveBeenCalled();
      expect(loader.hide).toHaveBeenCalledOnce();
    });

    it('re-enables posting after an upload failure', async () => {
      mediaService.uploadPostImage.mockReturnValue(throwError(() => new Error('Upload quota exceeded')));
      const { fixture, component, element, submit, setContent } = render();
      await selectFile(component, imageFile());
      setContent('Nap time');

      await submit();
      fixture.detectChanges();

      expect(notificationService.error).toHaveBeenCalledWith('Upload quota exceeded');
      const postButton = [...element.querySelectorAll<HTMLButtonElement>('button')].find(
        (b) => b.textContent?.trim() === 'button.post',
      )!;
      expect(postButton.disabled).toBe(false);
      expect(postService.createPost).not.toHaveBeenCalled();
      expect(loader.hide).toHaveBeenCalledOnce();
    });

    it('reports a missing user', async () => {
      currentUserSignal.set(null);
      const { submit, setContent } = render();
      setContent('Nap time');

      await submit();

      expect(notificationService.error).toHaveBeenCalledWith('form.error.userNotFound');
    });
  });

  it('closes all dialogs on cancel', () => {
    const { component } = render();

    component.close();

    expect(dialog.closeAll).toHaveBeenCalledOnce();
  });
});
