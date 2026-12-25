import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

function roundedRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - (hw - r);
  const dy = Math.abs(py - cy) - (hh - r);
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function inMcrGlyph(u, v) {
  // Minimalist geometric "8" + bamboo-gold frame emblem (MCR 8-fan minimum / 81-fan seal)
  const dx = u - 0.5;
  const dy = v - 0.48;
  // Upper loop of '8'
  const dTopOuter = Math.hypot(dx / 0.088, (dy + 0.072) / 0.068) - 1;
  const dTopInner = Math.hypot(dx / 0.044, (dy + 0.072) / 0.032) - 1;
  // Lower loop of '8'
  const dBotOuter = Math.hypot(dx / 0.104, (dy - 0.062) / 0.078) - 1;
  const dBotInner = Math.hypot(dx / 0.052, (dy - 0.062) / 0.038) - 1;
  return (dTopOuter < 0 && dTopInner > 0) || (dBotOuter < 0 && dBotInner > 0);
}

function renderPNG(size) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const bg = [0x24, 0x47, 0x3b];      // MCR deep jade felt
  const bgDark = [0x17, 0x30, 0x28];
  const tileBack = [0x27, 0x5c, 0x47];
  const tileEdge = [0xd8, 0xd0, 0xbf];
  const tileFace = [0xfd, 0xfb, 0xf4];
  const tileLine = [0xc2, 0xb8, 0xa2];
  const gold = [0xb8, 0x84, 0x1c];
  const jade = [0x1e, 0x6b, 0x43];
  const crimson = [0xb4, 0x2c, 0x24];
  const ss = 2;

  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      let rA = 0, gA = 0, bA = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = (x + (sx + 0.5) / ss) / size;
          const v = (y + (sy + 0.5) / ss) / size;
          const t = Math.min(1, Math.hypot(u - 0.5, v - 0.5) / 0.72);
          let col = [
            bg[0] + (bgDark[0] - bg[0]) * t * 0.55,
            bg[1] + (bgDark[1] - bg[1]) * t * 0.55,
            bg[2] + (bgDark[2] - bg[2]) * t * 0.55
          ];
          if (roundedRect(u - 0.018, v - 0.036, 0.5, 0.53, 0.25, 0.34, 0.055) < 0) {
            col = [col[0] * 0.56, col[1] * 0.56, col[2] * 0.56];
          }
          if (roundedRect(u, v, 0.5, 0.53, 0.255, 0.33, 0.058) < 0) col = tileBack;
          if (roundedRect(u, v, 0.5, 0.505, 0.255, 0.33, 0.058) < 0) col = tileEdge;
          const dFace = roundedRect(u, v, 0.5, 0.48, 0.25, 0.325, 0.054);
          if (dFace < 0) {
            col = dFace > -0.012 ? tileLine : tileFace;
            // Subtle inner gold competition border
            const dFrame = roundedRect(u, v, 0.5, 0.48, 0.20, 0.27, 0.035);
            if (dFrame < 0 && dFrame > -0.014) col = gold;
            // Bold jade '8' emblem (8-fan min MCR mark)
            if (inMcrGlyph(u, v)) col = jade;
            // Crimson diamond accent dot at top-right
            if (Math.hypot(u - 0.64, v - 0.26) < 0.025) col = crimson;
          }
          rA += col[0]; gA += col[1]; bA += col[2];
        }
      }
      const off = y * (size * 3 + 1) + 1 + x * 3;
      raw[off] = Math.round(rA / (ss * ss));
      raw[off + 1] = Math.round(gA / (ss * ss));
      raw[off + 2] = Math.round(bA / (ss * ss));
    }
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(size), u32(size), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0))
  ]);
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  writeFileSync(`icons/app-${n}.png`, renderPNG(n));
}
console.log('Generated icons: 180, 192, 512');
