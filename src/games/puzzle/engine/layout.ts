// Разбиение картинки на сетку кусочков (алгоритм перенесён из старой версии пазла)

export type Grid = {
  cols: number;
  rows: number;
  /** Размер клетки в пикселях исходной картинки */
  cellWidth: number;
  cellHeight: number;
  /** Отступ обрезки, чтобы сетка была по центру картинки */
  cropX: number;
  cropY: number;
};

/** Сетка, в которой кусочков не меньше pieces и они примерно квадратные */
export function computeGrid(width: number, height: number, pieces: number): Grid {
  let size = Math.floor(Math.sqrt((width * height) / pieces));
  let cols = Math.floor(width / size);
  let rows = Math.floor(height / size);

  while (cols * rows < pieces) {
    size--;
    cols = Math.floor(width / size);
    rows = Math.floor(height / size);
  }

  const cellWidth = Math.floor(width / cols);
  const cellHeight = Math.floor(height / rows);

  return {
    cols,
    rows,
    cellWidth,
    cellHeight,
    cropX: Math.max(0, Math.floor((width - cols * cellWidth) / 2)),
    cropY: Math.max(0, Math.floor((height - rows * cellHeight) / 2)),
  };
}

export const DIFFICULTIES = [
  { pieces: 3, label: 'вельмі лёгка' },
  { pieces: 20, label: 'лёгка' },
  { pieces: 50, label: 'складана' },
  { pieces: 75, label: 'вельмі складана' },
  { pieces: 100, label: 'эксперт' },
] as const;

export type Difficulty = (typeof DIFFICULTIES)[number];

/** Уровни сложности для картинки: соседние уровни, дающие одинаковое число кусочков, схлопываются */
export function difficultiesFor(width: number, height: number): Difficulty[] {
  const result: Difficulty[] = [];
  let lastCount = 0;

  for (const difficulty of DIFFICULTIES) {
    const { cols, rows } = computeGrid(width, height, difficulty.pieces);
    if (cols * rows !== lastCount) {
      result.push(difficulty);
      lastCount = cols * rows;
    }
  }

  return result;
}

export type Rect = { x: number; y: number; width: number; height: number };

/** Вписывает собранную картинку в область (с сохранением пропорций, по центру) */
export function fitRect(contentWidth: number, contentHeight: number, area: Rect): Rect {
  const scale = Math.min(area.width / contentWidth, area.height / contentHeight);
  const width = contentWidth * scale;
  const height = contentHeight * scale;
  return { x: area.x + (area.width - width) / 2, y: area.y + (area.height - height) / 2, width, height };
}
