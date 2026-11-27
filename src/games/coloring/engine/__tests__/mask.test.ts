import { applyStroke, computeMask, strokeRegion } from '../mask';

const pixels = (...rgba: number[][]) => new Uint8ClampedArray(rgba.flat());

describe('маска раскраски', () => {
  it('чёрные контуры и прозрачные места закрашивать нельзя', () => {
    const mask = computeMask(
      pixels(
        [255, 255, 255, 255], // белый — можно
        [0, 0, 0, 255], // чёрный контур — нельзя
        [40, 40, 40, 255], // почти чёрный — нельзя
        [200, 30, 30, 255], // цветной — можно
        [255, 255, 255, 0], // прозрачный — нельзя
      ),
    );
    expect([...mask]).toEqual([1, 0, 0, 1, 0]);
  });

  it('мазок переносится только в разрешённые пиксели', () => {
    // Картинка 2×2, мазок по всей площади; правый верхний пиксель — контур
    const mask = new Uint8Array([1, 0, 1, 1]);
    const stroke = pixels([10, 20, 30, 255], [10, 20, 30, 255], [10, 20, 30, 0], [10, 20, 30, 128]);
    const target = new Uint8ClampedArray(16);

    applyStroke(stroke, target, mask, 2, { x: 0, y: 0, width: 2, height: 2 });

    expect([...target]).toEqual([10, 20, 30, 255, 0, 0, 0, 0, 0, 0, 0, 0, 10, 20, 30, 128]);
  });

  it('регион мазка учитывает смещение внутри картинки', () => {
    // Картинка 3×1, регион — последний пиксель, он запрещён
    const mask = new Uint8Array([1, 1, 0]);
    const target = new Uint8ClampedArray(4);
    applyStroke(pixels([1, 2, 3, 255]), target, mask, 3, { x: 2, y: 0, width: 1, height: 1 });
    expect([...target]).toEqual([0, 0, 0, 0]);
  });

  it('регион мазка — с запасом на кисть и в пределах картинки', () => {
    expect(strokeRegion({ minX: 10, minY: 10, maxX: 20, maxY: 30 }, 10, 100, 100)).toEqual({ x: 4, y: 4, width: 22, height: 32 });
    expect(strokeRegion({ minX: 0, minY: 0, maxX: 0, maxY: 0 }, 10, 5, 5)).toEqual({ x: 0, y: 0, width: 5, height: 5 });
  });
});
