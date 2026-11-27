import { Board } from '../board';

// Доска 3×2, кусочки 100×100, собранная картинка с (100, 100), поле 1000×800
const createBoard = () => new Board(3, 2, 100, 100, { x: 0, y: 0, width: 1000, height: 800 }, { x: 100, y: 100 });
const SNAP = 20;

describe('доска пазла', () => {
  it('до старта кусочки на своих местах и не склеены', () => {
    const board = createBoard();
    expect(board.pieces.map(({ x, y }) => [x, y])).toEqual([
      [100, 100], [200, 100], [300, 100],
      [100, 200], [200, 200], [300, 200],
    ]);
    expect(new Set(board.pieces.map((piece) => piece.group)).size).toBe(6);
    expect(board.isComplete()).toBe(false);
  });

  it('перемешивание раскладывает кусочки в пределах поля', () => {
    const board = createBoard();
    board.shuffle(true);
    for (const piece of board.pieces) {
      const box = board.groupBounds(piece.group);
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(1000);
      expect(box.y + box.height).toBeLessThanOrEqual(800);
      expect([0, 90, 180, 270]).toContain(piece.rotation);
    }
  });

  it('кусочек, положенный рядом с соседом, приклеивается и выравнивается', () => {
    const board = createBoard();
    const [first, second] = board.pieces;
    second.x = 500;
    second.y = 500;
    // Кладём первый почти слева от второго: ошибка 12 и −7 пикселей
    first.x = 500 - 100 + 12;
    first.y = 500 - 7;

    expect(board.snap(first.group, SNAP)).toBe(true);
    expect(first.group).toBe(second.group);
    expect([first.x, first.y]).toEqual([400, 500]);
  });

  it('далеко от соседа — не приклеивается', () => {
    const board = createBoard();
    const [first, second] = board.pieces;
    second.x = 500;
    second.y = 500;
    first.x = 500 - 100 + 30;
    first.y = 500;

    expect(board.snap(first.group, SNAP)).toBe(false);
    expect(first.group).not.toBe(second.group);
  });

  it('повёрнутый кусочек не приклеивается, пока его не повернут обратно', () => {
    const board = createBoard();
    const [first, second] = board.pieces;
    second.x = 500;
    second.y = 500;
    first.x = 400;
    first.y = 500;
    first.rotation = 90;

    expect(board.snap(first.group, SNAP)).toBe(false);
    board.rotate(first.id);
    board.rotate(first.id);
    board.rotate(first.id);
    expect(first.rotation).toBe(0);
    expect(board.snap(first.group, SNAP)).toBe(true);
  });

  it('склеенная группа двигается целиком и не поворачивается', () => {
    const board = createBoard();
    const [first, second] = board.pieces;
    first.x = 400;
    second.x = 500;
    first.y = second.y = 500;
    board.snap(first.group, SNAP);

    board.moveGroup(first.group, 10, 20);
    expect([first.x, first.y, second.x, second.y]).toEqual([410, 520, 510, 520]);
    expect(board.rotate(first.id)).toBe(false);
  });

  it('группу нельзя утащить за край поля', () => {
    const board = createBoard();
    const piece = board.pieces[0];
    piece.x = 850;
    piece.y = 100;

    expect(board.moveGroup(piece.group, 500, -500)).toEqual({ dx: 50, dy: -100 });
    expect([piece.x, piece.y]).toEqual([900, 0]);
  });

  it('пазл собран, когда все кусочки в одной группе', () => {
    const board = createBoard();
    board.shuffle(false);
    // Кладём все кусочки на свои места относительно первого и склеиваем по одному
    const [anchor] = board.pieces;
    for (const piece of board.pieces) {
      piece.x = anchor.x + piece.col * 100;
      piece.y = anchor.y + piece.row * 100;
    }
    for (const piece of board.pieces) board.snap(piece.group, SNAP);

    expect(board.isComplete()).toBe(true);
  });

  it('взятая группа поднимается наверх, собранная — уходит вниз', () => {
    const board = createBoard();
    board.bringToFront(2);
    expect(board.order.at(-1)).toBe(2);
    board.sendToBack(4);
    expect(board.order[0]).toBe(4);
  });

  it('поиск кусочка под пальцем учитывает поворот и порядок', () => {
    const board = createBoard();
    const [first, second] = board.pieces;
    // Второй кусочек сверху первого
    second.x = first.x;
    second.y = first.y;
    board.bringToFront(second.group);
    const insideCell = (_piece: unknown, x: number, y: number) => x >= 0 && x <= 100 && y >= 0 && y <= 100;

    expect(board.pieceAt(150, 150, insideCell)?.id).toBe(second.id);

    // Повёрнутый на 90° кусочек: правый верхний угол клетки на экране — это её левый верхний угол
    const local: [number, number][] = [];
    second.rotation = 90;
    board.pieceAt(195, 105, (piece, x, y) => {
      if (piece.id === second.id) local.push([x, y]);
      return false;
    });
    expect(local[0][0]).toBeCloseTo(5);
    expect(local[0][1]).toBeCloseTo(5);
  });
});
