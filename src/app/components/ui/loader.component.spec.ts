import { TestBed } from '@angular/core/testing';
import { describe, it, expect, beforeEach } from 'vitest';
import { signal } from '@angular/core';
import { LoaderComponent } from './loader.component';
import { LoaderService } from '../../services/loader.service';

describe('LoaderComponent', () => {
  const isLoading = signal(false);

  beforeEach(() => {
    isLoading.set(false);
    TestBed.configureTestingModule({
      providers: [{ provide: LoaderService, useValue: { isLoading } }],
    });
  });

  const render = () => {
    const fixture = TestBed.createComponent(LoaderComponent);
    fixture.detectChanges();
    const overlay = (fixture.nativeElement as HTMLElement).firstElementChild!;
    return { fixture, overlay };
  };

  it('is hidden while not loading', () => {
    const { overlay } = render();
    expect(overlay.classList).toContain('invisible');
    expect(overlay.classList).toContain('opacity-0');
  });

  it('becomes visible when loading starts', () => {
    const { fixture, overlay } = render();

    isLoading.set(true);
    fixture.detectChanges();

    expect(overlay.classList).toContain('visible');
    expect(overlay.classList).toContain('opacity-100');
    expect(overlay.classList).not.toContain('invisible');
  });
});
