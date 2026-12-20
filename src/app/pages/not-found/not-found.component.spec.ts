import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { NotFoundComponent } from './not-found.component';

describe('NotFoundComponent', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideTranslateService()],
    });
  });

  it('explains the missing page and links back to home and featured', () => {
    const fixture = TestBed.createComponent(NotFoundComponent);
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;
    const links = [...element.querySelectorAll('a')].map((link) => [
      link.textContent?.trim(),
      link.getAttribute('href'),
    ]);

    expect(element.querySelector('h1')?.textContent).toBe('notFound.title');
    expect(element.textContent).toContain('notFound.message');
    expect(links).toEqual([
      ['notFound.home', '/home'],
      ['notFound.featured', '/featured'],
    ]);
  });
});
