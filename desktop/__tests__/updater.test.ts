// @vitest-environment node
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createUpdater, readBundle } from '../updater.cjs';
import { makeBundle, makeTempDir, readTree, startPagesServer } from './helpers';

// Сценарий выпуска обновления: собрали новую версию (поменяли картинки), выложили на GitHub Pages,
// установленное приложение по кнопке «Абнавіць дадатак» докачивает её без переустановки.

const V1 = {
    'index.html': '<html>v1</html>',
    'assets/index.js': 'console.log("v1")',
    'assets/pic-01.jpg': 'картинка 1',
    'assets/pic-02.jpg': 'картинка 2',
};

// Новая версия: поменяли первую картинку, удалили вторую, добавили третью
const V2 = {
    'index.html': '<html>v2</html>',
    'assets/index.js': 'console.log("v1")',
    'assets/pic-01.jpg': 'картинка 1 — новая',
    'assets/pic-03.jpg': 'картинка 3',
};

describe('обновление десктоп-приложения', () => {
    let root: string;
    let bundledDir: string;
    let bundlesDir: string;
    let remoteDir: string;
    let server: Awaited<ReturnType<typeof startPagesServer>>;

    const updater = () =>
        createUpdater({ bundledDir, bundlesDir, remoteUrl: server.url, fetch: (url) => fetch(url) });

    // Файлы игры, запрошенные с сервера (без самого bundle.json)
    const downloaded = () => server.requests.filter((file) => file !== 'bundle.json');

    beforeEach(async () => {
        root = await makeTempDir();
        bundledDir = path.join(root, 'resources', 'bundle');
        bundlesDir = path.join(root, 'userData', 'bundles');
        remoteDir = path.join(root, 'pages');
        await makeBundle(bundledDir, V1, 100);
        server = await startPagesServer(remoteDir);
    });

    afterEach(async () => {
        await server.close();
        await rm(root, { recursive: true, force: true });
    });

    it('без обновлений запускается версия из установщика', async () => {
        const bundle = await updater().findNewestBundle();
        expect(bundle.dir).toBe(bundledDir);
        expect(bundle.manifest.version).toBe(100);
    });

    it('та же версия на сервере — ничего не качается', async () => {
        await makeBundle(remoteDir, V1, 100);

        const bundle = await updater().downloadUpdate();

        expect(bundle.dir).toBe(bundledDir);
        expect(downloaded()).toEqual([]);
        expect(await readdir(bundlesDir).catch(() => [])).toEqual([]);
    });

    it('новая версия: качаются только изменившиеся файлы, удалённые пропадают', async () => {
        await makeBundle(remoteDir, V2, 200);

        const bundle = await updater().downloadUpdate();

        expect(bundle.manifest.version).toBe(200);
        expect(bundle.dir).toBe(path.join(bundlesDir, '200'));
        expect(await readTree(bundle.dir)).toEqual(V2);
        // assets/index.js не изменился — он скопирован из установленной версии
        expect(downloaded().sort()).toEqual(['assets/pic-01.jpg', 'assets/pic-03.jpg', 'index.html']);
    });

    it('после скачивания следующий запуск открывает новую версию', async () => {
        await makeBundle(remoteDir, V2, 200);
        await updater().downloadUpdate();

        // «Перезапуск»: новый экземпляр, сервер недоступен
        await server.close();
        const restarted = updater();
        const bundle = await restarted.findNewestBundle();
        await restarted.removeOldBundles(bundle);

        expect(bundle.manifest.version).toBe(200);
        expect(await readTree(bundle.dir)).toEqual(V2);
        server = await startPagesServer(remoteDir);
    });

    it('следующее обновление строится от скачанной версии', async () => {
        await makeBundle(remoteDir, V2, 200);
        await updater().downloadUpdate();

        const V3 = { ...V2, 'assets/pic-03.jpg': 'картинка 3 — новая' };
        await makeBundle(remoteDir, V3, 300);
        server.requests.length = 0;

        const bundle = await updater().downloadUpdate();

        expect(await readTree(bundle.dir)).toEqual(V3);
        expect(downloaded()).toEqual(['assets/pic-03.jpg']);
    });

    it('старая версия на сервере не откатывает установленную', async () => {
        await makeBundle(remoteDir, { 'index.html': 'старая' }, 50);

        const bundle = await updater().downloadUpdate();

        expect(bundle.manifest.version).toBe(100);
        expect(downloaded()).toEqual([]);
    });

    it('файл с неправильным хешем (CDN отдал старый) — обновление отменяется целиком', async () => {
        await makeBundle(remoteDir, V2, 200);
        server.setFault((file) => (file === 'assets/pic-03.jpg' ? { body: 'старое содержимое' } : undefined));

        await expect(updater().downloadUpdate()).rejects.toThrow('Хеш не совпал: assets/pic-03.jpg');

        expect(await readdir(bundlesDir)).toEqual([]);
        expect((await updater().findNewestBundle()).manifest.version).toBe(100);
    });

    it('обрыв связи посреди загрузки — недокачанная версия не используется', async () => {
        await makeBundle(remoteDir, V2, 200);
        server.setFault((file) => (file === 'assets/pic-03.jpg' ? { destroy: true } : undefined));

        await expect(updater().downloadUpdate()).rejects.toThrow();

        expect(await readdir(bundlesDir)).toEqual([]);
        expect((await updater().findNewestBundle()).manifest.version).toBe(100);
    });

    it('после неудачи повторная попытка проходит', async () => {
        await makeBundle(remoteDir, V2, 200);
        server.setFault((file) => (file === 'index.html' ? { status: 500 } : undefined));
        await expect(updater().downloadUpdate()).rejects.toThrow('index.html: HTTP 500');

        server.setFault(() => undefined);
        const bundle = await updater().downloadUpdate();
        expect(await readTree(bundle.dir)).toEqual(V2);
    });

    it('сайт ещё не опубликован (нет bundle.json) — понятная ошибка', async () => {
        await expect(updater().downloadUpdate()).rejects.toThrow('bundle.json: HTTP 404');
    });

    it('некорректный bundle.json отклоняется', async () => {
        await mkdir(remoteDir, { recursive: true });
        await writeFile(path.join(remoteDir, 'bundle.json'), JSON.stringify({ version: 'новая' }));

        await expect(updater().downloadUpdate()).rejects.toThrow('Некорректный bundle.json');
    });

    it('путь за пределы бандла в манифесте отклоняется', async () => {
        await mkdir(remoteDir, { recursive: true });
        await writeFile(
            path.join(remoteDir, 'bundle.json'),
            JSON.stringify({ version: 200, files: [{ path: '../../evil.txt', sha256: 'x' }] }),
        );

        await expect(updater().downloadUpdate()).rejects.toThrow('Недопустимый путь');
        expect(await readdir(root)).not.toContain('evil.txt');
    });

    it('кнопка во время фоновой проверки не запускает вторую загрузку', async () => {
        await makeBundle(remoteDir, V2, 200);
        const instance = updater();

        const [background, button] = await Promise.all([instance.downloadUpdate(), instance.downloadUpdate()]);

        expect(button).toEqual(background);
        expect(server.requests.filter((file) => file === 'bundle.json')).toHaveLength(1);
    });

    it('установка exe с более новой встроенной версией вытесняет старые скачанные', async () => {
        await makeBundle(remoteDir, V2, 200);
        await updater().downloadUpdate();
        await mkdir(path.join(bundlesDir, '250.tmp'), { recursive: true });

        // Новый установщик со встроенной версией 300
        await makeBundle(bundledDir, { 'index.html': 'v3' }, 300);
        const instance = updater();
        const bundle = await instance.findNewestBundle();
        await instance.removeOldBundles(bundle);

        expect(bundle.dir).toBe(bundledDir);
        expect(await readdir(bundlesDir)).toEqual([]);
    });

    it('недокачанная папка (.tmp) никогда не выбирается', async () => {
        await makeBundle(path.join(bundlesDir, '999.tmp'), V2, 999);

        expect((await updater().findNewestBundle()).manifest.version).toBe(100);
    });

    it('бандл без bundle.json не считается установленным', async () => {
        await mkdir(path.join(bundlesDir, '500'), { recursive: true });
        await writeFile(path.join(bundlesDir, '500', 'index.html'), 'без манифеста');

        expect(await readBundle(path.join(bundlesDir, '500'))).toBeNull();
        expect((await updater().findNewestBundle()).manifest.version).toBe(100);
    });
});
