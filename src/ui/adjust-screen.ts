// 畫面 2:調整頭的位置(拖曳 / 雙指 / 滑桿)與祝福文字(US2、US3)
import { drag, setRotation, setZoom, type Placement } from '../domain/geometry';
import { MAX_MESSAGE, MAX_TO, cardText, limit } from '../domain/text';
import { CANVAS_H, CANVAS_W, frameState } from '../domain/timeline';
import { el } from './dom';
import { renderFrame, totalChars, type Scene } from './render';

export interface AdjustState {
  photo: HTMLCanvasElement;
  placement: Placement;
  initial: Placement;
  faceFound: boolean;
  to: string;
  message: string;
}

export interface AdjustCallbacks {
  onDone(state: AdjustState): void;
  onChangePhoto(): void;
}

export function renderAdjustScreen(root: HTMLElement, state: AdjustState, scene: Scene, cb: AdjustCallbacks): void {
  const canvas = el('canvas', { testid: 'adjust-canvas', className: 'stage adjustable' });
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');


  const toInput = el('input', { testid: 'to-input', type: 'text', className: 'text-input' });
  toInput.placeholder = '收件人(可留白)';
  toInput.value = state.to;
  const msgInput = el('textarea', { testid: 'message-input', className: 'text-input' });
  msgInput.placeholder = '祝福語(留白會用「聖誕快樂，新年快樂!」)';
  msgInput.rows = 2;
  msgInput.value = state.message;
  const toCount = el('span', { className: 'count' });
  const msgCount = el('span', { className: 'count' });

  let pending = false;
  const draw = () => {
    if (pending) return;
    pending = true;
    const run = () => {
      pending = false;
      scene.placement = state.placement;
      scene.text = cardText(state.to, state.message);
      if (ctx) renderFrame(ctx, scene, { ...frameState(2000, 0), headSway: 0, bounce: 0, visibleChars: totalChars(scene.text), textAlpha: 1 }, true);
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else run();
  };
  const sync = () => {
    // 給測試與除錯用：目前的縮放與旋轉
    canvas.dataset.zoom = state.placement.zoom.toFixed(3);
    canvas.dataset.rotation = state.placement.rotation.toFixed(3);
    toCount.textContent = `${Array.from(state.to).length}/${MAX_TO}`;
    msgCount.textContent = `${Array.from(state.message).length}/${MAX_MESSAGE}`;
    draw();
  };

  toInput.addEventListener('input', () => {
    state.to = limit(toInput.value, MAX_TO);
    if (toInput.value !== state.to) toInput.value = state.to;
    sync();
  });
  msgInput.addEventListener('input', () => {
    state.message = limit(msgInput.value, MAX_MESSAGE);
    if (msgInput.value !== state.message) msgInput.value = state.message;
    sync();
  });

  // 拖曳與雙指縮放 / 旋轉
  const pointers = new Map<number, { x: number; y: number }>();
  const toCanvas = (e: PointerEvent) => {
    const r = canvas.getBoundingClientRect();
    const k = r.width ? CANVAS_W / r.width : 1;
    return { x: e.clientX * k, y: e.clientY * k };
  };
  const pair = () => {
    const [a, b] = [...pointers.values()];
    return { dist: Math.hypot(b.x - a.x, b.y - a.y), angle: Math.atan2(b.y - a.y, b.x - a.x), mid: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } };
  };
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    pointers.set(e.pointerId, toCanvas(e));
  });
  canvas.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;
    if (pointers.size === 1) {
      const now = toCanvas(e);
      state.placement = drag(state.placement, now.x - prev.x, now.y - prev.y);
      pointers.set(e.pointerId, now);
    } else if (pointers.size === 2) {
      const before = pair();
      pointers.set(e.pointerId, toCanvas(e));
      const after = pair();
      let p = drag(state.placement, after.mid.x - before.mid.x, after.mid.y - before.mid.y);
      if (before.dist > 0) p = setZoom(p, (p.zoom * after.dist) / before.dist);
      p = setRotation(p, p.rotation + after.angle - before.angle);
      state.placement = p;
    }
    sync();
  });
  const release = (e: PointerEvent) => pointers.delete(e.pointerId);
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      // 電腦：滾輪縮放，Shift + 滾輪旋轉(手機用雙指)
      const dir = (e.deltaY || e.deltaX) < 0 ? 1 : -1;
      state.placement = e.shiftKey
        ? setRotation(state.placement, state.placement.rotation + dir * (Math.PI / 90))
        : setZoom(state.placement, state.placement.zoom * (dir > 0 ? 1.06 : 1 / 1.06));
      sync();
    },
    { passive: false },
  );

  const reset = el('button', { testid: 'reset-button', className: 'btn', text: '↺ 重設', type: 'button' });
  reset.addEventListener('click', () => {
    state.placement = { ...state.initial };
    sync();
  });
  const done = el('button', { testid: 'done-button', className: 'btn primary', text: '完成，下一步 ▶', type: 'button' });
  done.addEventListener('click', () => cb.onDone(state));
  const change = el('button', { testid: 'change-photo-button', className: 'btn ghost', text: '換一張照片', type: 'button' });
  change.addEventListener('click', () => cb.onChangePhoto());

  const notice = state.faceFound
    ? el('p', { className: 'hint', text: '在卡片上用手指調整：單指拖曳移動，雙指縮放、旋轉(電腦：滾輪縮放，Shift + 滾輪旋轉)' })
    : el('p', { testid: 'face-notice', className: 'notice', text: '找不到臉，請手動把臉移到框裡' });

  root.replaceChildren(
    el('main', { className: 'screen adjust' }, [
      el('p', { className: 'step', text: '步驟 2/3:調整大頭、寫祝福' }),
      el('div', { className: 'stage-wrap' }, [canvas]),
      el('div', { className: 'panel' }, [
        el('h2', { text: '調整大頭' }),
        notice,
        reset,
        el('h2', { text: '祝福文字' }),
        el('label', { className: 'field' }, [toInput, toCount]),
        el('label', { className: 'field' }, [msgInput, msgCount]),
        el('div', { className: 'actions' }, [change]),
      ]),
      el('div', { className: 'bottom-bar' }, [done]),
    ]),
  );
  sync();
}
