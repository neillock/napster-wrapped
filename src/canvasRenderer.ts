import type { WrappedData } from './types';

export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 600;
export const SLIDE_DURATIONS = [3.0, 3.0, 3.0, 3.2, 3.0, 3.8] as const;
export const TOTAL_DURATION = SLIDE_DURATIONS.reduce((a, b) => a + b, 0);

const SLIDE_TRACK_INDEX = [0, 1, 2, 3, 5, 4];

// Palette matching our Win98 + Winamp 2.09 visual design
const C = {
  teal: '#008080',
  winBg: '#C0C0C0',
  winLight: '#FFFFFF',
  winHilite: '#DFDFDF',
  winShadow: '#808080',
  winDark: '#000000',
  winNavy: '#000080',
  winBlue: '#1084D0',

  waBg: '#232635',
  waBgTop: '#2F3448',
  waBgBot: '#1E2130',
  waLight: '#5B627D',
  waDark: '#10121B',
  waGold: '#D4BC74',
  waGoldDim: '#75663C',
  waLcd: '#000000',
  waGreen: '#00EE00',
  waGreenBright: '#38FF50',
  waGreenDim: '#001A00',
  waYellow: '#FFE020',
  waOrange: '#FF8818',
  waRed: '#FF2828',
  waSel: '#0000A8',
  waBtn: '#9BA3B8',
  waBtnHi: '#D8DEEE',
  waBtnLo: '#474E63',

  crtBg: '#0B0F18',
  crtCard: '#141B29',
  crtBorder: '#2A354C',
  cyan: '#2EF2FF',
  amber: '#FFBE2E',
  pink: '#FF5288',
  muted: '#94A3B8',
};

const FONT_UI = 'Tahoma, "MS Sans Serif", "Segoe UI", Arial, sans-serif';
const FONT_HERO = '"Arial Black", Impact, Tahoma, sans-serif';
const FONT_MONO = '"Courier New", Monaco, Menlo, monospace';

const NUM_BANDS = 19;

export interface SpectrumState {
  peaks: number[];
}

export function createSpectrumState(): SpectrumState {
  return { peaks: new Array<number>(NUM_BANDS).fill(0.2) };
}

export function slideForTime(t: number): { slideIdx: number; slideProgress: number } {
  const wrappedT = ((t % TOTAL_DURATION) + TOTAL_DURATION) % TOTAL_DURATION;
  let acc = 0;
  for (let i = 0; i < SLIDE_DURATIONS.length; i++) {
    const dur = SLIDE_DURATIONS[i];
    if (wrappedT < acc + dur || i === SLIDE_DURATIONS.length - 1) {
      return { slideIdx: i, slideProgress: Math.max(0, Math.min(1, (wrappedT - acc) / dur)) };
    }
    acc += dur;
  }
  return { slideIdx: SLIDE_DURATIONS.length - 1, slideProgress: 1 };
}

export function slideStartTime(slideIdx: number): number {
  let acc = 0;
  for (let i = 0; i < Math.min(slideIdx, SLIDE_DURATIONS.length); i++) {
    acc += SLIDE_DURATIONS[i];
  }
  return acc;
}

function fillRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function strokeRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string, lw = 1) {
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, Math.round(h) - 1);
}

