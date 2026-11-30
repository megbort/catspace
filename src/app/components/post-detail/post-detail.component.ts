import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
} from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UnpicImageDirective } from '@unpic/angular';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Post } from '../../services';
import { FavoriteToggleComponent } from '../favorite-toggle/favorite-toggle.component';

@Component({
  selector: 'app-post-detail',
  imports: [
    TranslatePipe,
    UnpicImageDirective,
    MatButtonModule,
    MatIconModule,
    FavoriteToggleComponent,
  ],
  templateUrl: './post-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PostDetailComponent {
  private readonly dialogRef = inject(MatDialogRef<PostDetailComponent>, {
    optional: true,
  });
  private readonly dialogData = inject<{ post?: Post } | null>(
    MAT_DIALOG_DATA,
    { optional: true },
  );

  readonly post = input<Post>({
    id: '',
    title: '',
    image: '',
    description: '',
    favorites: 0,
    comments: [],
    userId: '',
  });

  displayPost = computed(() => this.dialogData?.post ?? this.post());

  close(): void {
    this.dialogRef?.close();
  }
}
