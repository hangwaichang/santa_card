// 畫面 1:開始。選照片(手機可選相簿或相機)。
import { el } from './dom';

export interface StartView {
  setStatus(text: string): void;
  setError(text: string): void;
}

/** externalBrowserUrl:在 LINE 內建瀏覽器時傳入，顯示「用瀏覽器開啟」提示 */
export function renderStartScreen(root: HTMLElement, externalBrowserUrl: string | null, onFile: (file: File) => void): StartView {
  const input = el('input', { testid: 'photo-input', type: 'file', className: 'visually-hidden' });
  input.accept = 'image/*';
  const pick = el('label', { className: 'btn primary big', text: '📷 選擇照片' }, [input]);
  const status = el('p', { testid: 'status', className: 'status' });
  const error = el('p', { testid: 'error', className: 'error', text: '' });
  error.setAttribute('role', 'alert');
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    input.value = '';
    if (file) onFile(file);
  });
  root.replaceChildren(
    el('main', { className: 'screen start' }, [
      el('div', { className: 'card' }, [
        ...(externalBrowserUrl
          ? [
              el('p', { testid: 'line-banner', className: 'notice' }, [
                '你正在用 LINE 開啟。LINE 內建瀏覽器可能無法儲存影片，建議',
                Object.assign(el('a', { text: '用瀏覽器開啟' }), { href: externalBrowserUrl }),
                '。',
              ]),
            ]
          : []),
        el('div', { className: 'emoji', text: '🎅' }),
        el('h1', { text: '聖誕大頭賀卡' }),
        el('p', { className: 'subtitle', text: '上傳一張自拍，把你的臉變成聖誕老公公，做成會動的祝福影片' }),
        pick,
        status,
        error,
        el('p', { testid: 'privacy', className: 'privacy', text: '🔒 照片只在你的裝置上處理，不會上傳' }),
        el('p', { className: 'tip', text: '小技巧：正面、光線充足、臉不要太小的照片效果最好' }),
      ]),
    ]),
  );
  return {
    setStatus: (t) => (status.textContent = t),
    setError: (t) => (error.textContent = t),
  };
}
