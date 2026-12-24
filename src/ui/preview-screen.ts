// 畫面 3:動畫預覽與下載(US1)
import { fileName, type VideoFormat } from '../domain/recording';
import { CANVAS_H, CANVAS_W, LOOP_MS, frameState } from '../domain/timeline';
import type { RecordOptions, RecordResult } from '../services/recorder';
import { el } from './dom';
import { renderFrame, totalChars, type Scene } from './render';

export interface PreviewDeps {
  format: VideoFormat | null;
  record(o: RecordOptions): Promise<RecordResult>;
  download(blob: Blob, name: string): void;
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

  // 預覽循環
  let running = true;
  let start = performance.now();
  const loop = () => {
    if (!running) return;
    drawAt(performance.now() - start);
    raf(loop);
  };
  const raf = (f: () => void) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(f) : setTimeout(f, 33));
  drawAt(0);
  raf(loop);

  const status = el('p', { testid: 'record-status', className: 'status' });
  const download = el('button', {
    testid: 'download-button',
    className: 'btn primary big',
    text: deps.format ? '⬇ 下載影片' : '⬇ 下載圖片',
    type: 'button',
  });
  const back = el('button', { testid: 'back-button', className: 'btn', text: '重新調整', type: 'button' });
  const change = el('button', { testid: 'change-photo-button', className: 'btn ghost', text: '換一張照片', type: 'button' });
  const buttons = [download, back, change];
  const setBusy = (busy: boolean) => buttons.forEach((b) => (b.disabled = busy));

  download.addEventListener('click', async () => {
    setBusy(true);
    try {
      if (!deps.format) {
        // 不支援錄影：下載文字打完的那一格(FR-013)
        drawAt(5500);
        const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
        if (!blob) throw new Error('png');
        deps.download(blob, fileName('png'));
        status.textContent = '已下載圖片';
        return;
      }
      running = false;
      const secs = LOOP_MS / 1000;
      status.textContent = `錄影中… 0 / ${secs} 秒`;
      const result = await deps.record({
        canvas,
        draw: drawAt,
        durationMs: LOOP_MS,
        format: deps.format,
        onProgress: (ms) => (status.textContent = `錄影中… ${Math.min(secs, Math.floor(ms / 1000))} / ${secs} 秒`),
      });
      deps.download(result.blob, fileName(deps.format.ext));
      status.textContent = result.interrupted
        ? '錄影時切換了畫面，影片可能不完整，請停在這個畫面再下載一次'
        : '已下載！可以傳給朋友了 🎄';
    } catch {
      status.textContent = '下載失敗，請再試一次';
    } finally {
      setBusy(false);
      if (!running) {
        running = true;
        start = performance.now();
        raf(loop);
      }
    }
  });
  back.addEventListener('click', () => cb.onBack());
  change.addEventListener('click', () => cb.onChangePhoto());

  root.replaceChildren(
    el('main', { className: 'screen preview' }, [
      el('div', { className: 'stage-wrap' }, [canvas]),
      el('div', { className: 'panel' }, [
        el('h2', { text: '完成了！' }),
        download,
        status,
        ...(deps.format
          ? [el('p', { className: 'hint', text: `影片約 ${LOOP_MS / 1000} 秒，格式 ${deps.format.ext.toUpperCase()}` })]
          : [el('p', { testid: 'format-hint', className: 'notice', text: '這個瀏覽器不支援錄影，改下載圖片；建議用最新版 Chrome 或 Safari' })]),
        el('div', { className: 'actions' }, [back, change]),
      ]),
    ]),
  );
  return () => (running = false);
}
