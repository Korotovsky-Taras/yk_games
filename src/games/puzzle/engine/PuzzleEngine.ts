import { Board } from './board';
import { generateEdges, PieceEdges, tabOverhang, tracePiece } from './edges';
import { computeGrid, fitRect, Grid, Rect } from './layout';

type Options = {
  /** Кусочки склеились */
  onConnect: () => void;
  /** Пазл собран */
  onComplete: () => void;
  /** Тронули собранную картинку до старта — начинаем игру, как кнопкой «Пачаць гульню» */
  onStartRequest: () => void;
};

type Drag = {
  group: number;
  pieceId: number;
  pointerType: string;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  moved: boolean;
};

// Сдвиг меньше этого (в CSS-пикселях) — касание (поворот), а не перетаскивание.
// Палец на тачскрине «дрожит» сильнее мыши, поэтому порог для него больше.
const TAP_DISTANCE = { mouse: 4, touch: 10 };
const HINT_ALPHA = 0.35;

/**
 * Пазл на одном canvas: раскладка, перетаскивание (мышь, палец, перо — через pointer events,
 * несколько пальцев двигают разные кусочки одновременно), поворот касанием/правой кнопкой/стрелками.
 *
 * «Мировые» координаты — CSS-пиксели доски в момент раскладки; при изменении размера окна
 * доска масштабируется целиком (view).
 */
