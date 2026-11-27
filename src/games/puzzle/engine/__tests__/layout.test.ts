import { computeGrid, difficultiesFor, fitRect } from '../layout';

describe('сетка пазла', () => {
  it('кусочков не меньше запрошенного', () => {
    for (const pieces of [3, 20, 50, 75, 100]) {
      for (const [width, height] of [[1200, 900], [900, 1200], [1000, 1000], [1920, 1080]]) {
        const grid = computeGrid(width, height, pieces);
        expect(grid.cols * grid.rows).toBeGreaterThanOrEqual(pieces);
      }
    }
  });

  it('клетки примерно квадратные и сетка по центру картинки', () => {
    const grid = computeGrid(1200, 900, 20);
    expect(grid.cellWidth / grid.cellHeight).toBeGreaterThan(0.8);
    expect(grid.cellWidth / grid.cellHeight).toBeLessThan(1.25);
    expect(grid.cropX * 2 + grid.cols * grid.cellWidth).toBeLessThanOrEqual(1200);
    expect(grid.cropY * 2 + grid.rows * grid.cellHeight).toBeLessThanOrEqual(900);
  });

  it('уровни, дающие одинаковое число кусочков, схлопываются', () => {
    const levels = difficultiesFor(1200, 900);
    const counts = levels.map(({ pieces }) => {
      const grid = computeGrid(1200, 900, pieces);
      return grid.cols * grid.rows;
    });
    expect(new Set(counts).size).toBe(counts.length);
    expect(levels[0].label).toBe('вельмі лёгка');
  });

  it('собранная картинка вписывается в область по центру', () => {
    expect(fitRect(200, 100, { x: 0, y: 0, width: 400, height: 400 })).toEqual({ x: 0, y: 100, width: 400, height: 200 });
  });
});
