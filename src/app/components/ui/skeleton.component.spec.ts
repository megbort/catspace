import { TestBed } from '@angular/core/testing';
import { describe, it, expect } from 'vitest';
import { SkeletonComponent } from './skeleton.component';

describe('SkeletonComponent', () => {
  const render = (inputs: { width?: string | number; height?: string | number } = {}) => {
    const fixture = TestBed.createComponent(SkeletonComponent);
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.skeleton')!;
  };

  it('defaults to full width and 1rem height', () => {
    const skeleton = render();
    expect(skeleton.style.width).toBe('100%');
    expect(skeleton.style.height).toBe('1rem');
  });

  it('converts numeric sizes to pixels', () => {
    const skeleton = render({ width: 120, height: 40 });
    expect(skeleton.style.width).toBe('120px');
    expect(skeleton.style.height).toBe('40px');
  });

  it('passes string sizes through unchanged', () => {
    const skeleton = render({ width: '50%', height: '2em' });
    expect(skeleton.style.width).toBe('50%');
    expect(skeleton.style.height).toBe('2em');
  });
});
