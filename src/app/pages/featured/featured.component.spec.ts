import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { Subject, throwError } from 'rxjs';
import { FeaturedComponent } from './featured.component';
import { ProfileCardComponent } from '../../components/profile-card/profile-card.component';
import { User, UserService } from '../../services';
import { USERS } from '../../services/mocks';
import { GlobalStore } from '../../shared';

@Component({
  selector: 'app-profile-card',
  template: '{{ profile().name }}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ProfileCardStubComponent {
  readonly profile = input.required<User>();
  readonly view = output<string>();
}

describe('FeaturedComponent', () => {
  const profiles = Array.from({ length: 10 }, (_, index) => ({
    ...USERS[0]!,
    id: `cat-${index}`,
    name: `Cat ${index}`,
  }));
  let users$: Subject<User[]>;
  const userService = { getUsers: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    users$ = new Subject();
    userService.getUsers.mockReturnValue(users$);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        GlobalStore,
        { provide: UserService, useValue: userService },
      ],
    });
    TestBed.overrideComponent(FeaturedComponent, {
      remove: { imports: [ProfileCardComponent] },
      add: { imports: [ProfileCardStubComponent] },
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(FeaturedComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const cards = () => element.querySelectorAll('app-profile-card');
    const showMoreButton = () =>
      [...element.querySelectorAll<HTMLButtonElement>('button')].find(
        (button) => button.textContent?.trim() === 'button.showMore',
      );
    const resolve = (users: User[]) => {
      users$.next(users);
      fixture.detectChanges();
    };
    return { fixture, element, cards, showMoreButton, resolve };
  };

  it('shows skeletons while profiles load', () => {
    const { element, cards } = render();

    expect(element.querySelectorAll('app-skeleton')).toHaveLength(8);
    expect(cards()).toHaveLength(0);
  });

  it('renders the first eight profiles and reveals more on demand', () => {
    const { element, cards, showMoreButton, resolve, fixture } = render();

    resolve(profiles);

    expect(element.querySelectorAll('app-skeleton')).toHaveLength(0);
    expect(cards()).toHaveLength(8);

    showMoreButton()!.click();
    fixture.detectChanges();

    expect(cards()).toHaveLength(10);
    expect(showMoreButton()).toBeUndefined();
  });

  it('opens a profile from its card', () => {
    const { fixture, resolve } = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    resolve(profiles);

    const card = fixture.debugElement.query((debug) => debug.name === 'app-profile-card');
    (card.componentInstance as ProfileCardStubComponent).view.emit('cat-3');

    expect(navigate).toHaveBeenCalledWith(['/profile', 'cat-3']);
  });

  it('shows no profiles when loading fails', () => {
    userService.getUsers.mockReturnValue(throwError(() => new Error('offline')));
    const { element, cards } = render();

    expect(cards()).toHaveLength(0);
    expect(element.querySelectorAll('app-skeleton')).toHaveLength(0);
    expect(console.error).toHaveBeenCalled();
  });
});