function fillGradientH(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c1: string, c2: string) {
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function fillGradientV(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c1: string, c2: string) {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function drawWin98Raised(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill = C.winBg, thick = true) {
  fillRect(ctx, x, y, w, h, fill);
  fillRect(ctx, x, y, w, 1, C.winLight);
  fillRect(ctx, x, y, 1, h, C.winLight);
  fillRect(ctx, x, y + h - 1, w, 1, C.winDark);
  fillRect(ctx, x + w - 1, y, 1, h, C.winDark);
  if (thick) {
    fillRect(ctx, x + 1, y + 1, w - 2, 1, C.winHilite);
    fillRect(ctx, x + 1, y + 1, 1, h - 2, C.winHilite);
    fillRect(ctx, x + 1, y + h - 2, w - 2, 1, C.winShadow);
    fillRect(ctx, x + w - 2, y + 1, 1, h - 2, C.winShadow);
  }
}

function drawWin98Inset(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fill: string | null = null, thick = true) {
  if (fill) fillRect(ctx, x, y, w, h, fill);
  fillRect(ctx, x, y, w, 1, C.winShadow);
  fillRect(ctx, x, y, 1, h, C.winShadow);
  fillRect(ctx, x, y + h - 1, w, 1, C.winLight);
  fillRect(ctx, x + w - 1, y, 1, h, C.winLight);
  if (thick) {
    fillRect(ctx, x + 1, y + 1, w - 2, 1, C.winDark);
    fillRect(ctx, x + 1, y + 1, 1, h - 2, C.winDark);
    fillRect(ctx, x + 1, y + h - 2, w - 2, 1, C.winHilite);
    fillRect(ctx, x + w - 2, y + 1, 1, h - 2, C.winHilite);
  }
}

function drawWinampBevel(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, inset = false) {
  const tl = inset ? C.waDark : C.waLight;
  const br = inset ? C.waLight : C.waDark;
  fillRect(ctx, x, y, w, 1, tl);
  fillRect(ctx, x, y, 1, h, tl);
  fillRect(ctx, x, y + h - 1, w, 1, br);
  fillRect(ctx, x + w - 1, y, 1, h, br);
}

function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  font: string,
  color: string,
  align: CanvasTextAlign = 'left',
  shadow?: string,
  maxWidth?: number
) {
  ctx.font = font;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  if (shadow) {
    ctx.fillStyle = shadow;
    if (maxWidth) ctx.fillText(text, Math.round(x + 1), Math.round(y + 1), maxWidth);
    else ctx.fillText(text, Math.round(x + 1), Math.round(y + 1));
  }
  ctx.fillStyle = color;
  if (maxWidth) ctx.fillText(text, Math.round(x), Math.round(y), maxWidth);
  else ctx.fillText(text, Math.round(x), Math.round(y));
}

function truncateText(text: string, maxChars: number): string {
  return text.length > maxChars ? `${text.slice(0, maxChars - 1)}…` : text;
}

// 7-Segment LED Digits
const SEG_MAP = [
  [1, 1, 1, 1, 1, 1, 0],
  [0, 1, 1, 0, 0, 0, 0],
  [1, 1, 0, 1, 1, 0, 1],
  [1, 1, 1, 1, 0, 0, 1],
  [0, 1, 1, 0, 0, 1, 1],
  [1, 0, 1, 1, 0, 1, 1],
  [1, 0, 1, 1, 1, 1, 1],
  [1, 1, 1, 0, 0, 0, 0],
  [1, 1, 1, 1, 1, 1, 1],
  [1, 1, 1, 1, 0, 1, 1],
];

function drawSevenSegDigit(ctx: CanvasRenderingContext2D, digit: number, x: number, y: number) {
  const segs = SEG_MAP[Math.max(0, Math.min(9, digit))];
  const t = 2;
  const w = 10;
  const h = 7.5;
  const rects = [
    [x + t, y, w - 2 * t, t],
    [x + w - t, y + t, t, h - t],
    [x + w - t, y + h + t, t, h - t],
    [x + t, y + 2 * h, w - 2 * t, t],
    [x, y + h + t, t, h - t],
    [x, y + t, t, h - t],
    [x + t, y + h, w - 2 * t, t],
  ];
  for (let i = 0; i < rects.length; i++) {
    const [rx, ry, rw, rh] = rects[i];
    fillRect(ctx, rx, ry, rw, rh, segs[i] ? C.waGreenBright : C.waGreenDim);
  }
}

function drawWinampTimer(ctx: CanvasRenderingContext2D, minutes: number, seconds: number, x: number, y: number, blinkColon: boolean) {
  drawSevenSegDigit(ctx, Math.floor(minutes / 10), x, y);
  drawSevenSegDigit(ctx, minutes % 10, x + 13, y);
  const col = blinkColon ? C.waGreenBright : C.waGreenDim;
  fillRect(ctx, x + 26, y + 4, 2, 2, col);
  fillRect(ctx, x + 26, y + 11, 2, 2, col);
  drawSevenSegDigit(ctx, Math.floor(seconds / 10), x + 31, y);
  drawSevenSegDigit(ctx, seconds % 10, x + 44, y);
}

function drawPixelNapsterCat(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  const px = (gx: number, gy: number, color: string) =>
    fillRect(ctx, x + gx * scale, y + gy * scale, scale, scale, color);
  const blue = '#1E6FFF';
  const cyan = '#55D8FF';
  const dark = '#141824';
  const white = '#FFFFFF';

  for (let gx = 3; gx <= 8; gx++) px(gx, 0, blue);
  px(2, 1, blue); px(9, 1, blue);
  px(1, 2, blue); px(10, 2, blue);
  for (let gy = 4; gy <= 8; gy++) {
    px(0, gy, blue); px(1, gy, cyan);
    px(10, gy, cyan); px(11, gy, blue);
  }
  px(3, 2, dark); px(4, 3, dark);
  px(8, 2, dark); px(7, 3, dark);
  for (let gy = 3; gy <= 9; gy++) {
    for (let gx = 2; gx <= 9; gx++) {
      if ((gy === 3 || gy === 9) && (gx === 2 || gx === 9)) continue;
      px(gx, gy, dark);
    }
  }
  px(4, 5, white); px(7, 5, white);
  px(4, 7, white); px(5, 8, white); px(6, 8, white); px(7, 7, white);
}

function drawPixelWinampBolt(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  const w = 12 * scale;
  fillRect(ctx, x, y, w, w, '#282C3C');
  strokeRect(ctx, x, y, w, w, '#707894', 1);
  const gold = '#FFD030';
  const orange = '#FF7A10';
  const coords: [number, number, string][] = [
    [6, 1, gold], [7, 1, gold],
    [5, 2, gold], [6, 2, gold],
    [4, 3, gold], [5, 3, gold],
    [3, 4, gold], [4, 4, gold], [5, 4, orange],
    [2, 5, gold], [3, 5, gold], [4, 5, gold], [5, 5, gold], [6, 5, gold], [7, 5, orange], [8, 5, orange],
    [5, 6, gold], [6, 6, gold], [7, 6, orange],
    [4, 7, gold], [5, 7, orange],
    [4, 8, orange], [5, 8, orange],
    [3, 9, orange], [4, 9, orange],
    [3, 10, orange],
  ];
  for (const [gx, gy, color] of coords) {
    fillRect(ctx, x + gx * scale, y + gy * scale, scale, scale, color);
  }
}

function drawDesktopIcons(ctx: CanvasRenderingContext2D) {
  const items: [string, number, string][] = [
    ['My Computer', 14, 'pc'],
    ['Recycle Bin', 80, 'bin'],
    ['Napster', 146, 'napster'],
    ['Winamp', 212, 'winamp'],
    ['C:\\MP3s', 278, 'folder'],
    ['Burn CD-R', 344, 'cdr'],
  ];
  for (const [label, y, kind] of items) {
    const cx = 40;
    const ix = cx - 14;
    if (kind === 'pc') {
      drawWin98Raised(ctx, ix + 1, y + 1, 26, 20, '#D8D4C8', false);
      fillRect(ctx, ix + 4, y + 4, 20, 13, '#005577');
      fillRect(ctx, ix + 6, y + 6, 8, 2, '#44CCFF');
      fillRect(ctx, ix + 9, y + 21, 10, 4, '#B8B4A8');
      drawWin98Raised(ctx, ix + 3, y + 25, 22, 4, '#D8D4C8', false);
    } else if (kind === 'bin') {
      fillRect(ctx, ix + 5, y + 5, 18, 22, '#D0D8E0');
      strokeRect(ctx, ix + 5, y + 5, 18, 22, '#404854');
      fillRect(ctx, ix + 3, y + 3, 22, 3, '#B0B8C0');
      for (let dx = 9; dx <= 19; dx += 3) fillRect(ctx, ix + dx, y + 8, 1, 16, '#607080');
      fillRect(ctx, ix + 11, y + 13, 6, 6, '#00A844');
      fillRect(ctx, ix + 13, y + 15, 2, 2, '#D0D8E0');
    } else if (kind === 'napster') {
      drawPixelNapsterCat(ctx, ix + 2, y + 3, 2);
    } else if (kind === 'winamp') {
      drawPixelWinampBolt(ctx, ix + 2, y + 3, 2);
    } else if (kind === 'folder') {
      fillRect(ctx, ix + 2, y + 5, 10, 4, '#E8C840');
      fillRect(ctx, ix + 2, y + 8, 24, 18, '#F8D848');
      strokeRect(ctx, ix + 2, y + 8, 24, 18, '#786018');
      fillRect(ctx, ix + 3, y + 9, 22, 2, '#FFF098');
      fillRect(ctx, ix + 12, y + 13, 2, 8, '#102050');
      fillRect(ctx, ix + 14, y + 13, 4, 2, '#102050');
      fillRect(ctx, ix + 10, y + 19, 4, 3, '#102050');
    } else if (kind === 'cdr') {
      ctx.save();
      ctx.beginPath();
      ctx.arc(ix + 14, y + 14, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#D8E4F0';
      ctx.fill();
      ctx.strokeStyle = '#405060';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ix + 10, y + 10, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = '#50E0D0';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ix + 18, y + 18, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#C070FF';
      ctx.fill();
      ctx.beginPath();
      ctx.arc(ix + 14, y + 14, 3.5, 0, Math.PI * 2);
      ctx.fillStyle = C.teal;
      ctx.fill();
      ctx.restore();
    }
    drawText(ctx, label, cx, y + 32, `10px ${FONT_UI}`, C.winLight, 'center', C.winDark);
  }
}

function drawTaskbar(ctx: CanvasRenderingContext2D, frame: number, t: number) {
  const y = 570;
  fillRect(ctx, 0, y, CANVAS_WIDTH, 30, C.winBg);
  fillRect(ctx, 0, y, CANVAS_WIDTH, 1, C.winLight);
  fillRect(ctx, 0, y + 1, CANVAS_WIDTH, 1, C.winHilite);

  drawWin98Raised(ctx, 4, y + 4, 58, 22);
  fillRect(ctx, 9, y + 9, 5, 5, '#E03020');
  fillRect(ctx, 15, y + 9, 5, 5, '#20A030');
  fillRect(ctx, 9, y + 15, 5, 5, '#2060E0');
  fillRect(ctx, 15, y + 15, 5, 5, '#F0C010');
  drawText(ctx, 'Start', 24, y + 9, `bold 11px ${FONT_UI}`, C.winDark);

  fillRect(ctx, 66, y + 5, 1, 20, C.winShadow);
  fillRect(ctx, 67, y + 5, 1, 20, C.winLight);

  drawWin98Raised(ctx, 72, y + 4, 126, 22);
  drawPixelWinampBolt(ctx, 77, y + 9, 1);
  drawText(ctx, 'Winamp 2.09', 94, y + 9, `10.5px ${FONT_UI}`, C.winDark);

  drawWin98Raised(ctx, 202, y + 4, 130, 22);
  drawPixelNapsterCat(ctx, 207, y + 9, 1);
  drawText(ctx, 'Napster v2.0', 224, y + 9, `10.5px ${FONT_UI}`, C.winDark);

  drawWin98Inset(ctx, 336, y + 4, 166, 22, '#DFDFDF');
  fillRect(ctx, 342, y + 10, 10, 10, C.waBg);
  fillRect(ctx, 344, y + 15, 2, 4, C.waGreen);
  fillRect(ctx, 347, y + 12, 2, 7, C.waYellow);
  fillRect(ctx, 350, y + 14, 2, 5, C.waGreen);
  drawText(ctx, "Napster Wrapped '98", 357, y + 9, `bold 10.5px ${FONT_UI}`, C.winDark);

  drawWin98Inset(ctx, 666, y + 4, 128, 22, C.winBg, false);
  const txOn = frame % 4 === 0 || frame % 7 === 1;
  const rxOn = frame % 3 !== 0;
  fillRect(ctx, 674, y + 8, 8, 7, C.winDark);
  fillRect(ctx, 675, y + 9, 6, 5, txOn ? C.waGreenBright : '#104020');
  fillRect(ctx, 679, y + 13, 8, 7, C.winDark);
  fillRect(ctx, 680, y + 14, 6, 5, rxOn ? C.waGreenBright : '#104020');

  fillRect(ctx, 695, y + 13, 3, 5, C.winDark);
  fillRect(ctx, 698, y + 11, 2, 9, C.winDark);
  fillRect(ctx, 700, y + 10, 2, 11, C.winShadow);
  fillRect(ctx, 704, y + 12, 1, 7, C.winNavy);

  const clockText = t % TOTAL_DURATION < 11 ? '11:58 PM' : '11:59 PM';
  drawText(ctx, clockText, 786, y + 9, `10.5px ${FONT_UI}`, C.winDark, 'right');
}

function drawWinampTitleBar(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, title: string) {
  fillRect(ctx, x + 1, y + 1, w - 2, 14, '#1B1F2E');
  ctx.font = `bold 8.5px ${FONT_MONO}`;
  const titleW = ctx.measureText(title).width + 12;
  const midX = x + w / 2;
  const leftEnd = midX - titleW / 2;
  const rightStart = midX + titleW / 2;
  for (let gy = y + 4; gy <= y + 12; gy += 2) {
    const col = (gy - y) % 4 === 0 ? C.waGold : C.waGoldDim;
    if (leftEnd > x + 16) fillRect(ctx, x + 14, gy, leftEnd - (x + 14), 1, col);
    if (x + w - 34 > rightStart) fillRect(ctx, rightStart, gy, x + w - 34 - rightStart, 1, col);
  }
  fillRect(ctx, x + 5, y + 5, 6, 6, C.waGoldDim);
  fillRect(ctx, x + 6, y + 6, 4, 4, C.waGold);
  drawText(ctx, title, midX, y + 3, `bold 8.5px ${FONT_MONO}`, C.waGold, 'center');
  const btns = ['_', '=', 'x'];
  btns.forEach((b, i) => {
    const bx = x + w - 30 + i * 9;
    fillRect(ctx, bx, y + 4, 8, 8, C.waBtnLo);
    fillRect(ctx, bx, y + 4, 7, 7, C.waBtn);
    drawText(ctx, b, bx + 4, y + 2, `bold 8.5px ${FONT_MONO}`, C.waDark, 'center');
  });
}

function drawWinampButton(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, label: string, active = false) {
  fillRect(ctx, x, y, w, h, C.waBtn);
  fillRect(ctx, x, y, w, 1, C.waBtnHi);
  fillRect(ctx, x, y, 1, h, C.waBtnHi);
  fillRect(ctx, x, y + h - 1, w, 1, C.waBtnLo);
  fillRect(ctx, x + w - 1, y, 1, h, C.waBtnLo);
  if (label) {
    drawText(ctx, label, x + w / 2, y + (h - 9) / 2, `bold 8.5px ${FONT_MONO}`, active ? '#004000' : C.waDark, 'center');
  }
}

function drawWinampSuite(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  frame: number,
  t: number,
  slideIdx: number,
  spectrum: SpectrumState
) {
  const wx = 84;
  const ww = 300;
  const playlist = data.playlist.length > 0 ? data.playlist : [];
  const activeTrackIdx = playlist.length > 0 ? SLIDE_TRACK_INDEX[slideIdx] % playlist.length : 0;
  const activeTrack = playlist[activeTrackIdx];

  // 1. WINAMP MAIN PLAYER
  const my = 8;
  const mh = 124;
  fillGradientV(ctx, wx, my, ww, mh, C.waBgTop, C.waBgBot);
  drawWinampBevel(ctx, wx, my, ww, mh, false);
  drawWinampTitleBar(ctx, wx, my, ww, 'WINAMP');

  const lx = wx + 9;
  const ly = my + 20;
  const lw = 104;
  const lh = 54;
  fillRect(ctx, lx, ly, lw, lh, C.waLcd);
  drawWinampBevel(ctx, lx, ly, lw, lh, true);

  ctx.save();
  ctx.fillStyle = C.waGreenBright;
  ctx.beginPath();
  ctx.moveTo(lx + 8, ly + 8);
  ctx.lineTo(lx + 15, ly + 12.5);
  ctx.lineTo(lx + 8, ly + 17);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const elapsedSec = 134 + Math.floor(t % TOTAL_DURATION);
  drawWinampTimer(ctx, Math.floor(elapsedSec / 60), elapsedSec % 60, lx + 38, ly + 5, Math.floor(frame / 6) % 2 === 0);

  // 19-Band Live Spectrum Analyzer
  const specX = lx + 5;
  const specBaseY = ly + lh - 4;
  const maxSpecH = 24;
  const beat = Math.pow(0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 2.15), 2);
  for (let b = 0; b < NUM_BANDS; b++) {
    const bf = b / (NUM_BANDS - 1);
    const bassEnv = Math.exp(-bf * 3.2) * (0.45 + 0.55 * beat);
    const midEnv = Math.exp(-Math.pow((bf - 0.45) * 4, 2)) * (0.35 + 0.45 * Math.abs(Math.sin(t * 5.7 + b * 0.9)));
    const hiEnv = bf * 0.65 * (0.3 + 0.7 * Math.abs(Math.sin(t * 9.3 + b * 1.7)));
    const jitter = 0.12 * Math.sin(t * 14 + b * b * 0.7);
    const v = Math.max(0.08, Math.min(1, bassEnv + midEnv + hiEnv + jitter));
    if (v >= spectrum.peaks[b]) spectrum.peaks[b] = v;
    else spectrum.peaks[b] = Math.max(v, spectrum.peaks[b] - 0.045);

    const bx = specX + b * 5;
    const barH = v * maxSpecH;
    const numBricks = Math.floor(barH / 2);
    for (let brick = 0; brick < numBricks; brick++) {
      const by = specBaseY - (brick + 1) * 2;
      const frac = brick / 12;
      const col = frac < 0.45 ? C.waGreen : frac < 0.68 ? '#98FF18' : frac < 0.85 ? C.waYellow : C.waRed;
      fillRect(ctx, bx, by, 4, 1.5, col);
    }
    const peakY = specBaseY - Math.max(2, spectrum.peaks[b] * maxSpecH);
    fillRect(ctx, bx, peakY, 4, 1.5, '#E8FFE8');
  }

  // Right Marquee LCD
  const mx = wx + 119;
  const myLcd = my + 20;
  const mw = 172;
  const mhLcd = 18;
  fillRect(ctx, mx, myLcd, mw, mhLcd, C.waLcd);
  drawWinampBevel(ctx, mx, myLcd, mw, mhLcd, true);
  if (activeTrack) {
    const single = `${activeTrack.num}. ${activeTrack.artist} - ${activeTrack.title} (${activeTrack.year}) ${activeTrack.marqueeTag}  ***  `;
    ctx.save();
    ctx.beginPath();
    ctx.rect(mx + 2, myLcd + 1, mw - 4, mhLcd - 2);
    ctx.clip();
    ctx.font = `9.5px ${FONT_MONO}`;
    const singleW = Math.max(1, ctx.measureText(single).width);
    const offset = (t * 36) % singleW;
    drawText(ctx, single + single, mx + 4 - offset, myLcd + 4, `9.5px ${FONT_MONO}`, C.waGreenBright);
    ctx.restore();
  }

  // Bitrate / Sample Rate / Stereo
  const infoY = my + 42;
  fillRect(ctx, mx, infoY, 26, 14, C.waLcd);
  drawWinampBevel(ctx, mx, infoY, 26, 14, true);
  drawText(ctx, '128', mx + 13, infoY + 3, `bold 8.5px ${FONT_MONO}`, C.waGreenBright, 'center');
  drawText(ctx, 'kbps', mx + 29, infoY + 3, `8.5px ${FONT_MONO}`, C.waBtn);

  fillRect(ctx, mx + 57, infoY, 20, 14, C.waLcd);
  drawWinampBevel(ctx, mx + 57, infoY, 20, 14, true);
  drawText(ctx, '44', mx + 67, infoY + 3, `bold 8.5px ${FONT_MONO}`, C.waGreenBright, 'center');
  drawText(ctx, 'kHz', mx + 80, infoY + 3, `8.5px ${FONT_MONO}`, C.waBtn);

  drawText(ctx, 'mono', mx + 106, infoY + 3, `8.5px ${FONT_MONO}`, '#4C546A');
  drawText(ctx, 'stereo', mx + 136, infoY + 3, `bold 8.5px ${FONT_MONO}`, C.waGreenBright);

  // Volume & Balance
  const volY = my + 62;
  fillGradientH(ctx, mx, volY + 2, 108, 7, C.waGreen, C.waRed);
  drawWinampBevel(ctx, mx, volY + 2, 108, 7, true);
  drawWinampButton(ctx, mx + 82, volY, 14, 11, '');

  fillRect(ctx, mx + 116, volY + 2, 54, 7, '#161924');
  drawWinampBevel(ctx, mx + 116, volY + 2, 54, 7, true);
  drawWinampButton(ctx, mx + 137, volY, 12, 11, '');

  // Seek Bar
  const seekY = my + 80;
  fillRect(ctx, wx + 9, seekY + 2, ww - 18, 7, '#12151E');
  drawWinampBevel(ctx, wx + 9, seekY + 2, ww - 18, 7, true);
  const seekProg = 0.18 + 0.64 * ((t % TOTAL_DURATION) / TOTAL_DURATION);
  const thumbX = wx + 11 + seekProg * (ww - 46);
  fillRect(ctx, thumbX, seekY, 24, 11, C.waGold);
  drawWinampBevel(ctx, thumbX, seekY, 24, 11, false);
  fillRect(ctx, thumbX + 11, seekY + 2, 2, 7, C.waDark);

  // Transport Bar
  const trY = my + 97;
  const tLabels = ['|<', '>', '||', '[]', '>|'];
  tLabels.forEach((lbl, i) => {
    drawWinampButton(ctx, wx + 9 + i * 26, trY, 24, 18, lbl, i === 1);
  });
  drawWinampButton(ctx, wx + 144, trY, 22, 18, '^');
  drawWinampButton(ctx, wx + 174, trY + 1, 50, 16, 'SHUFFLE', true);
  fillRect(ctx, wx + 177, trY + 4, 3, 10, C.waGreenBright);
  drawWinampButton(ctx, wx + 228, trY + 1, 46, 16, 'REPEAT', true);
  fillRect(ctx, wx + 231, trY + 4, 3, 10, C.waGreenBright);
  drawPixelWinampBolt(ctx, wx + 279, trY + 3, 1);

  // 2. WINAMP GRAPHIC EQUALIZER
  const ey = 132;
  const eh = 124;
  fillGradientV(ctx, wx, ey, ww, eh, '#2D3246', '#1C1F2D');
  drawWinampBevel(ctx, wx, ey, ww, eh, false);
  drawWinampTitleBar(ctx, wx, ey, ww, 'WINAMP EQUALIZER');

  drawWinampButton(ctx, wx + 10, ey + 19, 28, 14, 'ON', true);
  fillRect(ctx, wx + 12, ey + 22, 3, 8, C.waGreenBright);
  drawWinampButton(ctx, wx + 41, ey + 19, 36, 14, 'AUTO');

  const gx = wx + 84;
  const gy = ey + 18;
  const gw = 134;
  const gh = 18;
  fillRect(ctx, gx, gy, gw, gh, C.waLcd);
  drawWinampBevel(ctx, gx, gy, gw, gh, true);
  fillRect(ctx, gx + 2, gy + gh / 2, gw - 4, 1, '#223344');

  const eqCurve = [0.8, 0.72, 0.56, 0.36, 0.32, 0.4, 0.58, 0.76, 0.84, 0.82];
  ctx.save();
  ctx.strokeStyle = C.waGreenBright;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  eqCurve.forEach((val, i) => {
    const px = gx + 6 + i * ((gw - 12) / 9);
    const py = gy + gh - 3 - val * (gh - 6);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();

  drawWinampButton(ctx, wx + 224, ey + 19, 66, 14, truncateText(data.eqPresetName.toUpperCase(), 9));

  const sliderTop = ey + 42;
  const sliderH = 62;
  const bandLabels = ['60', '170', '310', '600', '1K', '3K', '6K', '12K', '14K', '16K'];

  const preX = wx + 18;
  fillGradientV(ctx, preX, sliderTop, 10, sliderH, C.waRed, C.waGreen);
  drawWinampBevel(ctx, preX, sliderTop, 10, sliderH, true);
  drawWinampButton(ctx, preX - 2, sliderTop + 18, 14, 10, '');
  drawText(ctx, 'PRE', preX + 5, sliderTop + sliderH + 4, `8px ${FONT_MONO}`, C.waBtn, 'center');

  for (let i = 0; i < 10; i++) {
    const sx = wx + 54 + i * 23.5;
    fillGradientV(ctx, sx, sliderTop, 9, sliderH, C.waRed, C.waGreen);
    drawWinampBevel(ctx, sx, sliderTop, 9, sliderH, true);
    const wobble = 0.03 * Math.sin(t * 7 + i * 1.1);
    const val = Math.max(0.1, Math.min(0.95, eqCurve[i] + wobble));
    const ty = sliderTop + (1 - val) * (sliderH - 10);
    drawWinampButton(ctx, sx - 2, ty, 13, 10, '');
    drawText(ctx, bandLabels[i], sx + 4.5, sliderTop + sliderH + 4, `8px ${FONT_MONO}`, C.waBtn, 'center');
  }

  // 3. WINAMP PLAYLIST EDITOR
  const py = 256;
  const ph = 306;
  fillGradientV(ctx, wx, py, ww, ph, '#2B3044', '#1B1E2B');
  drawWinampBevel(ctx, wx, py, ww, ph, false);
  drawWinampTitleBar(ctx, wx, py, ww, 'WINAMP PLAYLIST');

  const plX = wx + 9;
  const plY = py + 19;
  const plW = 270;
  const plH = 254;
  fillRect(ctx, plX, plY, plW, plH, C.waLcd);
  drawWinampBevel(ctx, plX, plY, plW, plH, true);

  playlist.slice(0, 12).forEach((tr, idx) => {
    const rowY = plY + 5 + idx * 20.5;
    const isPlaying = idx === activeTrackIdx;
    if (isPlaying) fillRect(ctx, plX + 2, rowY - 1, plW - 4, 18, C.waSel);
    const col = isPlaying ? C.winLight : C.waGreen;
    const yrShort = String(tr.year).slice(-2);
    const label = truncateText(`${tr.num}. ${tr.artist} - ${tr.title} (${yrShort})`, 39);
    drawText(ctx, label, plX + 6, rowY + 3, `9px ${FONT_MONO}`, col, 'left', undefined, plW - 42);
    drawText(ctx, tr.duration, plX + plW - 5, rowY + 3, `9px ${FONT_MONO}`, col, 'right');
  });

  const sbX = plX + plW + 3;
  fillRect(ctx, sbX, plY, 10, plH, '#141722');
  drawWinampBevel(ctx, sbX, plY, 10, plH, true);
  const sbThumbY = plY + 8 + activeTrackIdx * 14;
  drawWinampButton(ctx, sbX + 1, sbThumbY, 8, 36, '');

  const pfY = py + ph - 26;
  drawWinampButton(ctx, wx + 9, pfY, 36, 17, '+FILE');
  drawWinampButton(ctx, wx + 48, pfY, 36, 17, '-FILE');
  drawWinampButton(ctx, wx + 87, pfY, 28, 17, 'SEL');
  drawWinampButton(ctx, wx + 118, pfY, 32, 17, 'MISC');

  fillRect(ctx, wx + 156, pfY, 82, 17, C.waLcd);
  drawWinampBevel(ctx, wx + 156, pfY, 82, 17, true);
  drawText(ctx, data.totalPlaylistDuration, wx + 197, pfY + 4, `8.5px ${FONT_MONO}`, C.waGreenBright, 'center');
  drawWinampButton(ctx, wx + 243, pfY, 48, 17, "PRE-'99");
}

function drawWin98WindowFrame(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  title: string,
  iconKind: 'napster' | 'wrapped',
  titleH = 22
) {
  drawWin98Raised(ctx, x, y, w, h);
  fillGradientH(ctx, x + 3, y + 3, w - 6, titleH, C.winNavy, C.winBlue);

  if (iconKind === 'napster') {
    drawPixelNapsterCat(ctx, x + 7, y + 6, 1.15);
  } else {
    fillRect(ctx, x + 7, y + 7, 13, 13, C.waBg);
    fillRect(ctx, x + 9, y + 13, 2, 5, C.waGreenBright);
    fillRect(ctx, x + 12, y + 9, 2, 9, C.waYellow);
    fillRect(ctx, x + 15, y + 11, 2, 7, C.waRed);
  }

  drawText(ctx, title, x + 25, y + 7, `bold 11px ${FONT_UI}`, C.winLight, 'left', undefined, w - 95);

  const btnY = y + 5;
  const btnSize = titleH - 4;
  ['_', '[]', 'X'].forEach((sym, i) => {
    const bx = x + w - 5 - (3 - i) * (btnSize + 2);
    drawWin98Raised(ctx, bx, btnY, btnSize, btnSize, C.winBg, false);
    drawText(ctx, sym, bx + btnSize / 2, btnY + 3, `bold 9px ${FONT_UI}`, C.winDark, 'center');
  });
}

function drawWrappedWindow(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  frame: number,
  t: number,
  slideIdx: number,
  slideProgress: number
) {
  const x = 394;
  const y = 8;
  const w = 398;
  const h = 376;
  drawWin98WindowFrame(ctx, x, y, w, h, `Napster Wrapped '98 — ${data.userLabel}`, 'wrapped');

  // 6 Segmented Progress Bars
  const segAreaX = x + 8;
  const segAreaY = y + 29;
  const segAreaW = w - 16;
  const gap = 4;
  const segW = (segAreaW - gap * 5) / 6;
  for (let i = 0; i < 6; i++) {
    const sx = segAreaX + i * (segW + gap);
    drawWin98Inset(ctx, sx, segAreaY, segW, 7, C.waLcd, false);
    if (i < slideIdx) {
      fillRect(ctx, sx + 1, segAreaY + 1, segW - 2, 5, C.waGreenBright);
    } else if (i === slideIdx) {
      fillRect(ctx, sx + 1, segAreaY + 1, Math.max(2, slideProgress * (segW - 2)), 5, C.waGreenBright);
    }
  }

  const vx = x + 8;
  const vy = y + 40;
  const vw = w - 16;
  const vh = 308;
  drawWin98Inset(ctx, vx, vy, vw, vh, C.crtBg);

  ctx.save();
  ctx.beginPath();
  ctx.rect(vx + 2, vy + 2, vw - 4, vh - 4);
  ctx.clip();

  for (let sy = vy + 3; sy < vy + vh - 2; sy += 3) {
    fillRect(ctx, vx + 2, sy, vw - 4, 1, 'rgba(0,0,0,0.22)');
  }

  const ease = Math.min(1, slideProgress / 0.22);
  const smooth = 1 - Math.pow(1 - ease, 3);

  if (slideIdx === 0) drawSlide1Intro(ctx, data, vx, vy, vw, t, smooth, frame);
  else if (slideIdx === 1) drawSlide2TopArtists(ctx, data, vx, vy, vw, smooth);
  else if (slideIdx === 2) drawSlide3TopTracks(ctx, data, vx, vy, vw, smooth);
  else if (slideIdx === 3) drawSlide4RealityCheck(ctx, data, vx, vy, vw, slideProgress, frame);
  else if (slideIdx === 4) drawSlide5Persona(ctx, data, vx, vy, vw, t);
  else drawSlide6Summary(ctx, data, vx, vy, vw, frame);

  ctx.restore();

  const sbY = y + h - 22;
  drawWin98Inset(ctx, x + 8, sbY, 240, 17, C.winBg, false);
  drawText(ctx, `Slide ${slideIdx + 1} of 6  •  Pre-'99 Archive Verified`, x + 14, sbY + 3, `9.5px ${FONT_UI}`, C.winDark);
  drawWin98Inset(ctx, x + 252, sbY, 138, 17, C.winBg, false);
  drawText(ctx, 'Winamp Skin v2.09', x + 321, sbY + 3, `9.5px ${FONT_UI}`, C.winDark, 'center');
}

function drawSlide1Intro(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  vx: number,
  vy: number,
  vw: number,
  t: number,
  smooth: number,
  frame: number
) {
  const cx = vx + vw / 2;
  const badgeW = 236;
  fillRect(ctx, cx - badgeW / 2, vy + 18, badgeW, 20, '#0B2B14');
  strokeRect(ctx, cx - badgeW / 2, vy + 18, badgeW, 20, C.waGreen);
  drawText(ctx, "PRE-'99 ARCHIVE  •  100% <= 1998", cx, vy + 23, `bold 9.5px ${FONT_MONO}`, C.waGreenBright, 'center');

  drawText(ctx, 'NAPSTER', cx, vy + 52, `900 34px ${FONT_HERO}`, C.winLight, 'center', '#004400');
  drawText(ctx, "WRAPPED '98", cx, vy + 92, `900 30px ${FONT_HERO}`, C.waGreenBright, 'center', '#003300');
  drawText(ctx, data.tagline, cx, vy + 136, `bold 12.5px ${FONT_UI}`, C.amber, 'center', undefined, vw - 24);

  const bars = 28;
  const barAreaW = 330;
  const startX = cx - barAreaW / 2;
  for (let i = 0; i < bars; i++) {
    const bx = startX + i * (barAreaW / bars);
    const h = (6 + 18 * Math.abs(Math.sin(t * 5 + i * 0.45))) * smooth;
    const col = i % 3 === 0 ? C.waGreenBright : i % 3 === 1 ? C.amber : C.cyan;
    fillRect(ctx, bx, vy + 188 - h, 8, h, col);
  }

  const stats: [string, string, string][] = [
    [data.totalMp3s, 'MP3s Queued', C.waGreenBright],
    [data.dialupHours, 'On 56k Modem', C.amber],
    ['0', "Songs After '98", C.cyan],
  ];
  const cardW = 108;
  const cardH = 68;
  const gap = 10;
  const sx = cx - (cardW * 3 + gap * 2) / 2;
  stats.forEach(([val, lbl, col], i) => {
    const bx = sx + i * (cardW + gap);
    const by = vy + 206;
    fillRect(ctx, bx, by, cardW, cardH, C.crtCard);
    strokeRect(ctx, bx, by, cardW, cardH, C.crtBorder);
    drawText(ctx, val, bx + cardW / 2, by + 12, `bold 21px ${FONT_UI}`, col, 'center');
    drawText(ctx, lbl, bx + cardW / 2, by + 44, `10px ${FONT_UI}`, C.muted, 'center');
  });

  if (Math.floor(frame / 6) % 2 === 0) {
    drawText(ctx, '>>> LOADING C:\\MY_MUSIC\\1998.M3U <<<', cx, vy + 286, `bold 9.5px ${FONT_MONO}`, C.waGreen, 'center');
  }
}

function drawSlide2TopArtists(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  vx: number,
  vy: number,
  vw: number,
  smooth: number
) {
  const pad = 16;
  drawText(ctx, 'YOUR TOP ARTISTS', vx + pad, vy + 14, `bold 18px ${FONT_UI}`, C.waGreenBright);
  drawText(ctx, "PRE-'99 ONLY", vx + vw - pad, vy + 19, `bold 9.5px ${FONT_MONO}`, C.amber, 'right');
  fillRect(ctx, vx + pad, vy + 38, vw - pad * 2, 1, C.crtBorder);

  const colors = [C.waGreenBright, C.cyan, C.amber, '#B8FF38', C.pink];
  const maxPlays = Math.max(1, ...data.topArtists.map((a) => a.plays));

  data.topArtists.slice(0, 5).forEach((a, i) => {
    const ry = vy + 48 + i * 44;
    const col = colors[i % colors.length];
    drawText(ctx, `${i + 1}. ${a.name.toUpperCase()}`, vx + pad, ry, `bold 12px ${FONT_UI}`, C.winLight, 'left', undefined, 230);
    drawText(ctx, `${a.plays} plays`, vx + vw - pad, ry + 1, `bold 10px ${FONT_MONO}`, col, 'right');
    drawText(ctx, a.eraNote, vx + pad + 14, ry + 15, `9.5px ${FONT_UI}`, C.muted, 'left', undefined, vw - pad * 2 - 20);

    const barX = vx + pad;
    const barY = ry + 29;
    const barMaxW = vw - pad * 2;
    fillRect(ctx, barX, barY, barMaxW, 8, '#161E2E');
    const targetW = barMaxW * (a.plays / maxPlays) * smooth;
    for (let cur = 0; cur + 4 <= targetW; cur += 6) {
      fillRect(ctx, barX + cur, barY + 1, 4, 6, col);
    }
  });

  fillRect(ctx, vx + pad, vy + 274, vw - pad * 2, 24, '#1D1A0E');
  strokeRect(ctx, vx + pad, vy + 274, vw - pad * 2, 24, '#7A5E18');
  drawText(ctx, data.artistsFootnote, vx + vw / 2, vy + 281, `10px ${FONT_UI}`, C.amber, 'center', undefined, vw - pad * 2 - 12);
}

function drawSlide3TopTracks(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  vx: number,
  vy: number,
  vw: number,
  smooth: number
) {
  const pad = 16;
  drawText(ctx, 'MOST PLAYED .MP3s', vx + pad, vy + 14, `bold 18px ${FONT_UI}`, C.cyan);
  drawText(ctx, '128 KBPS', vx + vw - pad, vy + 19, `bold 9.5px ${FONT_MONO}`, C.waGreenBright, 'right');
  fillRect(ctx, vx + pad, vy + 38, vw - pad * 2, 1, C.crtBorder);

  data.topTracks.slice(0, 5).forEach((tr, i) => {
    const ry = vy + 46 + i * 44;
    const rx = vx + pad + (1 - smooth) * (16 + i * 8);
    const rw = vw - pad * 2;
    fillRect(ctx, rx, ry, rw, 38, i === 0 ? '#11271A' : C.crtCard);
    strokeRect(ctx, rx, ry, rw, 38, i === 0 ? C.waGreen : C.crtBorder);

    fillRect(ctx, rx + 7, ry + 8, 28, 22, i === 0 ? C.waGreenBright : '#222C42');
    drawText(ctx, `#${i + 1}`, rx + 21, ry + 13, `bold 11px ${FONT_UI}`, i === 0 ? C.waLcd : C.winLight, 'center');

    drawText(ctx, tr.title, rx + 43, ry + 6, `bold 12px ${FONT_UI}`, C.winLight, 'left', undefined, rw - 96);
    drawText(ctx, `${tr.artist} • ${tr.year} (${tr.albumNote})`, rx + 43, ry + 22, `9.5px ${FONT_UI}`, C.muted, 'left', undefined, rw - 96);
    drawText(ctx, `${tr.plays}x`, rx + rw - 10, ry + 13, `bold 11.5px ${FONT_MONO}`, i === 0 ? C.waGreenBright : C.amber, 'right');
  });

  drawText(ctx, "ID3v1 TAG: 100% Pre-'99  •  Zero Y2K bugs detected", vx + vw / 2, vy + 278, `bold 9.5px ${FONT_MONO}`, C.waGreen, 'center');
}

function drawSlide4RealityCheck(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  vx: number,
  vy: number,
  vw: number,
  slideProgress: number,
  frame: number
) {
  const pad = 16;
  const rc = data.realityCheck;
  drawText(ctx, 'YOUR 56K REALITY CHECK', vx + pad, vy + 14, `bold 18px ${FONT_UI}`, C.amber);
  fillRect(ctx, vx + pad, vy + 38, vw - pad * 2, 1, C.crtBorder);

  const cards: [string, string, string, string][] = [
    [rc.avgSpeedKbps, 'Avg Download Speed', rc.minsPerSong, C.waGreenBright],
    [`${rc.mislabeledCount} MP3s`, 'Wrongly Labeled', rc.mislabeledExample, C.pink],
    [`${rc.cdrsBurned} CD-Rs`, 'Burned at 2x Speed', rc.cdrNote, C.cyan],
    [`${rc.droppedCalls} Calls`, 'Dropped by Phone', rc.droppedNote, C.amber],
  ];

  const cw = (vw - pad * 2 - 10) / 2;
  const ch = 82;
  cards.forEach(([big, sub, note, col], i) => {
    const cx = vx + pad + (i % 2) * (cw + 10);
    const cy = vy + 48 + Math.floor(i / 2) * (ch + 10);
    fillRect(ctx, cx, cy, cw, ch, C.crtCard);
    strokeRect(ctx, cx, cy, cw, ch, C.crtBorder);
    drawText(ctx, big, cx + 12, cy + 10, `bold 21px ${FONT_UI}`, col, 'left', undefined, cw - 20);
    drawText(ctx, sub, cx + 12, cy + 40, `bold 11px ${FONT_UI}`, C.winLight, 'left', undefined, cw - 20);
    drawText(ctx, note, cx + 12, cy + 58, `9.5px ${FONT_UI}`, C.muted, 'left', undefined, cw - 20);
  });

  if (slideProgress >= 0.18) {
    const dx = vx + 18;
    const dy = vy + 234;
    const dw = vw - 36;
    const dh = 64;
    drawWin98Raised(ctx, dx, dy, dw, dh);
    const flash = frame % 6 < 3;
    fillGradientH(ctx, dx + 3, dy + 3, dw - 6, 17, flash ? '#A00000' : C.winNavy, flash ? '#E02828' : C.winBlue);
    drawText(ctx, 'Napster — Transfer Interrupted (98%)', dx + 8, dy + 6, `bold 10px ${FONT_UI}`, C.winLight);

    ctx.save();
    ctx.fillStyle = '#FFD000';
    ctx.beginPath();
    ctx.moveTo(dx + 22, dy + 28);
    ctx.lineTo(dx + 34, dy + 52);
    ctx.lineTo(dx + 10, dy + 52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = C.winDark;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
    drawText(ctx, '!', dx + 22, dy + 35, `bold 12px ${FONT_UI}`, C.winDark, 'center');

    drawText(ctx, rc.interruptedReason, dx + 44, dy + 28, `bold 11px ${FONT_UI}`, C.winDark, 'left', undefined, dw - 114);
    drawText(ctx, `Resume ${rc.interruptedFile}?`, dx + 44, dy + 44, `10px ${FONT_UI}`, '#333333', 'left', undefined, dw - 114);
    drawWin98Raised(ctx, dx + dw - 62, dy + 35, 52, 20, C.winBg, false);
    drawText(ctx, 'Retry', dx + dw - 36, dy + 40, `bold 10px ${FONT_UI}`, C.winDark, 'center');
  }
}

function drawSlide5Persona(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  vx: number,
  vy: number,
  vw: number,
  t: number
) {
  const cx = vx + vw / 2;
  const p = data.persona;
  drawText(ctx, 'YOUR 1998 P2P PERSONA', cx, vy + 16, `bold 10px ${FONT_MONO}`, C.cyan, 'center');

  const r = 34;
  const discY = vy + 76;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, discY, r + 6, 0, Math.PI * 2);
  ctx.fillStyle = '#162436';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, discY, r, 0, Math.PI * 2);
  ctx.fillStyle = '#D8E4F4';
  ctx.fill();

  const ang = t * 2.5;
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang) * 16, discY + Math.sin(ang) * 16, 10, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(56, 255, 80, 0.55)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx + Math.cos(ang + Math.PI) * 16, discY + Math.sin(ang + Math.PI) * 16, 9, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(46, 242, 255, 0.55)';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, discY, 10, 0, Math.PI * 2);
  ctx.fillStyle = C.crtBg;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, discY, r, 0, Math.PI * 2);
  ctx.strokeStyle = C.waGreenBright;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  drawText(ctx, p.line1.toUpperCase(), cx, vy + 124, `bold 21px ${FONT_UI}`, C.winLight, 'center', undefined, vw - 24);
  drawText(ctx, p.line2.toUpperCase(), cx, vy + 150, `900 24px ${FONT_HERO}`, C.waGreenBright, 'center', '#003800', vw - 24);

  const pillColors = [C.waGreenBright, C.amber, C.cyan];
  const pw = 110;
  const ph = 22;
  const gap = 8;
  const pxStart = cx - (pw * 3 + gap * 2) / 2;
  p.pills.forEach((pill, i) => {
    const bx = pxStart + i * (pw + gap);
    const by = vy + 190;
    fillRect(ctx, bx, by, pw, ph, C.crtCard);
    strokeRect(ctx, bx, by, pw, ph, pillColors[i]);
    drawText(ctx, pill.toUpperCase(), bx + pw / 2, by + 6, `bold 8.5px ${FONT_MONO}`, pillColors[i], 'center', undefined, pw - 8);
  });

  const capX = vx + 18;
  const capY = vy + 226;
  const capW = vw - 36;
  const capH = 66;
  fillRect(ctx, capX, capY, capW, capH, C.crtCard);
  strokeRect(ctx, capX, capY, capW, capH, C.crtBorder);
  drawText(ctx, p.captionLine1, cx, capY + 11, `bold 11px ${FONT_UI}`, C.winLight, 'center', undefined, capW - 16);
  drawText(ctx, p.captionLine2, cx, capY + 28, `bold 11px ${FONT_UI}`, C.winLight, 'center', undefined, capW - 16);
  drawText(ctx, p.captionHighlight, cx, capY + 46, `10px ${FONT_UI}`, C.amber, 'center', undefined, capW - 16);
}

