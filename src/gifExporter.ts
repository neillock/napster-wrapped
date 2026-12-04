import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  TOTAL_DURATION,
  createSpectrumState,
  renderDesktopFrame,
} from './canvasRenderer';
import type { WrappedData } from './types';

// Pure-TypeScript GIF89a Encoder with a custom 256-color Win98 + Winamp palette
// Zero WASM / zero external dependencies — produces crisp ~1–2 MB GIFs ready for X.

function buildWin98WinampPalette(): Uint8Array {
  const colors: [number, number, number][] = [
    // Exact signature Win98 + Winamp + CRT colors first (40 exact entries)
    [0x00, 0x80, 0x80], [0xC0, 0xC0, 0xC0], [0xFF, 0xFF, 0xFF], [0xDF, 0xDF, 0xDF],
    [0x80, 0x80, 0x80], [0x00, 0x00, 0x00], [0x00, 0x00, 0x80], [0x10, 0x84, 0xD0],
    [0x23, 0x26, 0x35], [0x2F, 0x34, 0x48], [0x1E, 0x21, 0x30], [0x5B, 0x62, 0x7D],
    [0x10, 0x12, 0x1B], [0xD4, 0xBC, 0x74], [0x75, 0x66, 0x3C], [0x00, 0xEE, 0x00],
    [0x38, 0xFF, 0x50], [0x00, 0x1A, 0x00], [0xFF, 0xE0, 0x20], [0xFF, 0x88, 0x18],
    [0xFF, 0x28, 0x28], [0x00, 0x00, 0xA8], [0x9B, 0xA3, 0xB8], [0xD8, 0xDE, 0xEE],
    [0x47, 0x4E, 0x63], [0x0B, 0x0F, 0x18], [0x14, 0x1B, 0x29], [0x2A, 0x35, 0x4C],
    [0x2E, 0xF2, 0xFF], [0xFF, 0xBE, 0x2E], [0xFF, 0x52, 0x88], [0x94, 0xA3, 0xB8],
    [0x0E, 0x24, 0x17], [0x11, 0x27, 0x1A], [0x1D, 0x1A, 0x0E], [0x7A, 0x5E, 0x18],
    [0xAA, 0x00, 0x00], [0xCC, 0x00, 0x00], [0xFF, 0xE0, 0xE0], [0xF5, 0xF7, 0xFA],
  ];

  // Fill remaining 216 entries with standard 6x6x6 web-safe color cube for smooth gradients & anti-aliasing
  const steps = [0, 51, 102, 153, 204, 255];
  for (const r of steps) {
    for (const g of steps) {
      for (const b of steps) {
        if (colors.length < 256) colors.push([r, g, b]);
      }
    }
  }

  const out = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) {
    out[i * 3] = colors[i][0];
    out[i * 3 + 1] = colors[i][1];
    out[i * 3 + 2] = colors[i][2];
  }
  return out;
}

// Fast 15-bit RGB (5-5-5) -> palette index LUT (32,768 entries, built once in ~2ms)
let cachedPalette: Uint8Array | null = null;
let cachedLut: Uint8Array | null = null;

function getPaletteAndLut(): { palette: Uint8Array; lut: Uint8Array } {
  if (cachedPalette && cachedLut) return { palette: cachedPalette, lut: cachedLut };
  const palette = buildWin98WinampPalette();
  const lut = new Uint8Array(32768);
  for (let r5 = 0; r5 < 32; r5++) {
    const r = (r5 << 3) | (r5 >> 2);
    for (let g5 = 0; g5 < 32; g5++) {
      const g = (g5 << 3) | (g5 >> 2);
      for (let b5 = 0; b5 < 32; b5++) {
        const b = (b5 << 3) | (b5 >> 2);
        let bestIdx = 0;
        let bestDist = Infinity;
        for (let i = 0; i < 256; i++) {
          const dr = r - palette[i * 3];
          const dg = g - palette[i * 3 + 1];
          const db = b - palette[i * 3 + 2];
          const d = dr * dr + dg * dg + db * db;
          if (d < bestDist) {
            bestDist = d;
            bestIdx = i;
            if (d === 0) break;
          }
        }
        lut[(r5 << 10) | (g5 << 5) | b5] = bestIdx;
      }
    }
  }
  cachedPalette = palette;
  cachedLut = lut;
  return { palette, lut };
}

