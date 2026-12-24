// 把 canvas 動畫錄成影片(MediaRecorder,瀏覽器內建)。只在本機產生檔案。
import type { VideoFormat } from '../domain/recording';

export interface RecordOptions {
  canvas: HTMLCanvasElement;
  /** 畫出第 t 毫秒的畫面 */
  draw(t: number): void;
  durationMs: number;
  format: VideoFormat;
  onProgress?(ms: number): void;
}

export interface RecordResult {
  blob: Blob;
  /** 錄影途中切換了分頁 / 畫面(瀏覽器會暫停動畫，影片可能不完整) */
  interrupted: boolean;
}

export function recordLoop(o: RecordOptions): Promise<RecordResult> {
  return new Promise((resolve, reject) => {
    const stream = o.canvas.captureStream(30);
    const rec = new MediaRecorder(stream, { mimeType: o.format.mimeType, videoBitsPerSecond: 5_000_000 });
    const chunks: Blob[] = [];
    let interrupted = false;
    const onHidden = () => {
      if (document.hidden) interrupted = true;
    };
    document.addEventListener('visibilitychange', onHidden);
    rec.ondataavailable = (e) => {
      if (e.data.size > 0) chunks.push(e.data);
    };
    rec.onerror = () => reject(new Error('錄影失敗'));
    rec.onstop = () => {
      document.removeEventListener('visibilitychange', onHidden);
      stream.getTracks().forEach((t) => t.stop());
      resolve({ blob: new Blob(chunks, { type: o.format.mimeType.split(';')[0] }), interrupted });
    };
    o.draw(0);
    rec.start(250);
    const start = performance.now();
    const tick = () => {
      const t = performance.now() - start;
      if (t >= o.durationMs) {
        o.draw(o.durationMs);
        o.onProgress?.(o.durationMs);
        setTimeout(() => rec.stop(), 120); // 讓最後一格寫進去
        return;
      }
      o.draw(t);
      o.onProgress?.(t);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
