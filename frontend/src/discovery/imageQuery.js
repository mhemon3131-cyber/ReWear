// Member 2 - Feature 7: preparing a photo for AI search, in the browser.
// The photo is shrunk before anything is sent:
//   - a small JPEG (at most 640 px) for Gemini, only when AI is on;
//   - a 24 x 24 grid of RGB values, from which the server finds the garment's colours.
// The original file never leaves the browser.

export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // the file the shopper picks
export const MAX_SIDE = 640;
export const SAMPLE_SIDE = 24;
const MIN_SIDE = 32;

/** '' when the file can be used, otherwise why not. */
export function checkImageFile(file) {
  if (!file) return 'Choose a photo.';
  if (!IMAGE_TYPES.includes(file.type)) return 'Choose a JPEG, PNG or WebP photo.';
  if (file.size === 0) return 'That photo is empty.';
  if (file.size > MAX_UPLOAD_BYTES) return 'Choose a photo of 10 MB or less.';
  return '';
}

/** Width and height scaled down (never up) so the longer side is at most `max`. */
export function fitWithin(width, height, max) {
  const scale = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) };
}

/** RGB values from canvas RGBA data; see-through pixels count as white, like a page background. */
export function rgbFromRgba(rgba) {
  const out = [];
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3] / 255;
    for (let c = 0; c < 3; c++) out.push(Math.round(rgba[i + c] * a + 255 * (1 - a)));
  }
  return out;
}

async function decode(file) {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file);
    } catch {
      // fall through to <img>, which some browsers decode more formats with
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Turn the chosen file into what the search sends.
 * Throws an Error with a readable message if the photo cannot be used.
 */
export async function prepareImageQuery(file) {
  const problem = checkImageFile(file);
  if (problem) throw new Error(problem);

  let source;
  try {
    source = await decode(file);
  } catch {
    throw new Error('That photo could not be opened. Try another one.');
  }
  const width = source.width;
  const height = source.height;
  if (width < MIN_SIDE || height < MIN_SIDE) throw new Error('That photo is too small. Use one at least 32 pixels wide.');

  const size = fitWithin(width, height, MAX_SIDE);
  const photo = canvasOf(size.width, size.height);
  const ctx = photo.getContext('2d');
  ctx.fillStyle = '#ffffff'; // see-through PNGs get a white background, as on the page
  ctx.fillRect(0, 0, size.width, size.height);
  ctx.drawImage(source, 0, 0, size.width, size.height);
  const dataUrl = photo.toDataURL('image/jpeg', 0.85);

  const grid = canvasOf(SAMPLE_SIDE, SAMPLE_SIDE);
  const gctx = grid.getContext('2d', { willReadFrequently: true });
  gctx.drawImage(photo, 0, 0, SAMPLE_SIDE, SAMPLE_SIDE);
  const colorSample = rgbFromRgba(gctx.getImageData(0, 0, SAMPLE_SIDE, SAMPLE_SIDE).data);
  if (typeof source.close === 'function') source.close();

  return {
    name: file.name,
    previewUrl: dataUrl,
    imageType: 'image/jpeg',
    imageData: dataUrl.slice(dataUrl.indexOf(',') + 1),
    colorSample,
    sampleWidth: SAMPLE_SIDE,
  };
}
