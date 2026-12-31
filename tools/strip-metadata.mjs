// Remove the hidden information from images: GPS, dates, camera, author, description, color profile, edit history, and
// content credentials. The picture itself is copied byte for byte, never compressed again.
//
//   node tools/strip-metadata.mjs            clean every image under src/static/
//   node tools/strip-metadata.mjs <file>…    clean these files
//
// og-images.mjs and import-media.mjs clean what they write, so run this only after adding an image by hand.
// JPEG, WebP, and PNG lose every metadata block, SVG its <metadata> and <title> (the page's alt text names a logo).
// It stops on a photo that relies on its rotation tag, or on a color profile other than sRGB: import that one with
// import-media.mjs, which turns the pixels themselves.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

function jpeg(b) {
  const out = [b.subarray(0, 2)];
  let i = 2;
  while (b[i + 1] !== 0xda) {  // the picture data starts here
    const end = i + 2 + b.readUInt16BE(i + 2);
    const m = b[i + 1];
    // APP0 (JFIF) and APP14 (Adobe) say how to read the colors; the other APP blocks and comments are metadata
    if (!((m >= 0xe1 && m <= 0xef && m !== 0xee) || m === 0xfe)) out.push(b.subarray(i, end));
    i = end;
  }
  return Buffer.concat([...out, b.subarray(i)]);
}

function webp(b) {
  const out = [];
  for (let i = 12; i + 8 <= b.length;) {
    const id = b.toString("latin1", i, i + 4);
    const size = b.readUInt32LE(i + 4);
    const chunk = Buffer.from(b.subarray(i, i + 8 + size + (size % 2)));
    if (id === "VP8X") chunk[8] &= ~0x2c;  // the flags for a profile, EXIF, and XMP
    if (!["ICCP", "EXIF", "XMP "].includes(id)) out.push(chunk);
    i += 8 + size + (size % 2);
  }
  const body = Buffer.concat(out);
  const head = Buffer.from(b.subarray(0, 12));
  head.writeUInt32LE(body.length + 4, 4);
  return Buffer.concat([head, body]);
}

function png(b) {
  const out = [b.subarray(0, 8)];
  for (let i = 8; i < b.length;) {
    const end = i + 12 + b.readUInt32BE(i);
    if (!["tEXt", "zTXt", "iTXt", "tIME", "eXIf", "iCCP", "caBX"].includes(b.toString("latin1", i + 4, i + 8))) out.push(b.subarray(i, end));
    i = end;
  }
  return Buffer.concat(out);
}

const svg = (b) => Buffer.from(b.toString("utf8")
  .replace(/\s*<(metadata|title)\b[^>]*?(\/>|>[\s\S]*?<\/\1>)/g, "")
  .replace(/ xmlns:(c2pa|rdf|dc|cc|inkscape|sodipodi)="[^"]*"/g, ""));

const kinds = { ".jpg": jpeg, ".jpeg": jpeg, ".webp": webp, ".png": png, ".svg": svg };

// Cleans one file in place and returns the bytes removed.
export async function stripMetadata(file) {
  const strip = kinds[path.extname(file).toLowerCase()];
  if (!strip) return 0;
  const before = fs.readFileSync(file);
  if (strip !== svg) {
    const { orientation = 1, icc } = await sharp(before).metadata();
    if (orientation > 1) throw new Error(`${file} relies on its rotation tag: import it with import-media.mjs`);
    if (icc && !/s\0?R\0?G\0?B/.test(icc.toString("latin1"))) throw new Error(`${file} has a color profile other than sRGB: import it with import-media.mjs`);
  }
  const after = strip(before);
  if (after.length !== before.length) fs.writeFileSync(file, after);
  return before.length - after.length;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = () => fs.readdirSync("src/static", { recursive: true }).map((f) => path.join("src/static", f)).filter((f) => kinds[path.extname(f).toLowerCase()]);
  const files = process.argv.length > 2 ? process.argv.slice(2) : all();
  let cleaned = 0;
  for (const file of files) if (await stripMetadata(file)) cleaned++;
  console.log(`Checked ${files.length} images, cleaned ${cleaned}.`);
}
