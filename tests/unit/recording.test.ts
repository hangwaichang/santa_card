import { describe, expect, it } from 'vitest';
import { fileName, pickMimeType } from '../../src/domain/recording';

describe('pickMimeType(依瀏覽器支援選影片格式，FR-012)', () => {
  it('優先 MP4', () => {
    expect(pickMimeType(() => true)?.ext).toBe('mp4');
  });
  it('不支援 MP4 時用 WebM', () => {
    const r = pickMimeType((t) => t.startsWith('video/webm'));
    expect(r?.ext).toBe('webm');
    expect(r?.mimeType).toBe('video/webm;codecs=vp9,opus');
  });
  it('只支援純 video/mp4 也可以', () => {
    expect(pickMimeType((t) => t === 'video/mp4')).toEqual({ mimeType: 'video/mp4', ext: 'mp4' });
  });
  it('都不支援回傳 null(改下載圖片，FR-013)', () => {
    expect(pickMimeType(() => false)).toBeNull();
  });
  it('檔名', () => {
    expect(fileName('mp4')).toBe('聖誕賀卡.mp4');
    expect(fileName('png')).toBe('聖誕賀卡.png');
  });
});
