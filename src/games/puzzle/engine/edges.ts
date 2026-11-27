// Края кусочков: «ушко» наружу (out), выемка внутрь (in) или прямой край (null) у рамки

export type Edge = 'in' | 'out' | null;

/** Края в порядке: верх, право, низ, лево */
export type PieceEdges = [top: Edge, right: Edge, bottom: Edge, left: Edge];

const opposite = (edge: Edge): Edge => (edge === 'in' ? 'out' : 'in');

/**
 * Края для всех кусочков сетки; edges[row][col].
 * Соседние кусочки получают противоположные края, чтобы ушко входило в выемку.
 */
export function generateEdges(cols: number, rows: number, random: () => number = Math.random): PieceEdges[][] {
  const randomEdge = (): Edge => (random() < 0.5 ? 'in' : 'out');
  const edges: PieceEdges[][] = [];

  for (let row = 0; row < rows; row++) {
    edges.push([]);
    for (let col = 0; col < cols; col++) {
      const top = row === 0 ? null : opposite(edges[row - 1][col][2]);
      const left = col === 0 ? null : opposite(edges[row][col - 1][1]);
      const right = col === cols - 1 ? null : randomEdge();
      const bottom = row === rows - 1 ? null : randomEdge();
      edges[row].push([top, right, bottom, left]);
    }
  }

  return edges;
}

type PathSink = Pick<CanvasPath, 'moveTo' | 'lineTo' | 'bezierCurveTo' | 'closePath'>;

/**
 * Контур кусочка размером width × height с началом в левом верхнем углу.
 * Каждая сторона рисуется в своих координатах: u — вдоль стороны, v — поперёк (минус — наружу).
 * Форма ушка — из старой версии пазла.
 */
export function tracePiece(path: PathSink, width: number, height: number, edges: PieceEdges): void {
  const sides = [
    { length: width, depth: height, point: (u: number, v: number) => [u, v] },
    { length: height, depth: width, point: (u: number, v: number) => [width - v, u] },
    { length: width, depth: height, point: (u: number, v: number) => [width - u, height - v] },
    { length: height, depth: width, point: (u: number, v: number) => [v, height - u] },
  ];

  path.moveTo(0, 0);

  sides.forEach(({ length: L, depth: H, point }, i) => {
    const line = (u: number, v: number) => path.lineTo(...(point(u, v) as [number, number]));
    const curve = (u1: number, v1: number, u2: number, v2: number, u: number, v: number) =>
      path.bezierCurveTo(...(point(u1, v1) as [number, number]), ...(point(u2, v2) as [number, number]), ...(point(u, v) as [number, number]));

    const edge = edges[i];
    if (edge === 'out') {
      line(L * 0.34, 0);
      curve(L * 0.5, 0, L * 0.4, H * -0.15, L * 0.4, H * -0.15);
      curve(L * 0.3, H * -0.3, L * 0.5, H * -0.3, L * 0.5, H * -0.3);
      curve(L * 0.7, H * -0.3, L * 0.6, H * -0.15, L * 0.6, H * -0.15);
      curve(L * 0.5, 0, L * 0.65, 0, L * 0.65, 0);
    } else if (edge === 'in') {
      line(L * 0.35, 0);
      curve(L * 0.505, 0.05, L * 0.405, H * 0.155, L * 0.405, H * 0.1505);
      curve(L * 0.3, H * 0.3, L * 0.5, H * 0.3, L * 0.5, H * 0.3);
      curve(L * 0.7, H * 0.29, L * 0.6, H * 0.15, L * 0.6, H * 0.15);
      curve(L * 0.5, 0, L * 0.65, 0, L * 0.65, 0);
    }
    line(L, 0);
  });

  path.closePath();
}

/** Насколько ушко выступает за клетку — запас по краям картинки кусочка */
export const tabOverhang = (width: number, height: number) => Math.ceil(0.3 * Math.max(width, height)) + 2;
