import type { Rect } from './layout';

// Состояние доски: где лежат кусочки, как они повёрнуты и какие уже склеены в группы.
// Без DOM — всё в «мировых» координатах доски, поэтому покрыто тестами.

export type Rotation = 0 | 90 | 180 | 270;

export type Piece = {
  id: number;
  col: number;
  row: number;
  /** Левый верхний угол клетки (без учёта поворота; поворот — вокруг центра клетки) */
  x: number;
  y: number;
  rotation: Rotation;
  /** Склеенные кусочки имеют общий group */
  group: number;
};

export class Board {
  readonly pieces: Piece[] = [];
  /** Порядок отрисовки: id снизу вверх */
  order: number[] = [];
  private readonly byCell = new Map<string, Piece>();

  constructor(
    readonly cols: number,
    readonly rows: number,
    readonly pieceWidth: number,
    readonly pieceHeight: number,
    /** Куда можно двигать кусочки */
    readonly bounds: Rect,
    /** Где лежит собранная картинка */
    readonly solved: { x: number; y: number },
  ) {
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const id = this.pieces.length;
        const piece: Piece = { id, col, row, x: 0, y: 0, rotation: 0, group: id };
        this.pieces.push(piece);
        this.byCell.set(`${col},${row}`, piece);
      }
    }
    this.reset();
  }

  /** Все кусочки на своих местах, но не склеены */
  reset() {
    for (const piece of this.pieces) {
      piece.x = this.solved.x + piece.col * this.pieceWidth;
      piece.y = this.solved.y + piece.row * this.pieceHeight;
      piece.rotation = 0;
      piece.group = piece.id;
    }
    this.order = this.pieces.map((piece) => piece.id);
  }

  /** Раскладывает кусочки в случайных местах доски, при rotate — ещё и поворачивает */
  shuffle(rotate: boolean, random: () => number = Math.random) {
    const { bounds, pieceWidth: w, pieceHeight: h } = this;
    const half = Math.max(w, h) / 2;

    for (const piece of this.pieces) {
      const cx = bounds.x + half + random() * Math.max(0, bounds.width - 2 * half);
      const cy = bounds.y + half + random() * Math.max(0, bounds.height - 2 * half);
      piece.x = cx - w / 2;
      piece.y = cy - h / 2;
      piece.rotation = rotate ? ((Math.floor(random() * 4) * 90) as Rotation) : 0;
      piece.group = piece.id;
    }
  }

  members(group: number): Piece[] {
    return this.pieces.filter((piece) => piece.group === group);
  }

  isComplete(): boolean {
    return this.pieces.every((piece) => piece.group === this.pieces[0].group);
  }

  /** Габариты группы с учётом поворота одиночных кусочков */
  groupBounds(group: number): Rect {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const piece of this.members(group)) {
      const sideways = piece.rotation === 90 || piece.rotation === 270;
      const w = sideways ? this.pieceHeight : this.pieceWidth;
      const h = sideways ? this.pieceWidth : this.pieceHeight;
      const cx = piece.x + this.pieceWidth / 2;
      const cy = piece.y + this.pieceHeight / 2;
      minX = Math.min(minX, cx - w / 2);
      minY = Math.min(minY, cy - h / 2);
      maxX = Math.max(maxX, cx + w / 2);
      maxY = Math.max(maxY, cy + h / 2);
    }

    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
  }

  /** Сдвигает группу, не выпуская её за пределы доски. Возвращает фактический сдвиг */
  moveGroup(group: number, dx: number, dy: number): { dx: number; dy: number } {
    const box = this.groupBounds(group);
    const { bounds } = this;
    const clampedX = Math.min(Math.max(dx, bounds.x - box.x), bounds.x + bounds.width - box.x - box.width);
    const clampedY = Math.min(Math.max(dy, bounds.y - box.y), bounds.y + bounds.height - box.y - box.height);
    // Группа больше доски (после уменьшения окна) — не двигаем по этой оси дальше края
    const moveX = bounds.width >= box.width ? clampedX : dx;
    const moveY = bounds.height >= box.height ? clampedY : dy;

    for (const piece of this.members(group)) {
      piece.x += moveX;
      piece.y += moveY;
    }
    return { dx: moveX, dy: moveY };
  }

  /** Поворачивает одиночный кусочек; склеенные группы не поворачиваются */
  rotate(pieceId: number, step: 90 | -90 = 90): boolean {
    const piece = this.pieces[pieceId];
    if (this.members(piece.group).length > 1) return false;
    piece.rotation = (((piece.rotation + step) % 360) + 360) % 360 as Rotation;
    return true;
  }

  bringToFront(group: number) {
    const ids = new Set(this.members(group).map((piece) => piece.id));
    this.order = [...this.order.filter((id) => !ids.has(id)), ...this.order.filter((id) => ids.has(id))];
  }

  /** Большие собранные группы уходят вниз, чтобы одиночные кусочки было легко достать */
  sendToBack(group: number) {
    const ids = new Set(this.members(group).map((piece) => piece.id));
    this.order = [...this.order.filter((id) => ids.has(id)), ...this.order.filter((id) => !ids.has(id))];
  }

  /**
   * Приклеивает группу к соседям, если она положена рядом с правильным местом (ближе distance).
   * Группа подтягивается точно к соседу. Возвращает true, если что-то приклеилось.
   */
  snap(group: number, distance: number): boolean {
    let merged = false;
    let found = true;

    while (found) {
      found = false;

      for (const piece of this.members(group)) {
        for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const neighbour = this.byCell.get(`${piece.col + dc},${piece.row + dr}`);
          if (!neighbour || neighbour.group === group || piece.rotation !== 0 || neighbour.rotation !== 0) continue;

          const offsetX = neighbour.x - (piece.x + dc * this.pieceWidth);
          const offsetY = neighbour.y - (piece.y + dr * this.pieceHeight);
          if (Math.abs(offsetX) >= distance || Math.abs(offsetY) >= distance) continue;

          for (const member of this.members(group)) {
            member.x += offsetX;
            member.y += offsetY;
          }
          const absorbed = neighbour.group;
          for (const other of this.pieces) {
            if (other.group === absorbed) other.group = group;
          }

          merged = found = true;
          break;
        }
        if (found) break;
      }
    }

    return merged;
  }

  /**
   * Верхний кусочек под точкой. hit проверяет точку в координатах кусочка
   * (от левого верхнего угла клетки, без поворота) — форму с ушками знает только отрисовка.
   */
  pieceAt(x: number, y: number, hit: (piece: Piece, localX: number, localY: number) => boolean): Piece | null {
    for (let i = this.order.length - 1; i >= 0; i--) {
      const piece = this.pieces[this.order[i]];
      const cx = piece.x + this.pieceWidth / 2;
      const cy = piece.y + this.pieceHeight / 2;
      const angle = (-piece.rotation * Math.PI) / 180;
      const dx = x - cx;
      const dy = y - cy;
      const localX = dx * Math.cos(angle) - dy * Math.sin(angle) + this.pieceWidth / 2;
      const localY = dx * Math.sin(angle) + dy * Math.cos(angle) + this.pieceHeight / 2;
      if (hit(piece, localX, localY)) return piece;
    }
    return null;
  }
}
