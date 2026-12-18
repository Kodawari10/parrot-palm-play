/* Draws the PWA icons with no native image library. Nearest-neighbor shapes, real PNG. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

function encodePNG(w, h, rgba) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

function draw(size) {
  const img = Buffer.alloc(size * size * 4);
  const s = size / 64;

  function put(x, y, r, g, b, a) {
    x = Math.round(x); y = Math.round(y);
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const i = (y * size + x) * 4;
    const aa = a / 255;
    const ia = 1 - aa;
    img[i] = Math.round(r * aa + img[i] * ia);
    img[i + 1] = Math.round(g * aa + img[i + 1] * ia);
    img[i + 2] = Math.round(b * aa + img[i + 2] * ia);
    img[i + 3] = Math.round(a + img[i + 3] * ia);
  }

  function disc(cx, cy, rx, ry, col, rot) {
    const rad = Math.max(rx, ry) + 1;
    const cos = Math.cos(rot || 0), sin = Math.sin(rot || 0);
    for (let y = cy - rad; y <= cy + rad; y++) {
      for (let x = cx - rad; x <= cx + rad; x++) {
        const dx = x - cx, dy = y - cy;
        const lx = dx * cos + dy * sin;
        const ly = -dx * sin + dy * cos;
        if ((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1) put(x, y, col[0], col[1], col[2], col[3] == null ? 255 : col[3]);
      }
    }
  }

  for (let y = 0; y < size; y++) {
    const t = y / size;
    const r = 255 - t * 40;
    const g = 214 + t * 20;
    const b = 232 - t * 30;
    for (let x = 0; x < size; x++) put(x, y, r, g, b, 255);
  }
  // soft sun glow
  disc(46 * s, 16 * s, 10 * s, 10 * s, [255, 224, 138, 230]);
  disc(44 * s, 15 * s, 6 * s, 6 * s, [255, 244, 196, 255]);
  // sand
  disc(32 * s, 58 * s, 30 * s, 12 * s, [255, 216, 168, 255]);
  disc(32 * s, 62 * s, 34 * s, 10 * s, [255, 204, 150, 255]);
  // trunk
  disc(27 * s, 40 * s, 3.2 * s, 14 * s, [196, 132, 74, 255], -0.15);
  disc(28 * s, 36 * s, 2 * s, 8 * s, [216, 161, 94, 255], -0.15);
  // fronds
  disc(16 * s, 30 * s, 12 * s, 4.2 * s, [110, 207, 120, 255], -0.6);
  disc(36 * s, 26 * s, 13 * s, 4.4 * s, [126, 220, 134, 255], 0.45);
  disc(24 * s, 22 * s, 5 * s, 10 * s, [142, 228, 150, 255], -0.2);
  disc(30 * s, 21 * s, 4.5 * s, 9 * s, [99, 201, 116, 255], 0.35);
  // coconuts
  disc(20 * s, 33 * s, 3.3 * s, 3.3 * s, [201, 133, 74, 255]);
  disc(19 * s, 32 * s, 1.6 * s, 1.6 * s, [240, 192, 138, 255]);
  disc(31 * s, 32 * s, 3.1 * s, 3.1 * s, [201, 133, 74, 255]);
  // parrot
  disc(44 * s, 44 * s, 9 * s, 8 * s, [125, 206, 106, 255]);
  disc(44 * s, 46 * s, 5.2 * s, 4.4 * s, [243, 255, 210, 255]);
  disc(50 * s, 40 * s, 5.4 * s, 5.2 * s, [125, 206, 106, 255]);
  disc(38 * s, 42 * s, 4 * s, 3 * s, [78, 174, 98, 255], 0.4);
  disc(52.5 * s, 39 * s, 1.7 * s, 1.7 * s, [255, 255, 255, 255]);
  disc(53.1 * s, 39.2 * s, 0.8 * s, 0.8 * s, [58, 42, 68, 255]);
  disc(55.2 * s, 41.2 * s, 2.4 * s, 1.5 * s, [255, 154, 60, 255], 0.3);
  disc(47 * s, 42.5 * s, 1.5 * s, 1 * s, [255, 179, 199, 255]);
  // crest
  disc(47 * s, 33 * s, 4 * s, 1.5 * s, [255, 210, 63, 255], -0.8);
  return img;
}

const dir = path.join(root, 'icons');
fs.mkdirSync(dir, { recursive: true });
for (const size of [192, 512]) {
  const png = encodePNG(size, size, draw(size));
  const file = path.join(dir, `icon-${size}.png`);
  fs.writeFileSync(file, png);
  console.log('wrote', file, png.length);
}
