// 畫面切換：開始 → 調整 → 預覽
import { eyeTilt, fallbackPlacement, headEllipse, initialPlacement } from '../domain/geometry';
import { pickMimeType } from '../domain/recording';
import { cardText } from '../domain/text';
import { makeSnow } from '../domain/timeline';
import type { FaceFinder, FaceResult } from '../services/face-detector';
import { PhotoError } from '../services/image-loader';
import type { MusicPlayer } from '../services/music';
import type { RecordOptions, RecordResult } from '../services/recorder';
import { renderAdjustScreen, type AdjustState } from './adjust-screen';
import { renderPreviewScreen } from './preview-screen';
import type { Scene } from './render';
import { renderStartScreen } from './start-screen';

export interface AppDeps {
  finder: FaceFinder;
  loadPhoto(file: File): Promise<HTMLCanvasElement>;
  record(o: RecordOptions): Promise<RecordResult>;
  isTypeSupported(type: string): boolean;
  download(blob: Blob, name: string): void;
  canShare(file: File): boolean;
  share(file: File): Promise<void>;
  /** 是否在 LINE 內建瀏覽器 */
  inLineApp: boolean;
  /** 用外部瀏覽器開啟本頁的網址 */
  externalBrowserUrl: string;
  /** 取得背景音樂播放器；第一次呼叫時建立(要在使用者點擊時呼叫，瀏覽器才允許播放) */
  music?(): MusicPlayer | null;
}

export function mountApp(root: HTMLElement, deps: AppDeps): void {
  let text = { to: '', message: '' };
  let state: AdjustState | null = null;
  let stopPreview: (() => void) | null = null;
  const scene: Scene = { photo: null, placement: fallbackPlacement(1, 1), text: cardText('', ''), snow: makeSnow(2026, 90) };

  const showStart = () => {
    stopPreview?.();
    const view = renderStartScreen(root, deps.inLineApp ? deps.externalBrowserUrl : null, async (file) => {
      view.setError('');
      view.setStatus('讀取照片中…');
      let photo: HTMLCanvasElement;
      try {
        photo = await deps.loadPhoto(file);
      } catch (e) {
        view.setStatus('');
        view.setError(e instanceof PhotoError ? e.message : '這個檔案無法讀取，請換一張照片');
        return;
      }
      view.setStatus('正在找臉…(第一次需要下載辨識模型，請稍等)');
      let face: FaceResult | null = null;
      try {
        face = await deps.finder.find(photo);
      } catch {
        face = null; // 模型載入失敗：退回手動(FR-004)
      }
      const placement = face
        ? initialPlacement(headEllipse(face.box), face.eyes ? eyeTilt(face.eyes[0], face.eyes[1]) : 0)
        : fallbackPlacement(photo.width, photo.height);
      state = { photo, placement, initial: { ...placement }, faceFound: !!face, ...text };
      scene.photo = photo;
      showAdjust();
    });
  };

  const showAdjust = () => {
    stopPreview?.();
    if (!state) return showStart();
    renderAdjustScreen(root, state, scene, {
      onDone: (s) => {
        text = { to: s.to, message: s.message };
        showPreview();
      },
      onChangePhoto: () => {
        if (state) text = { to: state.to, message: state.message };
        showStart();
      },
    });
  };

  const showPreview = () => {
    if (!state) return showStart();
    scene.placement = state.placement;
    scene.text = cardText(state.to, state.message);
    stopPreview = renderPreviewScreen(
      root,
      scene,
      {
        format: pickMimeType(deps.isTypeSupported),
        record: deps.record,
        download: deps.download,
        canShare: deps.canShare,
        share: deps.share,
        inLineApp: deps.inLineApp,
        externalBrowserUrl: deps.externalBrowserUrl,
        music: deps.music?.() ?? null, // 由「完成，下一步」的點擊同步呼叫到這裡，iPhone 才能出聲
      },
      { onBack: showAdjust, onChangePhoto: showStart },
    );
  };

  showStart();
}
