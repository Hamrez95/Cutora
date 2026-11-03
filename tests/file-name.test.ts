import { describe, expect, it } from 'vitest';
import { renamedFileName, splitFileName } from '../src/renderer/studio/file-name';
describe('rename without exposing the original extension', () => {
  it('edits just the stem and preserves the exact original extension', () => {
    expect(splitFileName('GOPR9534.JPG')).toEqual({ stem: 'GOPR9534', extension: '.JPG' });
    expect(renamedFileName('GOPR9534.JPG', 'نصب کاشی')).toBe('نصب کاشی.JPG');
    expect(renamedFileName('clip.Mp4', 'new name')).toBe('new name.Mp4');
  });
  it('preserves dots inside the editable name', () => {
    expect(splitFileName('day.02.take.mp4').stem).toBe('day.02.take');
    expect(renamedFileName('day.02.take.mp4', 'day.03.final')).toBe('day.03.final.mp4');
  });
  it('does not invent extensions for extensionless names or dotfiles', () => {
    expect(renamedFileName('clip', 'new')).toBe('new');
    expect(splitFileName('.hidden')).toEqual({ stem: '.hidden', extension: '' });
  });
});
