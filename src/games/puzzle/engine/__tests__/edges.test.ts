import { generateEdges, tracePiece } from '../edges';

describe('края кусочков', () => {
  const edges = generateEdges(5, 4);

  it('у рамки края прямые', () => {
    for (let col = 0; col < 5; col++) {
      expect(edges[0][col][0]).toBeNull();
      expect(edges[3][col][2]).toBeNull();
    }
    for (let row = 0; row < 4; row++) {
      expect(edges[row][0][3]).toBeNull();
      expect(edges[row][4][1]).toBeNull();
    }
  });

  it('у соседей ушко входит в выемку', () => {
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 5; col++) {
        const [, right, bottom] = edges[row][col];
        if (col < 4) expect(right).not.toBe(edges[row][col + 1][3]);
        if (row < 3) expect(bottom).not.toBe(edges[row + 1][col][0]);
        if (col < 4) expect(right).not.toBeNull();
        if (row < 3) expect(bottom).not.toBeNull();
      }
    }
  });

  it('контур замкнут и обходит все четыре угла', () => {
    const points: [number, number][] = [];
    const sink = {
      moveTo: (x: number, y: number) => points.push([x, y]),
      lineTo: (x: number, y: number) => points.push([x, y]),
      bezierCurveTo: (_a: number, _b: number, _c: number, _d: number, x: number, y: number) => points.push([x, y]),
      closePath: vi.fn(),
    };

    tracePiece(sink, 100, 80, ['out', 'in', 'out', 'in']);

    for (const corner of [[0, 0], [100, 0], [100, 80], [0, 80]]) {
      expect(points.some(([x, y]) => Math.abs(x - corner[0]) < 1e-9 && Math.abs(y - corner[1]) < 1e-9)).toBe(true);
    }
    expect(sink.closePath).toHaveBeenCalledOnce();
    // Ушко сверху выступает наружу (y < 0), выемка справа уходит внутрь (x < 100)
    expect(Math.min(...points.map(([, y]) => y))).toBeLessThan(0);
    expect(points.some(([x, y]) => x < 100 && x > 50 && y > 20 && y < 60)).toBe(true);
  });
});
