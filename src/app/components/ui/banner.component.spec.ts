import { TestBed } from '@angular/core/testing';
import { describe, it, expect } from 'vitest';
import { BannerComponent } from './banner.component';

describe('BannerComponent', () => {
  const render = (content?: string) => {
    const fixture = TestBed.createComponent(BannerComponent);
    if (content !== undefined) fixture.componentRef.setInput('content', content);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('renders the content input', () => {
    expect(render('Beta release').querySelector('p')?.textContent).toBe('Beta release');
  });

  it('renders an empty paragraph by default', () => {
    expect(render().querySelector('p')?.textContent).toBe('');
  });
});
