import { Component, inject, computed, OnInit, ChangeDetectionStrategy, signal } from '@angular/core';
import { LoaderService, User, UserService } from '../../services';
import { TranslatePipe } from '@ngx-translate/core';
import { ProfileCardComponent } from '../../components/profile-card/profile-card.component';
import { Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { GlobalStore } from '../../shared/state/global.store';
import { SkeletonComponent } from '../../components/ui/skeleton.component';

const PAGE_SIZE = 8;

@Component({
  selector: 'app-featured',
  imports: [TranslatePipe, ProfileCardComponent, SkeletonComponent],
  templateUrl: './featured.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      @apply grow;
    }
  `,
})
export class FeaturedComponent implements OnInit {
  private readonly profiles = signal<User[]>([]);
  private readonly loadedProfiles = signal(PAGE_SIZE);

  visibleProfiles = computed(() => this.profiles().slice(0, this.loadedProfiles()));
  hasMoreProfiles = computed(() => this.loadedProfiles() < this.profiles().length);
  skeletonCards = Array.from({ length: PAGE_SIZE });
  loading = computed(() => this.globalStore.isLoading());

  private readonly globalStore = inject(GlobalStore);
  private readonly router = inject(Router);
  private readonly userService = inject(UserService);
  private readonly loader = inject(LoaderService);

  ngOnInit(): void {
    this.getProfiles();
  }

  getProfiles() {
    this.loader.show();
    this.userService
      .getUsers()
      .pipe(
        map((users: User[]) => users),
        catchError((error) => {
          console.error('Error fetching users:', error);
          return of([]);
        }),
      )
      .subscribe((data: User[]) => {
        this.profiles.set(data);
        this.loader.hide();
      });
  }

  viewProfile(id: string): void {
    this.router.navigate(['/profile', id]);
  }

  showMore(): void {
    this.loadedProfiles.update((count) => count + PAGE_SIZE);
  }
}
