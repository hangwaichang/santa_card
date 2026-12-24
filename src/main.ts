import './ui/styles.css';
import { MediaPipeFaceFinder } from './services/face-detector';
import { loadPhoto } from './services/image-loader';
import { downloadBlob, recordLoop } from './services/recorder';
import { mountApp } from './ui/app';

const finder = new MediaPipeFaceFinder();
finder.preload();

mountApp(document.getElementById('app')!, {
  finder,
  loadPhoto,
  record: recordLoop,
  isTypeSupported: (t) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(t),
  download: downloadBlob,
});
