import { describe, expect, it } from 'vitest';
import { isTrivial, normalizeBox, type Annotation } from '../src/annotations.ts';
import { urlWithoutQuery } from '../src/environment.ts';

describe('marks', () => {
  it('normalizes boxes drawn in any direction and ignores clicks without a drag', () => {
    expect(normalizeBox({ x: 100, y: 80, w: -40, h: -30 })).toEqual({ x: 60, y: 50, w: 40, h: 30 });
    const box = (w: number, h: number): Annotation => ({ type: 'box', x: 0, y: 0, w, h, color: '#ef4444', size: 3 });
    expect(isTrivial(box(2, 2))).toBe(true);
    expect(isTrivial(box(40, 30))).toBe(false);
    expect(isTrivial({ type: 'arrow', x1: 0, y1: 0, x2: 4, y2: 4, color: '#ef4444', size: 3 })).toBe(true);
    expect(isTrivial({ type: 'text', x: 0, y: 0, text: '  ', color: '#ef4444', size: 3 })).toBe(true);
    expect(isTrivial({ type: 'pen', points: [[1, 1]], color: '#ef4444', size: 3 })).toBe(true);
  });
});

describe('page details', () => {
  it('drops the query string and hash, which often carry tokens', () => {
    expect(urlWithoutQuery('https://app.example.com/reset?token=abc#step-2')).toBe('https://app.example.com/reset');
    expect(urlWithoutQuery('')).toBe('');
    expect(urlWithoutQuery('not a url')).toBe('');
  });
});
