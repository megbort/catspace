import { TestBed } from '@angular/core/testing';
import { describe, it, expect } from 'vitest';
import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UnpicImageDirective } from '@unpic/angular';
import { PriorityImageDirective } from './priority-image.directive';

@Component({
  imports: [UnpicImageDirective, PriorityImageDirective],
  template: `
    <img unpic appPriorityImage src="https://img/hero.jpg" width="800" height="400" alt="Hero" />
    <img unpic src="https://img/other.jpg" width="800" height="400" alt="Other" />
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class HostComponent {}

describe('PriorityImageDirective', () => {
  it('makes marked images load eagerly with high priority', async () => {
    const fixture = TestBed.createComponent(HostComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    const [hero, other] = [...(fixture.nativeElement as HTMLElement).querySelectorAll('img')];

    expect(hero!.loading).toBe('eager');
    expect(hero!.getAttribute('fetchpriority')).toBe('high');
    expect(other!.loading).not.toBe('eager');
    expect(other!.hasAttribute('fetchpriority')).toBe(false);
  });
});