class ByteBuffer {
  private chunks: Uint8Array[] = [];
  private buf = new Uint8Array(65536);
  private pos = 0;

  writeByte(b: number) {
    if (this.pos >= this.buf.length) this.flush();
    this.buf[this.pos++] = b & 0xff;
  }

  writeU16(v: number) {
    this.writeByte(v & 0xff);
    this.writeByte((v >> 8) & 0xff);
  }

  writeBytes(arr: Uint8Array) {
    this.flush();
    this.chunks.push(arr);
  }

  writeAscii(str: string) {
    for (let i = 0; i < str.length; i++) this.writeByte(str.charCodeAt(i));
  }

  private flush() {
    if (this.pos > 0) {
      this.chunks.push(this.buf.slice(0, this.pos));
      this.pos = 0;
    }
  }

  toBlob(): Blob {
    this.flush();
    return new Blob(this.chunks as BlobPart[], { type: 'image/gif' });
  }
}

// LZW encoder for GIF89a (minCodeSize = 8)
function encodeLzw(indices: Uint8Array, out: ByteBuffer) {
  const minCodeSize = 8;
  const clearCode = 1 << minCodeSize;
  const eoiCode = clearCode + 1;
  out.writeByte(minCodeSize);

  const subBlock = new Uint8Array(255);
  let subLen = 0;
  let bitBuf = 0;
  let bitCount = 0;

  const emitBits = (code: number, size: number) => {
    bitBuf |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      subBlock[subLen++] = bitBuf & 0xff;
      bitBuf >>= 8;
      bitCount -= 8;
      if (subLen === 255) {
        out.writeByte(255);
        out.writeBytes(subBlock.slice(0, 255));
        subLen = 0;
      }
    }
  };

  // Flat hash table for fast prefix+byte -> code lookup
  const TABLE_SIZE = 5003;
  const keys = new Int32Array(TABLE_SIZE);
  const vals = new Int16Array(TABLE_SIZE);
  const resetTable = () => {
    keys.fill(-1);
  };

  let codeSize = minCodeSize + 1;
  let nextCode = eoiCode + 1;
  resetTable();
  emitBits(clearCode, codeSize);

  if (indices.length === 0) {
    emitBits(eoiCode, codeSize);
  } else {
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      let slot = ((key * 2654435761) >>> 0) % TABLE_SIZE;
      let found = -1;
      while (keys[slot] !== -1) {
        if (keys[slot] === key) {
          found = vals[slot];
          break;
        }
        slot = (slot + 1) % TABLE_SIZE;
      }
      if (found !== -1) {
        prefix = found;
      } else {
        emitBits(prefix, codeSize);
        if (nextCode < 4096) {
          keys[slot] = key;
          vals[slot] = nextCode++;
          if (nextCode > (1 << codeSize) && codeSize < 12) codeSize++;
        } else {
          emitBits(clearCode, codeSize);
          resetTable();
          codeSize = minCodeSize + 1;
          nextCode = eoiCode + 1;
        }
        prefix = k;
      }
    }
    emitBits(prefix, codeSize);
    emitBits(eoiCode, codeSize);
  }

  if (bitCount > 0) {
    subBlock[subLen++] = bitBuf & 0xff;
  }
  if (subLen > 0) {
    out.writeByte(subLen);
    out.writeBytes(subBlock.slice(0, subLen));
  }
  out.writeByte(0); // block terminator
}

