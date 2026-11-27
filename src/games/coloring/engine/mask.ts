// Маска раскраски: какие пиксели картинки можно закрашивать.
// Чёрные контуры (и прозрачные места) закрашивать нельзя — так цвет не залезает на линии.

const BLACK_THRESHOLD = 50;

/** RGBA-пиксели картинки → маска (1 — можно закрашивать) */
export function computeMask(pixels: Uint8ClampedArray): Uint8Array {
  const mask = new Uint8Array(pixels.length / 4);

  for (let i = 0; i < mask.length; i++) {
    const r = pixels[i * 4];
    const g = pixels[i * 4 + 1];
    const b = pixels[i * 4 + 2];
    const a = pixels[i * 4 + 3];
    const isBlack = r < BLACK_THRESHOLD && g < BLACK_THRESHOLD && b < BLACK_THRESHOLD;
    mask[i] = a > 0 && !isBlack ? 1 : 0;
  }

  return mask;
}

export type Region = { x: number; y: number; width: number; height: number };

/**
 * Переносит мазок из stroke в target только там, где маска разрешает.
 * stroke и target — пиксели одного и того же региона; mask — маска всей картинки шириной maskWidth.
 */
export function applyStroke(
  stroke: Uint8ClampedArray,
  target: Uint8ClampedArray,
  mask: Uint8Array,
  maskWidth: number,
  region: Region,
): void {
  for (let y = 0; y < region.height; y++) {
    for (let x = 0; x < region.width; x++) {
      const i = (y * region.width + x) * 4;
      if (stroke[i + 3] === 0) continue;
      if (!mask[(region.y + y) * maskWidth + region.x + x]) continue;

      target[i] = stroke[i];
      target[i + 1] = stroke[i + 1];
      target[i + 2] = stroke[i + 2];
      target[i + 3] = stroke[i + 3];
    }
  }
}

/** Прямоугольник вокруг точек мазка (с запасом на толщину кисти), обрезанный по картинке */
export function strokeRegion(
  bounds: { minX: number; minY: number; maxX: number; maxY: number },
  brushSize: number,
  width: number,
  height: number,
): Region | null {
  const pad = Math.ceil(brushSize / 2) + 1;
  const x = Math.max(0, Math.floor(bounds.minX - pad));
  const y = Math.max(0, Math.floor(bounds.minY - pad));
  const right = Math.min(width, Math.ceil(bounds.maxX + pad));
  const bottom = Math.min(height, Math.ceil(bounds.maxY + pad));

  if (right <= x || bottom <= y) return null;
  return { x, y, width: right - x, height: bottom - y };
}
