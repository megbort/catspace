import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { provideRouter, TitleStrategy } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { provideTranslateService, TranslateService } from '@ngx-translate/core';
import { TranslatedTitleStrategy } from './translated-title-strategy';

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class PageComponent {}

describe('TranslatedTitleStrategy', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'home', title: 'pageTitle.home', component: PageComponent },
          { path: 'missing', title: 'pageTitle.missing', component: PageComponent },
          { path: 'untitled', component: PageComponent },
        ]),
        provideTranslateService(),
        { provide: TitleStrategy, useClass: TranslatedTitleStrategy },
      ],
    });
    const translate = TestBed.inject(TranslateService);
    translate.setTranslation('en', { pageTitle: { home: 'Home' } });
    translate.use('en');
  });

  const titleAfterVisiting = async (url: string) => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    return TestBed.inject(Title).getTitle();
  };

  it('translates the route title and appends the app name', async () => {
    expect(await titleAfterVisiting('/home')).toBe('Home | Catspace');
  });

  it('falls back to the key when no translation exists', async () => {
    expect(await titleAfterVisiting('/missing')).toBe('pageTitle.missing | Catspace');
  });

  it('uses the app name for routes without a title', async () => {
    expect(await titleAfterVisiting('/untitled')).toBe('Catspace');
  });
});
