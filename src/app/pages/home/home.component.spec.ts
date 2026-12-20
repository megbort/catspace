import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ChangeDetectionStrategy, Component, input, output, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { HomeComponent } from './home.component';
import { ProfileCardComponent } from '../../components/profile-card/profile-card.component';
import { SignupComponent } from '../../components/auth/signup/signup.component';
import { AuthService, LazyDialogService, User, UserService } from '../../services';
import { USERS } from '../../services/mocks';

@Component({
  selector: 'app-profile-card',
  template: '{{ profile().name }}',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ProfileCardStubComponent {
  readonly profile = input.required<User>();
  readonly view = output<string>();
}

describe('HomeComponent', () => {
  const profiles = Array.from({ length: 6 }, (_, index) => ({
    ...USERS[0]!,
    id: `cat-${index}`,
    name: `Cat ${index}`,
  }));
  const currentUserSignal = signal<User | null>(null);
  const lazyDialog = { open: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    currentUserSignal.set(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideTranslateService(),
        { provide: AuthService, useValue: { currentUserSignal } },
        { provide: UserService, useValue: { getUsers: () => of(profiles) } },
        { provide: LazyDialogService, useValue: lazyDialog },
      ],
    });
    TestBed.overrideComponent(HomeComponent, {
      remove: { imports: [ProfileCardComponent] },
      add: { imports: [ProfileCardStubComponent] },
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const createAccountButtons = () =>
      [...element.querySelectorAll<HTMLButtonElement>('button')].filter(
        (button) => button.textContent?.trim() === 'button.createAccount',
      );
    return { fixture, element, createAccountButtons };
  };

  it('features the first four profiles', () => {
    const { element } = render();
    const cards = [...element.querySelectorAll('app-profile-card')].map((card) => card.textContent);

    expect(cards).toEqual(['Cat 0', 'Cat 1', 'Cat 2', 'Cat 3']);
    expect(element.querySelector('[role="list"]')?.getAttribute('aria-label')).toBe('a11y.featuredProfiles');
  });

  it('opens a featured profile', () => {
    const { fixture } = render();
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const card = fixture.debugElement.query((debug) => debug.name === 'app-profile-card');
    (card.componentInstance as ProfileCardStubComponent).view.emit('cat-2');

    expect(navigate).toHaveBeenCalledWith(['/profile', 'cat-2']);
  });

  it('opens the signup dialog for guests', async () => {
    const { createAccountButtons } = render();
    const buttons = createAccountButtons();

    expect(buttons).toHaveLength(2);
    expect(buttons.every((button) => !button.disabled)).toBe(true);

    buttons[0]!.click();

    expect(lazyDialog.open).toHaveBeenCalledWith(expect.any(Function), { width: '500px', autoFocus: false });
    await expect(lazyDialog.open.mock.calls[0]![0]()).resolves.toBe(SignupComponent);
  });

  it('disables account creation when logged in', () => {
    currentUserSignal.set(USERS[0]!);
    const { createAccountButtons } = render();

    expect(createAccountButtons().every((button) => button.disabled)).toBe(true);
  });
});