export class PuzzleEngine {
  private board: Board | null = null;
  private image: HTMLImageElement | null = null;
  private grid: Grid | null = null;
  private edges: PieceEdges[][] = [];
  private paths: Path2D[] = [];
  private bitmaps: HTMLCanvasElement[] = [];
  private bitmapResolution = 0;
  private solvedRect: Rect = { x: 0, y: 0, width: 0, height: 0 };
  private world = { width: 0, height: 0 };
  private view = { scale: 1, x: 0, y: 0 };
  private started = false;
  /** Пазл собран — касания собранной картинки больше не перемешивают её */
  private completed = false;
  private hint = false;
  private drags = new Map<number, Drag>();
  private lastPieceId: number | null = null;
  private lastPointerType = 'mouse';
  private frame = 0;
  private bitmapTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly hitContext = document.createElement('canvas').getContext('2d')!;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: Options,
  ) {
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    canvas.addEventListener('pointermove', this.handlePointerMove);
    canvas.addEventListener('pointerup', this.handlePointerUp);
    canvas.addEventListener('pointercancel', this.handlePointerUp);
    canvas.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('keydown', this.handleKeyDown);
  }

  destroy() {
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('keydown', this.handleKeyDown);
    cancelAnimationFrame(this.frame);
    clearTimeout(this.bitmapTimer);
  }

  /** Раскладывает картинку на кусочки в собранном виде (игра ещё не начата) */
  setup(image: HTMLImageElement, pieces: number) {
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.world = { width, height };
    this.image = image;
    this.grid = computeGrid(image.naturalWidth, image.naturalHeight, pieces);

    const { cols, rows, cellWidth, cellHeight } = this.grid;
    this.solvedRect = fitRect(cols * cellWidth, rows * cellHeight, {
      x: width * 0.1,
      y: height * 0.1,
      width: width * 0.8,
      height: height * 0.8,
    });

    const pieceWidth = this.solvedRect.width / cols;
    const pieceHeight = this.solvedRect.height / rows;
    this.board = new Board(cols, rows, pieceWidth, pieceHeight, { x: 0, y: 0, width, height }, this.solvedRect);
    this.edges = generateEdges(cols, rows);
    this.paths = this.board.pieces.map((piece) => {
      const path = new Path2D();
      tracePiece(path, pieceWidth, pieceHeight, this.edges[piece.row][piece.col]);
      return path;
    });

    this.started = false;
    this.completed = false;
    this.drags.clear();
    this.lastPieceId = null;
    this.resize();
    this.renderBitmaps();
    this.requestDraw();
  }

  /** Перемешивает кусочки и начинает игру */
  start() {
    if (!this.board) return;
    this.board.shuffle(true);
    this.started = true;
    this.completed = false;
    this.requestDraw();
  }

  setHint(hint: boolean) {
    this.hint = hint;
    this.requestDraw();
  }

  /** Подстраивает canvas под текущий размер элемента */
  resize() {
    const dpr = window.devicePixelRatio || 1;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);

    if (this.world.width > 0 && this.world.height > 0) {
      const scale = Math.min(width / this.world.width, height / this.world.height);
      this.view = { scale, x: (width - this.world.width * scale) / 2, y: (height - this.world.height * scale) / 2 };
    }

    // Картинки кусочков перерисовываем в новом разрешении, когда размер перестал меняться
    clearTimeout(this.bitmapTimer);
    this.bitmapTimer = setTimeout(() => {
      if (this.bitmapResolution !== dpr * this.view.scale) {
        this.renderBitmaps();
        this.requestDraw();
      }
    }, 150);
    this.requestDraw();
  }

  private renderBitmaps() {
    const { board, image, grid } = this;
    if (!board || !image || !grid) return;

    const resolution = (window.devicePixelRatio || 1) * this.view.scale;
    const { pieceWidth: w, pieceHeight: h } = board;
    const pad = tabOverhang(w, h);

    this.bitmapResolution = resolution;
    this.bitmaps = board.pieces.map((piece) => {
      const bitmap = document.createElement('canvas');
      bitmap.width = Math.ceil((w + 2 * pad) * resolution);
      bitmap.height = Math.ceil((h + 2 * pad) * resolution);
      const ctx = bitmap.getContext('2d')!;
      ctx.scale(resolution, resolution);
      ctx.translate(pad, pad);

      const path = this.paths[piece.id];
      ctx.save();
      ctx.clip(path);
      ctx.drawImage(
        image,
        grid.cropX,
        grid.cropY,
        grid.cols * grid.cellWidth,
        grid.rows * grid.cellHeight,
        -piece.col * w,
        -piece.row * h,
        grid.cols * w,
        grid.rows * h,
      );
      // Светлая фаска по краю внутри кусочка
      ctx.translate(1, 1);
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      ctx.stroke(path);
      ctx.restore();

      ctx.lineWidth = 1.5;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.stroke(path);
      return bitmap;
    });
  }

  private requestDraw() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.draw();
    });
  }

  private draw() {
    const ctx = this.canvas.getContext('2d');
    const { board, image, grid } = this;
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    if (!board || !image || !grid) return;

    const { scale, x, y } = this.view;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * x, dpr * y);

    // Подсказка — бледная картинка на месте, где должен оказаться собранный пазл
    if (this.hint && this.started) {
      ctx.globalAlpha = HINT_ALPHA;
      const { x: sx, y: sy, width, height } = this.solvedRect;
      ctx.drawImage(image, grid.cropX, grid.cropY, grid.cols * grid.cellWidth, grid.rows * grid.cellHeight, sx, sy, width, height);
      ctx.globalAlpha = 1;
    }

    const { pieceWidth: w, pieceHeight: h } = board;
    const pad = tabOverhang(w, h);
    for (const id of board.order) {
      const piece = board.pieces[id];
      const bitmap = this.bitmaps[id];
      if (!bitmap) continue;

      ctx.save();
      ctx.translate(piece.x + w / 2, piece.y + h / 2);
      ctx.rotate((piece.rotation * Math.PI) / 180);
      ctx.drawImage(bitmap, -w / 2 - pad, -h / 2 - pad, w + 2 * pad, h + 2 * pad);
      ctx.restore();
    }
  }

  private toWorld(event: PointerEvent | MouseEvent) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left - this.view.x) / this.view.scale,
      y: (event.clientY - rect.top - this.view.y) / this.view.scale,
    };
  }

  private pieceUnder(event: PointerEvent | MouseEvent) {
    const { board } = this;
    if (!board) return null;
    const { x, y } = this.toWorld(event);
    return board.pieceAt(x, y, (piece, localX, localY) => this.hitContext.isPointInPath(this.paths[piece.id], localX, localY));
  }

  private snapDistance() {
    const { board } = this;
    return board ? Math.min(40, Math.max(20, 0.2 * Math.min(board.pieceWidth, board.pieceHeight))) : 0;
  }

  private handlePointerDown = (event: PointerEvent) => {
    const { board } = this;
    this.lastPointerType = event.pointerType;
    if (!board || event.button > 0) return;

    const piece = this.pieceUnder(event);
    if (!piece) return;

    // До старта кусочки лежат собранными: касание (или клик) по картинке начинает игру
    if (!this.started) {
      if (!this.completed) {
        event.preventDefault();
        this.options.onStartRequest();
      }
      return;
    }
    // Эту группу уже тянет другой палец
    if ([...this.drags.values()].some((drag) => drag.group === piece.group)) return;

    event.preventDefault();
    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // указатель уже отпущен — перетаскивание просто закончится на pointerup
    }
    const { x, y } = this.toWorld(event);
    this.drags.set(event.pointerId, {
      group: piece.group,
      pieceId: piece.id,
      pointerType: event.pointerType,
      startX: event.clientX,
      startY: event.clientY,
      lastX: x,
      lastY: y,
      moved: false,
    });
    this.lastPieceId = piece.id;
    board.bringToFront(piece.group);
    this.requestDraw();
  };

  private handlePointerMove = (event: PointerEvent) => {
    const drag = this.drags.get(event.pointerId);
    if (!drag || !this.board) return;

    const tapDistance = drag.pointerType === 'mouse' ? TAP_DISTANCE.mouse : TAP_DISTANCE.touch;
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < tapDistance) return;
    drag.moved = true;

    const { x, y } = this.toWorld(event);
    this.board.moveGroup(drag.group, x - drag.lastX, y - drag.lastY);
    drag.lastX = x;
    drag.lastY = y;
    this.requestDraw();
  };

  private handlePointerUp = (event: PointerEvent) => {
    const drag = this.drags.get(event.pointerId);
    const { board } = this;
    if (!drag || !board) return;
    this.drags.delete(event.pointerId);

    if (!drag.moved) {
      // Касание пальцем поворачивает кусочек (мышью — правая кнопка)
      if (drag.pointerType !== 'mouse' && event.type === 'pointerup') board.rotate(drag.pieceId);
      this.requestDraw();
      return;
    }

    if (board.snap(drag.group, this.snapDistance())) {
      this.options.onConnect();
    }
    if (board.members(drag.group).length > 1) {
      board.sendToBack(drag.group);
    }
    if (board.isComplete()) {
      this.started = false;
      this.completed = true;
      this.drags.clear();
      this.options.onComplete();
    }
    this.requestDraw();
  };

  // Правая кнопка мыши поворачивает кусочек. В Windows долгое удержание пальца тоже даёт contextmenu —
  // его игнорируем, иначе кусочек повернётся лишний раз (поворот пальцем — по касанию)
  private handleContextMenu = (event: MouseEvent) => {
    event.preventDefault();
    if (!this.board || !this.started || this.lastPointerType !== 'mouse') return;
    const piece = this.pieceUnder(event);
    if (piece && this.board.rotate(piece.id)) {
      this.lastPieceId = piece.id;
      this.requestDraw();
    }
  };

  private handleKeyDown = (event: KeyboardEvent) => {
    if (!this.board || !this.started || this.lastPieceId === null) return;
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    if (this.board.rotate(this.lastPieceId, event.key === 'ArrowRight' ? 90 : -90)) {
      event.preventDefault();
      this.requestDraw();
    }
  };
}
