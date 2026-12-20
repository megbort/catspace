import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  OnInit,
  signal,
} from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { EMPTY, Observable } from 'rxjs';
import { catchError, finalize, take, tap } from 'rxjs/operators';
import { AuthService, FavoriteService, NotificationService, Post } from '../../services';
import { AuthMessageComponent } from '../auth/auth-message.component';

const SPARKLE_DURATION_MS = 800;

export type FavoriteToggleSize = 'small' | 'large';

@Component({
  selector: 'app-favorite-toggle',
  imports: [TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center justify-between gap-2' },
  template: `
    <p [class]="countClass()">
      {{ favoriteCount() }} {{ 'common.favorites' | translate }}
    </p>
    <div class="relative inline-block">
      <button
        type="button"
        class="heart-button bg-transparent border-none p-0 text-catspace-orange hover:text-catspace-dark-orange hover:cursor-pointer"
        [disabled]="loading()"
        (click)="toggle($event)"
        [attr.aria-label]="(isFavorited() ? 'a11y.removeFavorite' : 'a11y.addFavorite') | translate"
      >
        <span class="material-icons" [class]="iconClass()" aria-hidden="true">
          {{ isFavorited() ? 'favorite' : 'favorite_border' }}
        </span>
      </button>
      @if (showSparkles()) {
        <div class="sparkles-container">
          @for (sparkle of sparkles; track sparkle) {
            <span aria-hidden="true" class="sparkle sparkle-{{ sparkle }}">✨</span>
          }
        </div>
      }
    </div>
  `,
})
export class FavoriteToggleComponent implements OnInit {
  private readonly favoriteService = inject(FavoriteService);
  private readonly authService = inject(AuthService);
  private readonly notificationService = inject(NotificationService);
  private readonly translate = inject(TranslateService);
  private readonly dialog = inject(MatDialog);

  readonly post = input.required<Post>();
  readonly size = input<FavoriteToggleSize>('small');

  protected readonly isFavorited = signal(false);
  protected readonly favoriteCount = signal(0);
  protected readonly loading = signal(false);
  protected readonly showSparkles = signal(false);
  protected readonly sparkles = [1, 2, 3, 4, 5];

  protected readonly countClass = computed(() =>
    this.size() === 'large' ? 'subtitle-2' : 'text-body-2 line-clamp-1',
  );
  protected readonly iconClass = computed(() => (this.size() === 'large' ? 'icon-24' : 'icon-18'));

  ngOnInit(): void {
    this.loadFavoriteState();
    this.loadFavoriteCount();
  }

  protected toggle(event: Event): void {
    event.stopPropagation();

    const currentUser = this.authService.currentUserSignal();
    if (!currentUser) {
      this.dialog.open(AuthMessageComponent, { autoFocus: false });
      return;
    }

    const post = this.post();
    if (!post.id || !post.userId) {
      this.notificationService.error(this.translate.instant('favorite.error.favoritePost'));
      return;
    }

    if (this.loading()) {
      return;
    }

    this.loading.set(true);
    const wasFavorited = this.isFavorited();

    if (!wasFavorited) {
      this.showSparkles.set(true);
      setTimeout(() => this.showSparkles.set(false), SPARKLE_DURATION_MS);
    }

    const request: Observable<void> = wasFavorited
      ? this.favoriteService.unfavoritePost(currentUser.id, post.id, post.userId)
      : this.favoriteService.favoritePost(currentUser.id, post.id, post.userId);

    request
      .pipe(
        take(1),
        tap(() => {
          this.isFavorited.set(!wasFavorited);
          this.favoriteCount.update((count) => (wasFavorited ? Math.max(0, count - 1) : count + 1));
        }),
        catchError((error) => {
          console.error('Error toggling favorite:', error);
          this.notificationService.error(
            this.translate.instant(
              wasFavorited ? 'favorite.error.unfavoritePost' : 'favorite.error.favoritePost',
            ),
          );
          return EMPTY;
        }),
        finalize(() => this.loading.set(false)),
      )
      .subscribe();
  }

  private loadFavoriteState(): void {
    const currentUser = this.authService.currentUserSignal();
    const post = this.post();

    if (!currentUser || !post.id) {
      return;
    }

    this.favoriteService
      .isPostFavorited(currentUser.id, post.id)
      .pipe(take(1))
      .subscribe((isFavorited) => this.isFavorited.set(isFavorited));
  }

  private loadFavoriteCount(): void {
    const post = this.post();

    if (!post.id || !post.userId) {
      this.favoriteCount.set(post.favorites || 0);
      return;
    }

    this.favoriteService
      .getPostFavoriteCount(post.userId, post.id)
      .pipe(take(1))
      .subscribe((count) => this.favoriteCount.set(count));
  }
}
