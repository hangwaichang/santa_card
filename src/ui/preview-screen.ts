// 畫面 3:動畫預覽與儲存(US1、US4)
// 進入畫面就自動錄下第一輪動畫(使用者看預覽的同時影片就做好了),
// 做好後手機用系統分享選單「儲存影片」存到相簿，電腦直接下載。
import { fileName, type VideoFormat } from '../domain/recording';
import { CANVAS_H, CANVAS_W, LOOP_MS, frameState } from '../domain/timeline';
import type { MusicPlayer } from '../services/music';
import type { RecordOptions, RecordResult } from '../services/recorder';
import { el } from './dom';
import { renderFrame, totalChars, type Scene } from './render';

export interface PreviewDeps {
  format: VideoFormat | null;
  record(o: RecordOptions): Promise<RecordResult>;
  download(blob: Blob, name: string): void;
  /** 這個檔案能不能用系統分享選單(Web Share)傳出 */
  canShare(file: File): boolean;
  share(file: File): Promise<void>;
  /** 是否在 LINE 內建瀏覽器 */
  inLineApp: boolean;
  externalBrowserUrl: string;
  /** 背景音樂(不支援 Web Audio 時為 null) */
  music: MusicPlayer | null;
}

export interface PreviewCallbacks {
  onBack(): void;
  onChangePhoto(): void;
}

export function renderPreviewScreen(root: HTMLElement, scene: Scene, deps: PreviewDeps, cb: PreviewCallbacks): () => void {
  const canvas = el('canvas', { testid: 'preview-canvas', className: 'stage' });
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  const chars = totalChars(scene.text);
  const drawAt = (t: number) => {
    if (ctx) renderFrame(ctx, scene, frameState(t, chars));
  };

  let disposed = false;
  let looping = false;
  let start = 0;
  const raf = (f: () => void) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(f) : setTimeout(f, 33));
  const loop = () => {
    if (!looping || disposed) return;
    drawAt(performance.now() - start);
    raf(loop);
  };
  const startLoop = () => {
    if (looping || disposed) return;
    looping = true;
    start = performance.now();
    deps.music?.restart(); // 音樂和動畫一起從頭開始
    raf(loop);
  };

  const status = el('p', { testid: 'record-status', className: 'status' });
  status.setAttribute('aria-live', 'polite');
  const save = el('button', { testid: 'save-button', className: 'btn primary big', text: '準備中…', type: 'button' });
  const download = el('button', { testid: 'download-button', className: 'btn', text: '⬇ 下載檔案', type: 'button' });
  const redo = el('button', { testid: 'redo-button', className: 'btn', text: '↻ 重新製作', type: 'button' });
  const back = el('button', { testid: 'back-button', className: 'btn ghost', text: '重新調整', type: 'button' });
  const change = el('button', { testid: 'change-photo-button', className: 'btn ghost', text: '換一張照片', type: 'button' });
  save.disabled = true;
  download.hidden = true;
  redo.hidden = true;

  let file: File | null = null;
  const kind = deps.format ? '影片' : '圖片';

  const ready = (f: File, warning?: string) => {
    file = f;
    const shareable = deps.canShare(f);
    save.disabled = false;
    save.textContent = shareable ? `📲 存到相簿／分享` : `⬇ 下載${kind}`;
    download.hidden = !shareable; // 可以分享時，另外保留「下載檔案」
    status.textContent =
      warning ??
      (shareable
        ? `${kind}做好了！按下方的按鈕，選「儲存${kind === '影片' ? '影片' : '影像'}」就會存到相簿`
        : `${kind}做好了！`);
  };

  const make = async () => {
    save.disabled = true;
    save.textContent = '準備中…';
    redo.hidden = true;
    download.hidden = true;
    try {
      if (!deps.format) {
        // 不支援錄影：用文字打完的那一格做成圖片(FR-013)
        drawAt(5500);
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
        if (!blob) throw new Error('png');
        if (disposed) return;
        startLoop();
        ready(new File([blob], fileName('png'), { type: 'image/png' }));
        return;
      }
      looping = false;
      const secs = LOOP_MS / 1000;
      status.textContent = `影片製作中… 0 / ${secs} 秒`;
      const result = await deps.record({
        canvas,
        draw: drawAt,
        durationMs: LOOP_MS,
        format: deps.format,
        audio: deps.music?.stream,
        onStart: () => deps.music?.restart(),
        onProgress: (ms) => {
          if (!disposed) status.textContent = `影片製作中… ${Math.min(secs, Math.floor(ms / 1000))} / ${secs} 秒`;
        },
      });
      if (disposed) return;
      startLoop();
      const f = new File([result.blob], fileName(deps.format.ext), { type: result.blob.type || deps.format.mimeType.split(';')[0] });
      if (result.interrupted) {
        redo.hidden = false;
        ready(f, '製作時切換了畫面，影片可能不完整，建議按「重新製作」');
      } else ready(f);
    } catch {
      if (disposed) return;
      startLoop();
      save.textContent = `⬇ 下載${kind}`;
      status.textContent = '製作失敗，請按「重新製作」';
      redo.hidden = false;
    }
  };

  save.addEventListener('click', async () => {
    if (!file) return;
    if (!deps.canShare(file)) {
      deps.download(file, file.name);
      status.textContent = `已下載${kind}`;
      return;
    }
    try {
      await deps.share(file);
    } catch (e) {
      if ((e as Error).name === 'AbortError') return; // 使用者自己關掉分享選單
      deps.download(file, file.name);
      status.textContent = `無法開啟分享選單，已改成下載${kind}`;
    }
  });
  download.addEventListener('click', () => {
    if (file) deps.download(file, file.name);
  });
  redo.addEventListener('click', () => void make());
  const sound = el('button', { testid: 'sound-button', className: 'btn', type: 'button' });
  const syncSound = () => (sound.textContent = deps.music?.muted ? '🔇 音樂關(影片仍有音樂)' : '🔊 音樂開');
  sound.hidden = !deps.music;
  sound.addEventListener('click', () => {
    deps.music?.setMuted(!deps.music.muted);
    syncSound();
  });
  syncSound();
  back.addEventListener('click', () => cb.onBack());
  change.addEventListener('click', () => cb.onChangePhoto());

  const lineTip = deps.inLineApp
    ? [
        el('p', { testid: 'line-tip', className: 'notice' }, [
          'LINE 內建瀏覽器可能無法儲存，若按了沒反應，請',
          Object.assign(el('a', { text: '用瀏覽器開啟' }), { href: deps.externalBrowserUrl }),
          '。',
        ]),
      ]
    : [];

  root.replaceChildren(
    el('main', { className: 'screen preview' }, [
      el('p', { className: 'step', text: '步驟 3/3:儲存賀卡' }),
      el('div', { className: 'stage-wrap' }, [canvas]),
      el('div', { className: 'panel' }, [
        el('h2', { className: 'desktop-only', text: '完成了！' }),
        status,
        ...lineTip,
        ...(deps.format ? [] : [el('p', { testid: 'format-hint', className: 'notice', text: '這個瀏覽器不支援錄影，改存圖片；建議用最新版 Chrome 或 Safari' })]),
        el('div', { className: 'actions' }, [sound, download, redo, back, change]),
      ]),
      el('div', { className: 'bottom-bar' }, [save]),
    ]),
  );
  drawAt(0);
  void make();
  return () => {
    disposed = true;
    looping = false;
    deps.music?.stop();
  };
}
