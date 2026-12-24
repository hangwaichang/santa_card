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

let deps: AppDeps & { downloads: { blob: Blob; name: string }[]; shared: File[]; face: FaceResult | null | 'throw' };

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
    shared: [] as File[],
    canShare: () => false,
    share: async (file: File) => {
      d.shared.push(file);
    },
    inLineApp: false,
    externalBrowserUrl: 'https://example.test/?openExternalBrowser=1',
  };
  deps = d as typeof deps;
  mountApp(document.getElementById('app')!, deps);
});

describe('做出賀卡並下載(US1)', () => {
  it('開始畫面有隱私說明', () => {
    expect($('privacy')?.textContent).toContain('不會上傳');
  });

  it('選照片 → 調整 → 預覽(自動做好影片)→ 電腦直接下載', async () => {
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    expect($('face-notice')).toBeNull();
    $('done-button')!.click();
    expect($('preview-canvas')).not.toBeNull();
    // 進入預覽就自動錄影，做好前按鈕不能按
    await vi.waitFor(() => expect($<HTMLButtonElement>('save-button')!.disabled).toBe(false));
    expect(deps.record).toHaveBeenCalledOnce();
    expect(vi.mocked(deps.record).mock.calls[0][0].durationMs).toBe(7000);
    expect($('save-button')?.textContent).toContain('下載影片');
    expect($('download-button')!.hidden).toBe(true);
    $('save-button')!.click();
    expect(deps.downloads[0].name).toBe('聖誕賀卡.mp4');
    expect($('record-status')?.textContent).toContain('已下載');
  });

  it('手機：用分享選單存到相簿或傳到聊天室(US4)', async () => {
    deps.canShare = () => true;
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    $('done-button')!.click();
    await vi.waitFor(() => expect($<HTMLButtonElement>('save-button')!.disabled).toBe(false));
    expect($('save-button')?.textContent).toContain('存到相簿');
    expect($('download-button')!.hidden).toBe(false); // 保留下載當備案
    $('save-button')!.click();
    await vi.waitFor(() => expect(deps.shared.length).toBe(1));
    expect(deps.shared[0].name).toBe('聖誕賀卡.mp4');
    expect(deps.shared[0].type).toBe('video/mp4');
  });

  it('分享選單打不開時改成下載；使用者自己關掉則不下載', async () => {
    deps.canShare = () => true;
    let mode: 'abort' | 'fail' = 'abort';
    deps.share = async () => {
      const e = new Error('x');
      e.name = mode === 'abort' ? 'AbortError' : 'NotAllowedError';
      throw e;
    };
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    $('done-button')!.click();
    await vi.waitFor(() => expect($<HTMLButtonElement>('save-button')!.disabled).toBe(false));
    $('save-button')!.click();
    await new Promise((r) => setTimeout(r, 10));
    expect(deps.downloads.length).toBe(0);
    mode = 'fail';
    $('save-button')!.click();
    await vi.waitFor(() => expect(deps.downloads.length).toBe(1));
  });

  it('在 LINE 內建瀏覽器：開始與預覽畫面都提示用瀏覽器開啟', async () => {
    document.body.innerHTML = '<div id="app"></div>';
    mountApp(document.getElementById('app')!, { ...deps, inLineApp: true });
    const link = $('line-banner')?.querySelector('a');
    expect(link?.getAttribute('href')).toBe('https://example.test/?openExternalBrowser=1');
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    $('done-button')!.click();
    expect($('line-tip')).not.toBeNull();
  });

  it('背景音樂：錄影帶入音訊、錄影開始時音樂從頭、可切換靜音(FR-014)', async () => {
    const audio = { getAudioTracks: () => [] } as unknown as MediaStream;
    const music = { muted: false, restart: vi.fn(), stop: vi.fn(), setMuted(m: boolean) { this.muted = m; }, stream: audio };
    let onStartCalled = false;
    deps.record = vi.fn(async (o) => {
      expect(o.audio).toBe(audio);
      o.onStart?.();
      onStartCalled = true;
      return { blob: new Blob(['v'], { type: 'video/mp4' }), interrupted: false };
    });
    document.body.innerHTML = '<div id="app"></div>';
    mountApp(document.getElementById('app')!, { ...deps, music: () => music });
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    $('done-button')!.click();
    await vi.waitFor(() => expect($<HTMLButtonElement>('save-button')!.disabled).toBe(false));
    expect(onStartCalled).toBe(true);
    expect(music.restart).toHaveBeenCalled();
    expect($('sound-button')?.textContent).toContain('音樂開');
    $('sound-button')!.click();
    expect(music.muted).toBe(true);
    expect($('sound-button')?.textContent).toContain('影片仍有音樂');
    $('back-button')!.click();
    expect(music.stop).toHaveBeenCalled(); // 離開預覽就停
  });

  it('不支援 Web Audio 時不顯示音樂按鈕', async () => {
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    $('done-button')!.click();
    expect($('sound-button')!.hidden).toBe(true);
  });

  it('不在 LINE 時不顯示提示', () => {
    expect($('line-banner')).toBeNull();
  });

  it('瀏覽器不支援錄影：改下載圖片(FR-013)', async () => {
    deps.isTypeSupported = () => false;
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    $('done-button')!.click();
    expect($('format-hint')).not.toBeNull();
    await vi.waitFor(() => expect($<HTMLButtonElement>('save-button')!.disabled).toBe(false));
    expect($('save-button')?.textContent).toContain('下載圖片');
    $('save-button')!.click();
    expect(deps.downloads[0]?.name).toBe('聖誕賀卡.png');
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

  it('滾輪縮放、Shift+滾輪旋轉；重新調整時保留；重設回到自動結果', async () => {
    selectFile();
    await vi.waitFor(() => expect($('adjust-canvas')).not.toBeNull());
    const canvas = () => $('adjust-canvas')!;
    expect(canvas().dataset.zoom).toBe('1.000');
    expect($('zoom-slider')).toBeNull(); // 不再有滑桿
    canvas().dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }));
    expect(Number(canvas().dataset.zoom)).toBeCloseTo(1.06);
    const r0 = Number(canvas().dataset.rotation);
    canvas().dispatchEvent(new WheelEvent('wheel', { deltaY: -100, shiftKey: true, cancelable: true }));
    expect(Number(canvas().dataset.rotation)).toBeCloseTo(r0 + Math.PI / 90, 2);
    $('done-button')!.click();
    $('back-button')!.click();
    expect(Number(canvas().dataset.zoom)).toBeCloseTo(1.06);
    $('reset-button')!.click();
    expect(canvas().dataset.zoom).toBe('1.000');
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
