import { applyStroke, computeMask, strokeRegion } from './mask';
import type { LegacyPixels } from './storage';

type Point = { x: number; y: number };

type Stroke = {
  size: number;
  last: Point;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
};

/**
 * Два холста поверх картинки в её натуральном размере:
 * - drawing — текущий мазок, рисуется как есть;
 * - colors — закрашенный слой: при окончании мазка в него переносятся только разрешённые маской пиксели.
 * Координаты — в пикселях картинки.
 */
export class ColoringCanvas {
  private mask: Uint8Array = new Uint8Array(0);
  private width = 0;
  private height = 0;
  private stroke: Stroke | null = null;

  constructor(
    private readonly colors: HTMLCanvasElement,
    private readonly drawing: HTMLCanvasElement,
  ) {}

  setImage(image: HTMLImageElement) {
    this.width = image.naturalWidth;
    this.height = image.naturalHeight;
    for (const canvas of [this.colors, this.drawing]) {
      canvas.width = this.width;
      canvas.height = this.height;
    }

    const temp = document.createElement('canvas');
    temp.width = this.width;
    temp.height = this.height;
    const ctx = temp.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(image, 0, 0);
    this.mask = computeMask(ctx.getImageData(0, 0, this.width, this.height).data);
  }

  beginStroke(point: Point, color: string, size: number) {
    const ctx = this.drawing.getContext('2d')!;
    ctx.strokeStyle = color;
    ctx.lineWidth = size;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    this.stroke = { size, last: point, bounds: { minX: point.x, minY: point.y, maxX: point.x, maxY: point.y } };
    this.segment(point, point);
  }

  extendStroke(point: Point) {
    if (!this.stroke) return;
    this.segment(this.stroke.last, point);
    this.stroke.last = point;

    const { bounds } = this.stroke;
    bounds.minX = Math.min(bounds.minX, point.x);
    bounds.minY = Math.min(bounds.minY, point.y);
    bounds.maxX = Math.max(bounds.maxX, point.x);
    bounds.maxY = Math.max(bounds.maxY, point.y);
  }

  /** Переносит мазок в закрашенный слой. Возвращает true, если что-то было нарисовано */
  endStroke(): boolean {
    const stroke = this.stroke;
    this.stroke = null;
    if (!stroke) return false;

    const drawingCtx = this.drawing.getContext('2d', { willReadFrequently: true })!;
    const region = strokeRegion(stroke.bounds, stroke.size, this.width, this.height);

    if (region) {
      const colorsCtx = this.colors.getContext('2d', { willReadFrequently: true })!;
      const strokeData = drawingCtx.getImageData(region.x, region.y, region.width, region.height);
      const targetData = colorsCtx.getImageData(region.x, region.y, region.width, region.height);
      applyStroke(strokeData.data, targetData.data, this.mask, this.width, region);
      colorsCtx.putImageData(targetData, region.x, region.y);
    }

    drawingCtx.clearRect(0, 0, this.width, this.height);
    return region !== null;
  }

  clear() {
    this.colors.getContext('2d')!.clearRect(0, 0, this.width, this.height);
  }

  toDataURL(): string {
    return this.colors.toDataURL('image/png');
  }

  restore(dataUrl: string): Promise<void> {
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => {
        this.colors.getContext('2d')!.drawImage(image, 0, 0);
        resolve();
      };
      image.onerror = () => resolve();
      image.src = dataUrl;
    });
  }

  /** Сохранение в старом формате: список "x,y" → цвет */
  restoreLegacy(pixels: LegacyPixels) {
    const ctx = this.colors.getContext('2d')!;
    for (const [pixel, color] of pixels) {
      const [x, y] = pixel.split(',').map(Number);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  private segment(from: Point, to: Point) {
    const ctx = this.drawing.getContext('2d')!;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x, to.y);
    ctx.stroke();
  }
}
