import { Component, input, output, ChangeDetectionStrategy } from '@angular/core';
import { TranslatePipe } from '@ngx-translate/core';
import { UnpicImageDirective } from '@unpic/angular';
import { Post } from '../../services';
import { FavoriteToggleComponent } from '../favorite-toggle/favorite-toggle.component';

@Component({
  selector: 'app-post-card',
  imports: [TranslatePipe, UnpicImageDirective, FavoriteToggleComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './post-card.component.html',
})
export class PostCardComponent {
  readonly post = input<Post>({
    id: '',
    title: '',
    image: '',
    description: '',
    favorites: 0,
    comments: [],
    userId: '',
  });

  readonly open = output<void>();
}
