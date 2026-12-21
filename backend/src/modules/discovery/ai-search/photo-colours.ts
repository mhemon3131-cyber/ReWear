// Member 2 - Feature 7: built-in photo analysis (used when Gemini is off or fails).
// The browser shrinks the photo to a small grid of pixels (e.g. 24 x 24) and sends their
// RGB values. This finds the garment's main colours:
//   1. If the border of the photo is one even colour, treat that colour as background and drop it.
//   2. Weight pixels near the centre more, because the garment is usually in the middle.
//   3. Give each pixel the nearest broad colour name and keep the names that cover >= 12%.
import { Lab, PHOTO_COLOURS, deltaE, nearestColour, rgbToLab } from './style-vocabulary';

export interface PhotoColour {
  name: string;
  share: number; // 0..1 of the garment area
}

export interface PhotoColourResult {
  colours: PhotoColour[];
  backgroundRemoved: boolean;
}

const BORDER_EVEN = 15; // border pixels this close to the border average count as "even"
const BACKGROUND_DISTANCE = 18; // pixels this close to the background are dropped
const MIN_SHARE = 0.12;

export function analysePhotoColours(samples: number[], width: number): PhotoColourResult {
  const count = Math.floor(samples.length / 3);
  const height = Math.floor(count / width);
  if (width < 1 || height < 1) return { colours: [], backgroundRemoved: false };

  const pixels: Array<{ lab: Lab; x: number; y: number }> = [];
  for (let i = 0; i < width * height; i++) {
    const lab = rgbToLab([samples[i * 3], samples[i * 3 + 1], samples[i * 3 + 2]]);
    pixels.push({ lab, x: i % width, y: Math.floor(i / width) });
  }

  const border = pixels.filter((p) => p.x === 0 || p.y === 0 || p.x === width - 1 || p.y === height - 1);
  const mean: Lab = [0, 1, 2].map((k) => border.reduce((s, p) => s + p.lab[k], 0) / border.length) as Lab;
  const even = border.filter((p) => deltaE(p.lab, mean) < BORDER_EVEN).length / border.length;

  let garment = pixels;
  let backgroundRemoved = false;
  if (even >= 0.6) {
    const kept = pixels.filter((p) => deltaE(p.lab, mean) >= BACKGROUND_DISTANCE);
    // If almost nothing is left, the garment is the same colour as the background: keep all.
    if (kept.length >= pixels.length * 0.1) {
      garment = kept;
      backgroundRemoved = true;
    }
  }

  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const maxDistance = Math.hypot(cx, cy) || 1;
  const totals = new Map<string, number>();
  let sum = 0;
  for (const p of garment) {
    const weight = 1 - 0.5 * (Math.hypot(p.x - cx, p.y - cy) / maxDistance);
    const name = nearestColour(p.lab, PHOTO_COLOURS);
    totals.set(name, (totals.get(name) ?? 0) + weight);
    sum += weight;
  }

  const colours = [...totals.entries()]
    .map(([name, w]) => ({ name, share: Math.round((w / sum) * 100) / 100 }))
    .filter((c) => c.share >= MIN_SHARE)
    .sort((a, b) => b.share - a.share || a.name.localeCompare(b.name))
    .slice(0, 3);
  return { colours, backgroundRemoved };
}