function drawSlide6Summary(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  vx: number,
  vy: number,
  vw: number,
  frame: number
) {
  const pad = 14;
  const cx = vx + vw / 2;

  fillRect(ctx, vx + pad, vy + 10, vw - pad * 2, 40, '#0E2417');
  strokeRect(ctx, vx + pad, vy + 10, vw - pad * 2, 40, C.waGreenBright);
  drawText(ctx, "NAPSTER WRAPPED '98", cx, vy + 14, `bold 16px ${FONT_UI}`, C.waGreenBright, 'center');
  drawText(ctx, 'STRICTLY PRE-1999  •  WINAMP 2.09', cx, vy + 35, `bold 8.5px ${FONT_MONO}`, C.amber, 'center');

  const colW = (vw - pad * 2 - 10) / 2;
  const colY = vy + 58;
  const colH = 150;

  fillRect(ctx, vx + pad, colY, colW, colH, C.crtCard);
  strokeRect(ctx, vx + pad, colY, colW, colH, C.crtBorder);
  drawText(ctx, 'TOP ARTISTS', vx + pad + 10, colY + 10, `bold 10px ${FONT_MONO}`, C.cyan);
  fillRect(ctx, vx + pad + 10, colY + 25, colW - 20, 1, C.crtBorder);
  data.topArtists.slice(0, 5).forEach((a, i) => {
    const label = `${i + 1}. ${a.name.charAt(0) + a.name.slice(1).toLowerCase()}`;
    drawText(ctx, label, vx + pad + 10, colY + 34 + i * 22, `bold 11px ${FONT_UI}`, i === 0 ? C.waGreenBright : C.winLight, 'left', undefined, colW - 20);
  });

  const rx = vx + pad + colW + 10;
  fillRect(ctx, rx, colY, colW, colH, C.crtCard);
  strokeRect(ctx, rx, colY, colW, colH, C.crtBorder);
  drawText(ctx, 'TOP MP3s (<= 1998)', rx + 10, colY + 10, `bold 10px ${FONT_MONO}`, C.amber);
  fillRect(ctx, rx + 10, colY + 25, colW - 20, 1, C.crtBorder);
  data.topTracks.slice(0, 5).forEach((tr, i) => {
    const yr = String(tr.year).slice(-2);
    const label = `${i + 1}. ${truncateText(tr.title, 18)} ('${yr})`;
    drawText(ctx, label, rx + 10, colY + 34 + i * 22, `bold 10.5px ${FONT_UI}`, i === 0 ? C.waGreenBright : C.winLight, 'left', undefined, colW - 20);
  });

  const stY = vy + 216;
  fillRect(ctx, vx + pad, stY, vw - pad * 2, 34, '#121826');
  strokeRect(ctx, vx + pad, stY, vw - pad * 2, 34, C.crtBorder);
  drawText(
    ctx,
    `${data.totalMp3s} MP3s  •  ${data.dialupHours.toUpperCase()} ON 56K  •  ${data.realityCheck.cdrsBurned} CD-Rs BURNED`,
    cx,
    stY + 7,
    `bold 9px ${FONT_MONO}`,
    C.winLight,
    'center',
    undefined,
    vw - pad * 2 - 12
  );
  drawText(
    ctx,
    `Persona: ${data.persona.line1} ${data.persona.line2}  •  ${data.realityCheck.avgSpeedKbps}`,
    cx,
    stY + 20,
    `8.5px ${FONT_MONO}`,
    C.muted,
    'center',
    undefined,
    vw - pad * 2 - 12
  );

  const btnW = 248;
  const btnH = 30;
  const btnX = cx - btnW / 2;
  const btnY = vy + 262;
  const hi = Math.floor(frame / 6) % 2 === 0;
  drawWin98Raised(ctx, btnX, btnY, btnW, btnH, hi ? '#D8E8D8' : C.winBg);
  drawText(ctx, "[CD-R] Burn '98 Mix to 700MB Disc (2x)", cx, btnY + 9, `bold 11px ${FONT_UI}`, C.winDark, 'center');
}

