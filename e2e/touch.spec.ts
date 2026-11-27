import { expect, Page, test } from '@playwright/test';
import { rm } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from '../desktop/__tests__/helpers';
import { closeApp, launchApp, tapElement, touchDrag, touchTap } from './app';

// Игра в основном для тачскринов на Windows: всё проверяем касаниями, а не мышью

let root: string;
let session: Awaited<ReturnType<typeof launchApp>>;

test.beforeEach(async () => {
  root = await makeTempDir('yk-games-touch-');
  // Обновления в этих тестах не нужны — адрес заведомо недоступен
  session = await launchApp({ userData: path.join(root, 'userData'), updateUrl: 'http://127.0.0.1:9/yk_games/' });
});

test.afterEach(async () => {
  await closeApp(session.app);
  await rm(root, { recursive: true, force: true });
});

/** Снимок пикселей canvas (для сравнения «до/после») */
const canvasSnapshot = (page: Page, selector: string) =>
  page.evaluate((sel) => (document.querySelector(sel) as HTMLCanvasElement).toDataURL(), selector);

/** Ждёт, пока на доске пазла появятся кусочки (картинка загружается асинхронно) */
async function waitForPiece(page: Page) {
  await expect.poll(() => findPiecePoint(page)).not.toBeNull();
  return (await findPiecePoint(page))!;
}

const nextFrame = (page: Page) =>
  page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

/** Точка на экране, где на canvas пазла что-то нарисовано (кусочек), ближе к центру */
async function findPiecePoint(page: Page) {
  return page.evaluate(() => {
    const canvas = document.querySelector('canvas');
    // Экран пазла ещё загружается
    if (!canvas || canvas.width === 0) return null;
    const ctx = canvas.getContext('2d')!;
    const rect = canvas.getBoundingClientRect();
    const scale = canvas.width / rect.width;
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const step = Math.round(10 * scale);
    let best: { x: number; y: number; d: number } | null = null;

    for (let y = step; y < canvas.height - step; y += step) {
      for (let x = step; x < canvas.width - step; x += step) {
        // Точка внутри кусочка: непрозрачны и она, и соседи
        const opaque = [[0, 0], [8, 0], [-8, 0], [0, 8], [0, -8]].every(
          ([dx, dy]) => data[((y + dy * scale) * canvas.width + x + dx * scale) * 4 + 3] === 255,
        );
        const d = Math.hypot(x - canvas.width / 2, y - canvas.height / 2);
        if (opaque && (!best || d < best.d)) best = { x, y, d };
      }
    }
    return best && { x: rect.left + best.x / scale, y: rect.top + best.y / scale };
  });
}

test('кнопка выхода закрывает приложение после подтверждения', async () => {
  const { app, page } = session;
  await tapElement(page, page.getByLabel('Закрыць гульні'));
  await tapElement(page, page.getByText('Застацца'));
  await expect(page.getByText('Закрыць гульні?')).toBeHidden();

  await tapElement(page, page.getByLabel('Закрыць гульні'));
  const closed = app.waitForEvent('close');
  await tapElement(page, page.getByRole('button', { name: 'Закрыць', exact: true }));
  await closed;
});

test('главное меню и «Запамінанні» — касаниями', async () => {
  const { page } = session;
  await tapElement(page, page.getByText('Запамінанні'));
  await tapElement(page, page.getByText('Пачаць гульню'));

  const cards = page.getByTestId('grid-card');
  await expect(cards).toHaveCount(16);
  await tapElement(page, cards.nth(0));
  // Открытая карточка становится недоступной для повторного нажатия
  await expect(cards.nth(0)).toBeDisabled();

  await tapElement(page, page.getByAltText('Дадому'));
  await expect(page.getByText('Размалёўка')).toBeVisible();
});

