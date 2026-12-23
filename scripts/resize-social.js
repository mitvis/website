// Prepares the group social photos in static/imgs/social/ so new ones can just be dropped in.
// Runs before `npm run dev` and `npm run build` (see package.json), and skips photos it has
// already handled, so it's cheap to run every time.
//
// 1. Renames each photo to the date it was taken (e.g., 2025-05-16.jpg, then 2025-05-16-2.jpg
//    for a second photo that day), read from its EXIF data. The front page's gallery sorts by
//    filename, newest first. Photos already named YYYY-MM-DD… are left alone, so a photo
//    without a date in its EXIF can be named by hand.
// 2. Shrinks each photo in place so photos straight off a phone don't ship at full resolution.
//    This strips EXIF data, which is why renaming happens first.

import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import exifReader from 'exif-reader';

const DIR = 'static/imgs/social';
const MAX_EDGE = 1200;
const EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const DATED = /^\d{4}-\d{2}-\d{2}/;

const listPhotos = async () =>
  (await fs.readdir(DIR)).filter((f) => EXTENSIONS.has(path.extname(f).toLowerCase()));

// EXIF dates have no time zone; exif-reader returns them as if they were UTC, so read them back
// the same way to get the date on the camera's clock.
function dateTaken(exif) {
  if (!exif) return null;
  try {
    const { Photo, Image } = exifReader(exif);
    const date = Photo?.DateTimeOriginal ?? Photo?.DateTimeDigitized ?? Image?.DateTime;
    return date instanceof Date && !isNaN(date) ? date.toISOString().slice(0, 10) : null;
  } catch {
    return null;
  }
}

// 1. Rename
const taken = new Set((await listPhotos()).map((f) => f.toLowerCase()));
for (const file of await listPhotos()) {
  if (DATED.test(file)) continue;

  const filepath = path.join(DIR, file);
  const date = dateTaken((await sharp(filepath).metadata()).exif);
  if (!date) {
    console.warn(`resize-social: ${file} has no date in its EXIF data; rename it YYYY-MM-DD${path.extname(file)} by hand to place it in the gallery`);
    continue;
  }

  let ext = path.extname(file).toLowerCase();
  if (ext === '.jpeg') ext = '.jpg';
  let name = `${date}${ext}`;
  for (let n = 2; taken.has(name); n++) name = `${date}-${n}${ext}`;
  taken.add(name);

  await fs.rename(filepath, path.join(DIR, name));
  console.log(`resize-social: ${file} → ${name}`);
}

// 2. Resize
for (const file of await listPhotos()) {
  const filepath = path.join(DIR, file);
  const input = await fs.readFile(filepath);
  const { width, height, orientation } = await sharp(input).metadata();

  const tooBig = Math.max(width, height) > MAX_EDGE;
  const needsRotation = orientation !== undefined && orientation !== 1;
  if (!tooBig && !needsRotation) continue;

  // rotate() bakes the EXIF orientation into the pixels so the photo can't
  // appear sideways once the metadata is stripped.
  let image = sharp(input)
    .rotate()
    .resize({ width: MAX_EDGE, height: MAX_EDGE, fit: 'inside', withoutEnlargement: true });

  const ext = path.extname(file).toLowerCase();
  if (ext === '.png') image = image.png({ compressionLevel: 9 });
  else if (ext === '.webp') image = image.webp({ quality: 80 });
  else image = image.jpeg({ quality: 80, mozjpeg: true });

  const output = await image.toBuffer();
  await fs.writeFile(filepath, output);
  console.log(`resize-social: ${file} ${width}×${height} → ${Math.round(input.length / 1024)} KB → ${Math.round(output.length / 1024)} KB`);
}