function drawNapsterTransfersWindow(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  frame: number,
  t: number,
  slideIdx: number
) {
  const x = 394;
  const y = 392;
  const w = 398;
  const h = 170;
  drawWin98WindowFrame(ctx, x, y, w, h, 'Napster v2.0 — Transfers (56K Dial-Up)', 'napster', 20);

  const menuY = y + 25;
  drawText(ctx, 'File    Library    Search    Hot List    Transfer    Help', x + 10, menuY + 1, `10px ${FONT_UI}`, C.winDark);
  fillRect(ctx, x + 5, menuY + 15, w - 10, 1, C.winShadow);
  fillRect(ctx, x + 5, menuY + 16, w - 10, 1, C.winLight);

  const tblX = x + 7;
  const tblY = y + 44;
  const tblW = w - 14;
  drawWin98Raised(ctx, tblX, tblY, 214, 17, C.winBg, false);
  drawText(ctx, 'Filename', tblX + 5, tblY + 3, `9.5px ${FONT_UI}`, C.winDark);
  drawWin98Raised(ctx, tblX + 214, tblY, 44, 17, C.winBg, false);
  drawText(ctx, 'Link', tblX + 219, tblY + 3, `9.5px ${FONT_UI}`, C.winDark);
  drawWin98Raised(ctx, tblX + 258, tblY, tblW - 258, 17, C.winBg, false);
  drawText(ctx, 'Transfer Status', tblX + 263, tblY + 3, `9.5px ${FONT_UI}`, C.winDark);

  const listY = tblY + 17;
  const listH = 82;
  drawWin98Inset(ctx, tblX, listY, tblW, listH, C.winLight);

  const isInterrupted = slideIdx === 3;
  const wrappedT = t % TOTAL_DURATION;
  const emPct = slideIdx < 3 ? Math.min(98, 66 + Math.floor(wrappedT * 3.5)) : isInterrupted ? 98 : 99;
  const activePct = Math.min(94, 24 + Math.floor((wrappedT / TOTAL_DURATION) * 70));

  data.transfers.slice(0, 4).forEach((row, i) => {
    const ry = listY + 3 + i * 19;
    const isErr = row.kind === 'interrupt' && isInterrupted;
    if (isErr) {
      fillRect(ctx, tblX + 2, ry, tblW - 4, 18, frame % 6 < 3 ? '#FFE0E0' : '#FFF4F4');
    } else if (i % 2 === 1) {
      fillRect(ctx, tblX + 2, ry, tblW - 4, 18, '#F5F7FA');
    }

    drawText(ctx, truncateText(row.filename, 33), tblX + 5, ry + 3, `9.5px ${FONT_UI}`, isErr ? '#AA0000' : C.winDark, 'left', undefined, 206);
    drawText(ctx, row.link, tblX + 219, ry + 3, `9.5px ${FONT_UI}`, '#404040');

    const pBarX = tblX + 262;
    const pBarW = 52;
    let pct: number | null = null;
    let status = 'Queued (#4)';
    let color = '#666666';
    if (row.kind === 'done') {
      pct = 100;
      status = '100% Done';
      color = '#008800';
    } else if (row.kind === 'interrupt') {
      pct = emPct;
      status = isInterrupted ? '98% PHONE!' : `${emPct}%  3.8k/s`;
      color = isInterrupted ? '#CC0000' : C.winNavy;
    } else if (row.kind === 'active') {
      pct = activePct;
      status = `${activePct}%  18.4k/s`;
      color = C.winNavy;
    }

    if (pct !== null) {
      drawWin98Inset(ctx, pBarX, ry + 3, pBarW, 11, C.winLight, false);
      const fillW = (pct / 100) * (pBarW - 2);
      for (let bx = 0; bx + 4 <= fillW; bx += 5) {
        fillRect(ctx, pBarX + 1 + bx, ry + 4, 4, 9, color);
      }
      drawText(ctx, status, pBarX + pBarW + 4, ry + 3, `9px ${FONT_UI}`, color);
    } else {
      drawText(ctx, status, pBarX, ry + 3, `9px ${FONT_UI}`, color);
    }
  });

  const sbY = y + h - 22;
  const speed = isInterrupted ? '0.0 KB/s (No Carrier)' : `${(3.6 + 0.4 * Math.sin(t * 2.3)).toFixed(1)} KB/s`;
  drawWin98Inset(ctx, x + 7, sbY, 134, 17, C.winBg, false);
  drawText(ctx, 'Online: 4,218 users', x + 13, sbY + 3, `9.5px ${FONT_UI}`, C.winDark);
  drawWin98Inset(ctx, x + 144, sbY, 114, 17, C.winBg, false);
  drawText(ctx, 'Sharing: 312 MP3s', x + 150, sbY + 3, `9.5px ${FONT_UI}`, C.winDark);
  drawWin98Inset(ctx, x + 261, sbY, 130, 17, C.winBg, false);
  drawText(ctx, speed, x + 267, sbY + 3, `9.5px ${FONT_UI}`, isInterrupted ? '#AA0000' : C.winDark);
}

export function renderDesktopFrame(
  ctx: CanvasRenderingContext2D,
  data: WrappedData,
  frame: number,
  t: number,
  spectrum: SpectrumState
) {
  const { slideIdx, slideProgress } = slideForTime(t);
  fillRect(ctx, 0, 0, CANVAS_WIDTH, CANVAS_HEIGHT, C.teal);
  drawDesktopIcons(ctx);
  drawWinampSuite(ctx, data, frame, t, slideIdx, spectrum);
  drawWrappedWindow(ctx, data, frame, t, slideIdx, slideProgress);
  drawNapsterTransfersWindow(ctx, data, frame, t, slideIdx);
  drawTaskbar(ctx, frame, t);
}
