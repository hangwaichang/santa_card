// Canvas 繪圖(原創聖誕老公公，憲章 III)。只負責畫，動畫數值來自 domain/timeline。
import { HEAD_SLOT, type Placement } from '../domain/geometry';
import { HEADLINE, wrapText, type CardText } from '../domain/text';
import { CANVAS_H, CANVAS_W, LOOP_MS, snowAt, type Flake, type FrameState } from '../domain/timeline';

export interface Scene {
  photo: CanvasImageSource | null;
  placement: Placement;
  text: CardText;
  snow: Flake[];
}

const RED = '#c8102e';
const RED_DARK = '#8e0b20';
const FUR = '#fbfbf7';
const FUR_SHADE = '#dcdcd4';
const GOLD = '#f6c445';
const FONT_TC = '"Noto Sans TC", "Microsoft JhengHei", "PingFang TC", "Heiti TC", sans-serif';

/** 頭部晃動的支點(脖子) */
const NECK = { x: 360, y: 575 };

export function totalChars(text: CardText): number {
  return Array.from(text.to).length + Array.from(text.message).length;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function ellipsePath(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
}

function background(ctx: CanvasRenderingContext2D, t: number) {
  const sky = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  sky.addColorStop(0, '#081a33');
  sky.addColorStop(0.6, '#173b6d');
  sky.addColorStop(1, '#2a5a8f');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // 星星(固定位置，閃爍)
  for (let i = 0; i < 40; i++) {
    const x = (i * 197) % CANVAS_W;
    const y = (i * 131) % 760;
    const a = 0.35 + 0.35 * Math.sin((2 * Math.PI * (t / LOOP_MS) * ((i % 3) + 1)) + i);
    ctx.fillStyle = `rgba(255,255,230,${a})`;
    ctx.beginPath();
    ctx.arc(x, y, i % 4 === 0 ? 2.2 : 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  // 雪地
  ctx.fillStyle = '#eef4fb';
  ctx.beginPath();
  ctx.moveTo(0, 1030);
  ctx.bezierCurveTo(180, 985, 420, 1060, 720, 1000);
  ctx.lineTo(720, 1280);
  ctx.lineTo(0, 1280);
  ctx.closePath();
  ctx.fill();
}

function headline(ctx: CanvasRenderingContext2D, alpha: number) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'italic bold 60px Georgia, "Times New Roman", serif';
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 12;
  ctx.fillStyle = GOLD;
  ctx.fillText(HEADLINE, CANVAS_W / 2, 72);
  ctx.restore();
}

function legsAndBoots(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = RED_DARK;
  ctx.fillRect(285, 880, 68, 115);
  ctx.fillRect(367, 880, 68, 115);
  ctx.fillStyle = '#1b1b1b';
  roundRect(ctx, 262, 978, 98, 52, 22);
  ctx.fill();
  roundRect(ctx, 360, 978, 98, 52, 22);
  ctx.fill();
}

function arm(ctx: CanvasRenderingContext2D, length: number) {
  // 以 (0,0) 為肩膀、往 -y 方向延伸的手臂
  ctx.lineCap = 'round';
  ctx.strokeStyle = RED;
  ctx.lineWidth = 58;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -length);
  ctx.stroke();
  ctx.fillStyle = FUR;
  roundRect(ctx, -33, -length - 12, 66, 30, 12);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -length - 42, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(-28, -length - 30, 13, 0, Math.PI * 2); // 大拇指
  ctx.fill();
}

function body(ctx: CanvasRenderingContext2D) {
  // 外套
  const coat = ctx.createLinearGradient(200, 0, 520, 0);
  coat.addColorStop(0, RED_DARK);
  coat.addColorStop(0.25, RED);
  coat.addColorStop(0.75, RED);
  coat.addColorStop(1, RED_DARK);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(250, 585);
  ctx.quadraticCurveTo(360, 560, 470, 585);
  ctx.quadraticCurveTo(510, 600, 512, 660);
  ctx.lineTo(530, 905);
  ctx.lineTo(190, 905);
  ctx.lineTo(208, 660);
  ctx.quadraticCurveTo(210, 600, 250, 585);
  ctx.closePath();
  ctx.fill();
  // 中間毛邊與下擺
  ctx.fillStyle = FUR;
  ctx.fillRect(343, 590, 34, 300);
  roundRect(ctx, 182, 878, 356, 44, 20);
  ctx.fill();
  ctx.fillStyle = FUR_SHADE;
  ctx.fillRect(182, 910, 356, 6);
  // 皮帶與金扣
  ctx.fillStyle = '#1b1b1b';
  ctx.fillRect(200, 770, 320, 46);
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 8;
  roundRect(ctx, 326, 762, 68, 62, 8);
  ctx.stroke();
}

function collar(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = FUR;
  ellipsePath(ctx, 360, 585, 128, 34);
  ctx.fill();
}

function photoTransform(ctx: CanvasRenderingContext2D, p: Placement) {
  const s = p.baseScale * p.zoom;
  ctx.translate(HEAD_SLOT.cx, HEAD_SLOT.cy);
  ctx.rotate(p.rotation);
  ctx.scale(s, s);
  ctx.translate(-p.cx, -p.cy);
}

function head(ctx: CanvasRenderingContext2D, scene: Scene, adjust: boolean) {
  const { cx, cy, rx, ry } = HEAD_SLOT;
  ctx.save();
  ellipsePath(ctx, cx, cy, rx, ry);
  ctx.clip();
  ctx.fillStyle = '#e9c4a8';
  ctx.fillRect(cx - rx, cy - ry, rx * 2, ry * 2);
  if (scene.photo) {
    photoTransform(ctx, scene.placement);
    ctx.drawImage(scene.photo, 0, 0);
  }
  ctx.restore();
  ctx.save();
  ellipsePath(ctx, cx, cy, rx, ry);
  ctx.lineWidth = adjust ? 3 : 5;
  ctx.strokeStyle = adjust ? GOLD : 'rgba(255,255,255,0.9)';
  if (adjust) ctx.setLineDash([10, 8]);
  ctx.stroke();
  ctx.restore();
}

function hat(ctx: CanvasRenderingContext2D) {
  // 帽身
  const g = ctx.createLinearGradient(240, 140, 520, 270);
  g.addColorStop(0, RED);
  g.addColorStop(1, RED_DARK);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(240, 276);
  ctx.quadraticCurveTo(290, 120, 470, 150);
  ctx.quadraticCurveTo(535, 165, 552, 232);
  ctx.lineTo(524, 240);
  ctx.quadraticCurveTo(505, 205, 468, 205);
  ctx.lineTo(482, 276);
  ctx.closePath();
  ctx.fill();
  // 毛球
  ctx.fillStyle = FUR;
  ctx.beginPath();
  ctx.arc(542, 244, 27, 0, Math.PI * 2);
  ctx.fill();
  // 帽緣
  roundRect(ctx, 220, 256, 280, 56, 28);
  ctx.fill();
  ctx.fillStyle = FUR_SHADE;
  roundRect(ctx, 226, 296, 268, 12, 6);
  ctx.fill();
}

function snow(ctx: CanvasRenderingContext2D, flakes: Flake[], t: number) {
  for (const f of flakes) {
    const p = snowAt(f, t);
    ctx.fillStyle = `rgba(255,255,255,${f.alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, f.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function messageCard(ctx: CanvasRenderingContext2D, text: CardText, visible: number, alpha: number) {
  const x = 50;
  const y = 1048;
  const w = 620;
  const h = 200;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(255,255,255,0.94)';
  roundRect(ctx, x, y, w, h, 26);
  ctx.fill();
  ctx.lineWidth = 5;
  ctx.strokeStyle = GOLD;
  ctx.stroke();

  // 依字數選字級，讓全部文字塞得進卡片
  let size = 42;
  let lines: { text: string; to: boolean }[] = [];
  for (; size >= 26; size -= 4) {
    ctx.font = `bold ${size}px ${FONT_TC}`;
    const measure = (s: string) => ctx.measureText(s).width;
    lines = [
      ...(text.to ? [{ text: text.to, to: true }] : []),
      ...wrapText(text.message, w - 70, measure).map((s) => ({ text: s, to: false })),
    ];
    if (lines.length * size * 1.3 <= h - 30) break;
  }
  const lh = size * 1.3;
  let ty = y + h / 2 - ((lines.length - 1) * lh) / 2;
  let left = visible;
  ctx.textBaseline = 'middle';
  for (const line of lines) {
    const chars = Array.from(line.text);
    const shown = chars.slice(0, Math.max(0, left)).join('');
    left -= chars.length;
    ctx.font = `bold ${line.to ? size - 6 : size}px ${FONT_TC}`;
    ctx.fillStyle = line.to ? '#1f5f3a' : RED_DARK;
    ctx.textAlign = line.to ? 'left' : 'center';
    ctx.fillText(shown, line.to ? x + 35 : CANVAS_W / 2, ty);
    ty += lh;
  }
  ctx.restore();
}

/** 畫一格。adjust = 調整畫面(不動、照片框外半透明、帽子半透明、虛線框) */
export function renderFrame(ctx: CanvasRenderingContext2D, scene: Scene, fs: FrameState, adjust = false): void {
  ctx.save();
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  background(ctx, fs.t);
  headline(ctx, fs.textAlpha);

  ctx.save();
  ctx.translate(0, fs.bounce);
  legsAndBoots(ctx);
  ctx.save();
  ctx.translate(222, 620);
  ctx.rotate(Math.PI - 0.25); // 左手(畫面左側)自然下垂
  arm(ctx, 150);
  ctx.restore();
  body(ctx);
  ctx.save();
  ctx.translate(498, 620);
  ctx.rotate(0.75 + fs.waveAngle); // 右手揮動
  arm(ctx, 150);
  ctx.restore();
  collar(ctx);

  if (adjust && scene.photo) {
    // 框外的照片淡淡顯示，方便對位
    ctx.save();
    ctx.globalAlpha = 0.35;
    photoTransform(ctx, scene.placement);
    ctx.drawImage(scene.photo, 0, 0);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(NECK.x, NECK.y);
  ctx.rotate(fs.headSway);
  ctx.translate(-NECK.x, -NECK.y);
  head(ctx, scene, adjust);
  ctx.globalAlpha = adjust ? 0.55 : 1;
  hat(ctx);
  ctx.restore();
  ctx.restore();

  snow(ctx, scene.snow, fs.t);
  messageCard(ctx, scene.text, fs.visibleChars, fs.textAlpha);
  ctx.restore();
}
