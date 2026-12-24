import './ui/styles.css';
import { MediaPipeFaceFinder } from './services/face-detector';
import { loadPhoto } from './services/image-loader';
import { createMusicPlayer, type MusicPlayer } from './services/music';
import { downloadBlob, recordLoop } from './services/recorder';
import { mountApp } from './ui/app';

const finder = new MediaPipeFaceFinder();
let music: MusicPlayer | null | undefined;
finder.preload();

mountApp(document.getElementById('app')!, {
  finder,
  loadPhoto,
  record: recordLoop,
  isTypeSupported: (t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t),
  download: downloadBlob,
  canShare: (file) => typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] }),
  share: (file) => navigator.share({ files: [file], title: '聖誕賀卡' }),
  inLineApp: /\bLine\//i.test(navigator.userAgent),
  externalBrowserUrl: withParam(location.href, 'openExternalBrowser', '1'),
  music: () => (music === undefined ? (music = createMusicPlayer()) : music),
});

/** LINE 內建瀏覽器看到網址帶 openExternalBrowser=1 時，會改用手機預設瀏覽器開啟 */
function withParam(href: string, key: string, value: string): string {
  const u = new URL(href);
  u.searchParams.set(key, value);
  return u.toString();
}
