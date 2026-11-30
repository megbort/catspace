import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ChangeDetectionStrategy, Component, output, signal } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { BehaviorSubject } from 'rxjs';
import { AppComponent } from './app.component';
import { MenuComponent } from './app/components/menu/menu.component';
import { FooterComponent } from './app/components/footer/footer.component';
import { UserSidenavComponent } from './app/components/user-sidenav/user-sidenav.component';
import { LoaderComponent } from './app/components/ui/loader.component';
import { AuthService, LoaderService } from './app/services';

@Component({ selector: 'app-menu', template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class MenuStubComponent {
  readonly open = output<void>();
}

@Component({ selector: 'app-user-sidenav', template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class UserSidenavStubComponent {
  readonly sidenavClose = output<void>();
}

@Component({ selector: 'app-footer', template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class FooterStubComponent {}

@Component({ selector: 'app-loader', template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class LoaderStubComponent {}

@Component({ template: 'page', changeDetection: ChangeDetectionStrategy.OnPush })
class PageComponent {}

describe('AppComponent', () => {
  const isInitialized = signal(false);
  let isInitialized$: BehaviorSubject<boolean>;
  const initializeUser = vi.fn();
  const loaderService = { show: vi.fn(), hide: vi.fn() };

  const setInitialized = (value: boolean) => {
    isInitialized.set(value);
    isInitialized$.next(value);
  };

  beforeEach(() => {
    vi.clearAllMocks();
    isInitialized.set(false);
    isInitialized$ = new BehaviorSubject(false);
    const authService = { isInitialized, isInitialized$, initializeUser };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'one', component: PageComponent },
          { path: 'two', component: PageComponent },
        ]),
        provideTranslateService(),
        { provide: AuthService, useValue: authService },
        { provide: LoaderService, useValue: loaderService },
      ],
    });
    TestBed.overrideComponent(AppComponent, {
      remove: { imports: [MenuComponent, FooterComponent, UserSidenavComponent, LoaderComponent] },
      add: {
        imports: [MenuStubComponent, FooterStubComponent, UserSidenavStubComponent, LoaderStubComponent],
      },
    });
  });

  afterEach(() => {
    document.body.style.overflow = '';
  });

  const render = () => {
    const fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    return { fixture, component: fixture.componentInstance, element };
  };

  it('shows the loader and initializes auth on start', () => {
    const { element } = render();

    expect(loaderService.show).toHaveBeenCalledOnce();
    expect(initializeUser).toHaveBeenCalledOnce();
    expect(loaderService.hide).not.toHaveBeenCalled();
    expect(element.querySelector('main')).toBeNull();
    expect(element.querySelector('app-loader')).not.toBeNull();
  });

  it('renders the shell and hides the loader once auth is initialized', () => {
    const { fixture, element } = render();

    setInitialized(true);
    fixture.detectChanges();

    expect(loaderService.hide).toHaveBeenCalledOnce();
    expect(element.querySelector('main#main')).not.toBeNull();
    expect(element.querySelector('app-menu')).not.toBeNull();
    expect(element.querySelector('app-footer')).not.toBeNull();
    expect(element.querySelector('.skip-link')?.textContent?.trim()).toBe('a11y.skipToContent');
  });

  it('moves focus to main from the skip link', () => {
    setInitialized(true);
    const { element } = render();
    const main = element.querySelector<HTMLElement>('main')!;

    element.querySelector<HTMLAnchorElement>('.skip-link')!.click();

    expect(document.activeElement).toBe(main);
  });

  it('focuses main after navigations other than the first', async () => {
    setInitialized(true);
    const { fixture, element } = render();
    const router = TestBed.inject(Router);
    const main = element.querySelector<HTMLElement>('main')!;
    const focus = vi.spyOn(main, 'focus');

    await router.navigateByUrl('/one');
    fixture.detectChanges();
    expect(focus).not.toHaveBeenCalled();

    await router.navigateByUrl('/two');

    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('locks body scrolling while the sidenav is open', () => {
    const { component } = render();

    component.onSidenavToggle(true);
    expect(document.body.style.overflow).toBe('hidden');

    component.onSidenavToggle(false);
    expect(document.body.style.overflow).toBe('');
  });
});
