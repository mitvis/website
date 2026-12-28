// Prepares photos in static/imgs/ so new ones can just be dropped in without shipping at full
// resolution. Runs before `npm run dev` and `npm run build` (see package.json), and skips photos
// it has already handled, so it's cheap to run every time.
//
// static/imgs/social/: the group social photos in the front page's gallery.
// 1. Renames each photo to the date it was taken (e.g., 2025-05-16.jpg, then 2025-05-16-2.jpg
//    for a second photo that day), read from its EXIF data. The front page's gallery sorts by
//    filename, newest first. Photos already named YYYY-MM-DD… are left alone, so a photo
//    without a date in its EXIF can be named by hand.
// 2. Shrinks each photo in place to at most 1200px on its longest edge. This strips EXIF data,
//    which is why renaming happens first.
//
// static/imgs/people/: headshots, named by kerberos (e.g., arvindsatya.jpg).
// 1. Converts .jpeg, .png and .webp headshots to .jpg, since pages link to
//    /imgs/people/<kerberos>.jpg.
// 2. Shrinks each to at most 400px on its longest edge. The largest a headshot is shown is about
//    150 CSS px, in the front page's People grid on narrow screens, so 400px covers 2x screens.
//
// static/imgs/thumbs/: paper thumbnails, named by slug (e.g., vega-lite.png).
// 1. Converts .jpg, .jpeg and .webp thumbnails to .png, since pages link to
//    /imgs/thumbs/<slug>.png. They're also papers' link previews (og:image), where PNG is safer
//    than WebP.
// 2. Shrinks each to at most 640px wide, as a PNG of at most 256 colors. The research page shows
//    them at most 300 CSS px wide, so 640px covers 2x screens. Only thumbnails wider than that
//    are shrunk, so the same file isn't reduced to 256 colors again on every run.

import fs from 'fs/promises';
import path from 'path';
import sharp from 'sharp';
import exifReader from 'exif-reader';

const EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);

const listPhotos = async (dir) =>
  (await fs.readdir(dir)).filter((f) => EXTENSIONS.has(path.extname(f).toLowerCase()));

// Shrinks a photo to fit within maxWidth and maxHeight (either may be omitted) and bakes in its
// EXIF orientation, writing it to output (which may be the same file) as `format`, or as its own
// format when that's omitted. `palette` saves PNGs with at most 256 colors, which is lossy but
// invisible for screenshots and much smaller. Returns false, writing nothing, if the photo
// already fits, is upright and needs no conversion.
async function shrink(file, { maxWidth, maxHeight, output = file, format, palette = false, label }) {
  const input = await fs.readFile(file);
  const { width, height, orientation } = await sharp(input).metadata();

  const tooBig = width > (maxWidth ?? Infinity) || height > (maxHeight ?? Infinity);
  const needsRotation = orientation !== undefined && orientation !== 1;
  if (!tooBig && !needsRotation && output === file) return false;

  // rotate() bakes the EXIF orientation into the pixels so the photo can't
  // appear sideways once the metadata is stripped.
  let image = sharp(input)
    .rotate()
    .resize({ width: maxWidth, height: maxHeight, fit: 'inside', withoutEnlargement: true });

  format ??= path.extname(file).toLowerCase().slice(1);
  // sharp only uses `effort` for palette PNGs, and setting it turns palette on.
  if (format === 'png') image = image.png(palette ? { palette, effort: 10 } : { compressionLevel: 9 });
  else if (format === 'webp') image = image.webp({ quality: 80 });
  else image = image.jpeg({ quality: 80, mozjpeg: true });

  const result = await image.toBuffer();
  await fs.writeFile(output, result);
  const names = output === file ? path.basename(file) : `${path.basename(file)} → ${path.basename(output)}`;
  console.log(`${label}: ${names} ${width}×${height}, ${Math.round(input.length / 1024)} KB → ${Math.round(result.length / 1024)} KB`);
  return true;
}

// Social photos

const SOCIAL = 'static/imgs/social';
const DATED = /^\d{4}-\d{2}-\d{2}/;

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
const taken = new Set((await listPhotos(SOCIAL)).map((f) => f.toLowerCase()));
for (const file of await listPhotos(SOCIAL)) {
  if (DATED.test(file)) continue;

  const filepath = path.join(SOCIAL, file);
  const date = dateTaken((await sharp(filepath).metadata()).exif);
  if (!date) {
    console.warn(`social photos: ${file} has no date in its EXIF data; rename it YYYY-MM-DD${path.extname(file)} by hand to place it in the gallery`);
    continue;
  }

  let ext = path.extname(file).toLowerCase();
  if (ext === '.jpeg') ext = '.jpg';
  let name = `${date}${ext}`;
  for (let n = 2; taken.has(name); n++) name = `${date}-${n}${ext}`;
  taken.add(name);

  await fs.rename(filepath, path.join(SOCIAL, name));
  console.log(`social photos: ${file} → ${name}`);
}

// 2. Resize
for (const file of await listPhotos(SOCIAL)) {
  await shrink(path.join(SOCIAL, file), { maxWidth: 1200, maxHeight: 1200, label: 'social photos' });
}

// Headshots and thumbnails

// Shrinks each photo in dir, first converting any that aren't `ext` (the extension pages link
// to), which shrinks them too.
async function prepare(dir, ext, format, options) {
  for (const file of await listPhotos(dir)) {
    const filepath = path.join(dir, file);
    const { name, ext: fileExt } = path.parse(file);

    if (fileExt === ext) {
      await shrink(filepath, options);
      continue;
    }

    const output = path.join(dir, `${name}${ext}`);
    if (await fs.access(output).then(() => true, () => false)) {
      console.warn(`${options.label}: both ${file} and ${name}${ext} exist; the site only shows ${name}${ext}, so delete whichever is out of date`);
      continue;
    }
    await shrink(filepath, { ...options, output, format });
    await fs.unlink(filepath);
  }
}

await prepare('static/imgs/people', '.jpg', 'jpeg', { maxWidth: 400, maxHeight: 400, label: 'headshots' });
await prepare('static/imgs/thumbs', '.png', 'png', { maxWidth: 640, palette: true, label: 'thumbnails' });
