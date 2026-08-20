import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

function createPNG(size: number): Buffer {
  const width = size;
  const height = size;
  const rawData = Buffer.alloc(height * (1 + width * 4));

  const cx = width / 2;
  const cy = height / 2;
  const radius = width * 0.42;
  const dotRadius = width * 0.12;

  let offset = 0;
  for (let y = 0; y < height; y++) {
    rawData[offset++] = 0; // Filter type 0 (None)
    for (let x = 0; x < width; x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Background rounded square
      const cornerR = size * 0.22;
      const qx = Math.max(Math.abs(x - cx + 0.5) - (width / 2 - cornerR), 0);
      const qy = Math.max(Math.abs(y - cy + 0.5) - (height / 2 - cornerR), 0);
      const distCorner = Math.sqrt(qx * qx + qy * qy);

      let r = 0, g = 0, b = 0, a = 0;

      if (distCorner <= cornerR) {
        // Green-Blue Gradient base: Teal (#0D9488) to Cyan (#06B6D4)
        const t = (x + y) / (width + height);
        r = Math.round(13 + (6 - 13) * t);
        g = Math.round(148 + (182 - 148) * t);
        b = Math.round(136 + (212 - 136) * t);
        a = 255;

        // Target Ring (white/cyan circle outline)
        const ringDist = Math.abs(dist - radius * 0.65);
        if (ringDist <= size * 0.08) {
          const ringAlpha = Math.max(0, 1 - ringDist / (size * 0.08));
          r = Math.round(r * (1 - ringAlpha) + 240 * ringAlpha);
          g = Math.round(g * (1 - ringAlpha) + 253 * ringAlpha);
          b = Math.round(b * (1 - ringAlpha) + 250 * ringAlpha);
        }

        // Center recording dot (vibrant emerald/green #10B981)
        if (dist <= dotRadius) {
          const dotAlpha = Math.max(0, 1 - Math.max(0, dist - (dotRadius - 1)));
          r = Math.round(r * (1 - dotAlpha) + 16 * dotAlpha);
          g = Math.round(g * (1 - dotAlpha) + 185 * dotAlpha);
          b = Math.round(b * (1 - dotAlpha) + 129 * dotAlpha);
        }
      }

      rawData[offset++] = r;
      rawData[offset++] = g;
      rawData[offset++] = b;
      rawData[offset++] = a;
    }
  }

  // PNG Signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const ihdrChunk = createChunk('IHDR', ihdr);

  // IDAT chunk
  const compressed = deflateSync(rawData);
  const idatChunk = createChunk('IDAT', compressed);

  // IEND chunk
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function createChunk(type: string, data: Buffer): Buffer {
  const len = data.length;
  const chunk = Buffer.alloc(8 + len + 4);
  chunk.writeUInt32BE(len, 0);
  chunk.write(type, 4, 4, 'ascii');
  data.copy(chunk, 8);

  const crc = calculateCRC(chunk.subarray(4, 8 + len));
  chunk.writeInt32BE(crc, 8 + len);
  return chunk;
}

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c;
}

function calculateCRC(buf: Buffer): number {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ crcTable[(c ^ buf[i]) & 0xff];
  }
  return c ^ -1;
}

const iconsDir = join(process.cwd(), 'public/icons');
mkdirSync(iconsDir, { recursive: true });

for (const size of [16, 48, 128]) {
  const buf = createPNG(size);
  const dest = join(iconsDir, `icon-${size}.png`);
  writeFileSync(dest, buf);
  console.log(`Generated ${dest} (${size}x${size})`);
}
