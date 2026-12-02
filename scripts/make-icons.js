// Generates the three toolbar icons as PNGs with no dependencies (a lime rounded square with a dark bracket mark).
import { writeFileSync, mkdirSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};

function png(size) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const r = size * 0.22;
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      // rounded square
      const dx = Math.max(r - x, 0, x - (size - 1 - r)), dy = Math.max(r - y, 0, y - (size - 1 - r));
      const inside = dx * dx + dy * dy <= r * r;
      // "{ }" style brackets: two vertical strokes with small serifs
      const t = size * 0.09, m = size * 0.3;
      const bracket = (x > m && x < m + t && y > size * 0.25 && y < size * 0.75) || (x > size - m - t && x < size - m && y > size * 0.25 && y < size * 0.75)
        || (x >= m && x < m + size * 0.14 && ((y > size * 0.25 && y < size * 0.25 + t) || (y > size * 0.75 - t && y < size * 0.75)))
        || (x <= size - m && x > size - m - size * 0.14 && ((y > size * 0.25 && y < size * 0.25 + t) || (y > size * 0.75 - t && y < size * 0.75)));
      const o = y * (size * 4 + 1) + 1 + x * 4;
      const col = !inside ? [0, 0, 0, 0] : bracket ? [16, 19, 0, 255] : [198, 255, 61, 255];
      raw.set(col, o);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "..", "icons");
mkdirSync(out, { recursive: true });
for (const s of [16, 48, 128]) writeFileSync(join(out, `${s}.png`), png(s));
console.log("icons written");
