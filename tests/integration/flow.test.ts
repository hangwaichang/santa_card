import { beforeEach, describe, expect, it, vi } from 'vitest';
import { mountApp, type AppDeps } from '../../src/ui/app';
import { PhotoError } from '../../src/services/image-loader';
import type { FaceResult } from '../../src/services/face-detector';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.querySelector<T>(`[data-testid="${id}"]`);

// jsdom 沒有 canvas:給一個什麼都不做的 2D context
function fakeCtx(): CanvasRenderingContext2D {
  const gradient = { addColorStop: () => undefined };
  return new Proxy({} as Record<string, unknown>, {
    get: (target, key) => {
      if (key in target) return target[key as string];
      if (key === 'measureText') return (s: string) => ({ width: Array.from(s).length * 20 });
      if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient;
      return () => undefined;
    },
    set: (target, key, value) => {
      target[key as string] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

function photoCanvas(w = 1000, h = 1200) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function selectFile(name = 'me.jpg', type = 'image/jpeg') {
  const input = $<HTMLInputElement>('photo-input')!;
  Object.defineProperty(input, 'files', { value: [new File(['x'], name, { type })], configurable: true });
  input.dispatchEvent(new Event('change'));
}

let deps: AppDeps & { downloads: { blob: Blob; name: string }[]; face: FaceResult | null | 'throw' };

beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = (() => fakeCtx()) as never;
  HTMLCanvasElement.prototype.toBlob = function (cb: BlobCallback) {
    cb(new Blob(['png'], { type: 'image/png' }));
  };
  document.body.innerHTML = '<div id="app"></div>';
  const d = {
    downloads: [] as { blob: Blob; name: string }[],
    face: { box: { x: 400, y: 400, width: 200, height: 200 }, score: 0.9 } as FaceResult | null | 'throw',
    finder: {
      find: async () => {
        if (d.face === 'throw') throw new Error('model');
        return d.face;
      },
    },
    loadPhoto: async (f: File) => {
      if (!f.type.startsWith('image/')) throw new PhotoError('這個檔案無法讀取，請換一張照片');
      return photoCanvas();
    },
    record: vi.fn(async (o: { draw(t: number): void; durationMs: number; onProgress?(ms: number): void }) => {
      o.draw(0);
      o.onProgress?.(o.durationMs);
      return { blob: new Blob(['video'], { type: 'video/mp4' }), interrupted: false };
    }),
    isTypeSupported: (t: string) => t.startsWith('video/mp4'),
    download: (blob: Blob, name: string) => d.downloads.push({ blob, name }),
  };
  deps = d as typeof deps;
  mountApp(document.getElementById('app')!, deps);
});

describe('做出賀卡並下載(US1)', () => {
  it('開始畫面有隱私說明', () => {
    expect($('privacy')?.textContent).toContain('不會上傳');
  });

  it('選照片 → 調整 → 預覽 → 下載影片', async () => {
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    expect($('face-notice')).toBeNull();
    $('done-button')!.click();
    expect($('preview-canvas')).not.toBeNull();
    expect($('download-button')?.textContent).toContain('下載影片');
    $('download-button')!.click();
    await vi.waitFor(() => expect(deps.downloads.length).toBe(1));
    expect(deps.downloads[0].name).toBe('聖誕賀卡.mp4');
    expect(deps.record).toHaveBeenCalledOnce();
    expect(vi.mocked(deps.record).mock.calls[0][0].durationMs).toBe(7000);
    expect($('record-status')?.textContent).toContain('已下載');
  });

  it('瀏覽器不支援錄影：改下載圖片(FR-013)', async () => {
    deps.isTypeSupported = () => false;
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    $('done-button')!.click();
    expect($('download-button')?.textContent).toContain('下載圖片');
    expect($('format-hint')).not.toBeNull();
    $('download-button')!.click();
    await vi.waitFor(() => expect(deps.downloads[0]?.name).toBe('聖誕賀卡.png'));
  });

  it('非圖片檔：顯示錯誤，留在開始畫面', async () => {
    selectFile('a.txt', 'text/plain');
    await vi.waitFor(() => expect($('error')?.textContent).toBe('這個檔案無法讀取，請換一張照片'));
    expect($('adjust-canvas')).toBeNull();
  });
});

describe('調整(US2)', () => {
  it('找不到臉：顯示提示，仍可完成(FR-004)', async () => {
    deps.face = null;
    selectFile();
    await vi.waitFor(() => expect($('face-notice')?.textContent).toBe('找不到臉，請手動把臉移到框裡'));
    $('done-button')!.click();
    expect($('preview-canvas')).not.toBeNull();
  });

  it('模型載入失敗也退回手動', async () => {
    deps.face = 'throw';
    selectFile();
    await vi.waitFor(() => expect($('face-notice')).not.toBeNull());
  });

  it('滑桿縮放與重設；重新調整時保留設定', async () => {
    selectFile();
    await vi.waitFor(() => expect($('zoom-slider')).not.toBeNull());
    const zoom = $<HTMLInputElement>('zoom-slider')!;
    expect(Number(zoom.value)).toBe(1);
    zoom.value = '2';
    zoom.dispatchEvent(new Event('input'));
    $('done-button')!.click();
    $('back-button')!.click();
    expect(Number($<HTMLInputElement>('zoom-slider')!.value)).toBe(2);
    $('reset-button')!.click();
    expect(Number($<HTMLInputElement>('zoom-slider')!.value)).toBe(1);
  });
});

describe('祝福文字(US3)', () => {
  it('超過字數會被截斷；換照片後文字保留', async () => {
    selectFile();
    await vi.waitFor(() => expect($('to-input')).not.toBeNull());
    const to = $<HTMLInputElement>('to-input')!;
    to.value = '一二三四五六七八九十一二三四五';
    to.dispatchEvent(new Event('input'));
    expect(to.value).toBe('一二三四五六七八九十一二');
    const msg = $<HTMLTextAreaElement>('message-input')!;
    msg.value = '天天開心';
    msg.dispatchEvent(new Event('input'));
    $('change-photo-button')!.click();
    selectFile();
    await vi.waitFor(() => expect($('to-input')).not.toBeNull());
    expect($<HTMLInputElement>('to-input')!.value).toBe('一二三四五六七八九十一二');
    expect($<HTMLTextAreaElement>('message-input')!.value).toBe('天天開心');
  });
});