test('размалёўка: мазок пальцем закрашивает и сохраняется', async () => {
  const { page } = session;
  await tapElement(page, page.getByText('Размалёўка'));

  const drawing = page.locator('canvas.touch-none');
  await expect(drawing).toBeVisible();
  await page.waitForFunction(() => (document.querySelector('canvas')?.width ?? 0) > 0);

  const box = (await drawing.boundingBox())!;
  const before = await canvasSnapshot(page, 'canvas');
  await touchDrag(
    page,
    { x: box.x + box.width * 0.3, y: box.y + box.height * 0.5 },
    { x: box.x + box.width * 0.7, y: box.y + box.height * 0.55 },
  );

  // Закрашенный слой (первый canvas) изменился, раскраска сохранилась
  expect(await canvasSnapshot(page, 'canvas')).not.toBe(before);
  await expect.poll(() => page.evaluate(() => localStorage.getItem('coloring:pic-01') !== null)).toBe(true);

  // Возвращаемся — раскраска на месте
  await tapElement(page, page.getByAltText('Дадому'));
  await tapElement(page, page.getByText('Размалёўка'));
  await page.waitForFunction(() => (document.querySelector('canvas')?.width ?? 0) > 0);
  await expect.poll(() => canvasSnapshot(page, 'canvas')).not.toBe(before);

  await tapElement(page, page.getByText('Ачысціць'));
  await expect.poll(() => page.evaluate(() => localStorage.getItem('coloring:pic-01'))).toBeNull();
});

test('пазл: касание поворачивает кусочек, перетаскивание пальцем двигает его', async () => {
  const { page } = session;
  await tapElement(page, page.getByText('Пазлы'));
  await tapElement(page, page.getByText('Пачаць гульню'));
  await expect(page.locator('b.timer')).toBeVisible();
  // Перемешанные кусочки рисуются на следующем кадре
  await nextFrame(page);

  const point = await findPiecePoint(page);
  expect(point).not.toBeNull();

  // Касание без движения — поворот
  const beforeTap = await canvasSnapshot(page, 'canvas');
  await touchTap(page, point!);
  await expect.poll(() => canvasSnapshot(page, 'canvas')).not.toBe(beforeTap);
  await nextFrame(page);

  // Перетаскивание — кусочек уезжает из-под пальца на новое место.
  // После поворота под старой точкой может оказаться пусто — ищем кусочек заново
  const from = (await findPiecePoint(page))!;
  const beforeDrag = await canvasSnapshot(page, 'canvas');
  const target = { x: from.x + (from.x > 640 ? -200 : 200), y: from.y };
  await touchDrag(page, from, target);
  await expect.poll(() => canvasSnapshot(page, 'canvas')).not.toBe(beforeDrag);
  const isOpaqueAt = (p: { x: number; y: number }) =>
    page.evaluate(({ x, y }) => {
      const canvas = document.querySelector('canvas') as HTMLCanvasElement;
      const rect = canvas.getBoundingClientRect();
      const scale = canvas.width / rect.width;
      return canvas.getContext('2d')!.getImageData((x - rect.left) * scale, (y - rect.top) * scale, 1, 1).data[3] === 255;
    }, p);
  expect(await isOpaqueAt(target)).toBe(true);
});

test('пазл: касание собранной картинки до старта начинает игру', async () => {
  const { page } = session;
  await tapElement(page, page.getByText('Пазлы'));
  await expect(page.getByText('Пачаць гульню')).toBeVisible();
  const point = await waitForPiece(page);

  const before = await canvasSnapshot(page, 'canvas');
  await touchTap(page, point);

  // Кусочки перемешались, пошёл таймер, кнопка старта спряталась
  await expect(page.locator('b.timer')).toBeVisible();
  await expect(page.getByText('Пачаць гульню')).toBeHidden();
  await expect.poll(() => canvasSnapshot(page, 'canvas')).not.toBe(before);
});

test('пазл: мышью — клик по картинке начинает игру, кусочек перетаскивается', async () => {
  const { page } = session;
  await tapElement(page, page.getByText('Пазлы'));
  const point = await waitForPiece(page);
  await page.mouse.click(point.x, point.y);
  await expect(page.locator('b.timer')).toBeVisible();
  await nextFrame(page);

  const from = (await findPiecePoint(page))!;
  const before = await canvasSnapshot(page, 'canvas');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + (from.x > 640 ? -150 : 150), from.y, { steps: 10 });
  await page.mouse.up();
  await expect.poll(() => canvasSnapshot(page, 'canvas')).not.toBe(before);
});

test('пазл: выбор картинки в боковой панели касанием', async () => {
  const { page } = session;
  await tapElement(page, page.getByText('Пазлы'));
  await tapElement(page, page.getByLabel('Выбраць малюнак'));
  await tapElement(page, page.getByAltText('Малюнак puzzle-02'));

  await expect(page.getByLabel('Выбраць малюнак')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('Пачаць гульню')).toBeVisible();
});
