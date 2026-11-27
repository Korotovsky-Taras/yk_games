import { expect, test } from '@playwright/test';
import { readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from '../desktop/__tests__/helpers';
import { closeApp, launchApp, tapElement } from './app';

// Установленная через exe игра должна полностью работать без интернета:
// все файлы — внутри приложения, наружу не уходит ни один запрос (кроме проверки обновлений в фоне)

test('без интернета все три игры открываются, картинки загружаются, запросов наружу нет', async () => {
  const root = await makeTempDir('yk-games-offline-');
  const userData = path.join(root, 'userData');
  // Сервер обновлений недоступен — как будто интернета нет
  const { app, page } = await launchApp({ userData, updateUrl: 'http://127.0.0.1:9/yk_games/' });

  const external: string[] = [];
  const failed: string[] = [];
  page.on('request', (request) => {
    if (!request.url().startsWith('app://') && !request.url().startsWith('data:')) external.push(request.url());
  });
  page.on('requestfailed', (request) => failed.push(request.url()));
  // Перезагружаем, чтобы увидеть все запросы с самого начала загрузки, включая <head>
  await page.reload();
  await page.getByText('Запамінанні').waitFor();

  // Все картинки на экране загрузились
  const allImagesLoaded = () =>
    page.evaluate(() => [...document.images].every((image) => image.complete && image.naturalWidth > 0));

  await expect.poll(allImagesLoaded).toBe(true);

  await tapElement(page, page.getByText('Запамінанні'));
  await tapElement(page, page.getByText('Пачаць гульню'));
  await expect(page.getByTestId('grid-card')).toHaveCount(16);
  await expect.poll(allImagesLoaded).toBe(true);
  await tapElement(page, page.getByAltText('Дадому'));

  await tapElement(page, page.getByText('Пазлы'));
  await expect(page.getByText('Пачаць гульню')).toBeVisible();
  await expect.poll(allImagesLoaded).toBe(true);
  await tapElement(page, page.getByAltText('Дадому'));

  await tapElement(page, page.getByText('Размалёўка'));
  await expect(page.getByAltText('Малюнак для размалёўкі')).toBeVisible();
  await expect.poll(allImagesLoaded).toBe(true);

  // Шрифт тоже свой, а не с Google Fonts
  expect(await page.evaluate(() => document.fonts.check('16px "Atkinson Hyperlegible"'))).toBe(true);

  expect(external).toEqual([]);
  expect(failed).toEqual([]);
  await closeApp(app);

  // Неудачная фоновая проверка обновлений только записана в лог
  const log = await readFile(path.join(userData, 'logs', 'main.log'), 'utf8');
  expect(log).toContain('Фоновое обновление не удалось');
  await rm(root, { recursive: true, force: true });
});