export async function exportWrappedGif(
  data: WrappedData,
  onProgress: (pct: number) => void
): Promise<Blob> {
  const fps = 10; // Crisp retro pace & compact file size for X mobile + desktop
  const totalFrames = Math.round(TOTAL_DURATION * fps);
  const delayCs = Math.round(100 / fps); // centiseconds

  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_WIDTH;
  canvas.height = CANVAS_HEIGHT;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Unable to initialize 2D canvas for GIF export.');

  const { palette, lut } = getPaletteAndLut();
  const out = new ByteBuffer();

  // GIF89a Header
  out.writeAscii('GIF89a');
  out.writeU16(CANVAS_WIDTH);
  out.writeU16(CANVAS_HEIGHT);
  out.writeByte(0xf7); // Global color table flag + 8-bit color res + 256 colors
  out.writeByte(0); // bg color index
  out.writeByte(0); // pixel aspect ratio
  out.writeBytes(palette);

  // NETSCAPE2.0 Infinite Loop Application Extension
  out.writeByte(0x21);
  out.writeByte(0xff);
  out.writeByte(11);
  out.writeAscii('NETSCAPE2.0');
  out.writeByte(3);
  out.writeByte(1);
  out.writeU16(0); // infinite loop
  out.writeByte(0);

  const spectrum = createSpectrumState();
  const prevIndices = new Uint8Array(CANVAS_WIDTH * CANVAS_HEIGHT);
  const curIndices = new Uint8Array(CANVAS_WIDTH * CANVAS_HEIGHT);

  for (let f = 0; f < totalFrames; f++) {
    const t = f / fps;
    renderDesktopFrame(ctx, data, f, t, spectrum);
    const rgba = ctx.getImageData(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT).data;

    // Quantize frame & compute minimal dirty bounding box vs previous frame (huge file size savings!)
    let minX = CANVAS_WIDTH;
    let minY = CANVAS_HEIGHT;
    let maxX = -1;
    let maxY = -1;

    for (let y = 0; y < CANVAS_HEIGHT; y++) {
      const rowOff = y * CANVAS_WIDTH;
      for (let x = 0; x < CANVAS_WIDTH; x++) {
        const idx = rowOff + x;
        const p = idx * 4;
        const key = ((rgba[p] >> 3) << 10) | ((rgba[p + 1] >> 3) << 5) | (rgba[p + 2] >> 3);
        const palIdx = lut[key];
        curIndices[idx] = palIdx;
        if (f === 0 || palIdx !== prevIndices[idx]) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) {
      minX = 0; minY = 0; maxX = 0; maxY = 0;
    }

    const cropW = maxX - minX + 1;
    const cropH = maxY - minY + 1;
    const cropIndices = new Uint8Array(cropW * cropH);
    for (let y = 0; y < cropH; y++) {
      const srcRow = (minY + y) * CANVAS_WIDTH + minX;
      cropIndices.set(curIndices.subarray(srcRow, srcRow + cropW), y * cropW);
    }

    prevIndices.set(curIndices);

    // Graphic Control Extension
    out.writeByte(0x21);
    out.writeByte(0xf9);
    out.writeByte(4);
    out.writeByte(0x04); // disposal method 1 (do not dispose — dirty rect overlay)
    out.writeU16(delayCs);
    out.writeByte(0);
    out.writeByte(0);

    // Image Descriptor
    out.writeByte(0x2c);
    out.writeU16(minX);
    out.writeU16(minY);
    out.writeU16(cropW);
    out.writeU16(cropH);
    out.writeByte(0); // no local color table

    encodeLzw(cropIndices, out);

    if (f % 6 === 0 || f === totalFrames - 1) {
      onProgress(Math.round(((f + 1) / totalFrames) * 100));
      // Yield to browser UI thread so progress bar animates smoothly
      await new Promise((r) => setTimeout(r, 0));
    }
  }

  out.writeByte(0x3b); // GIF trailer
  return out.toBlob();
}
