const { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } = require('electron');
const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const logger = require('./logger');

const { log } = logger;

// Откуда качаются обновления — тот же сайт, что выкладывается на GitHub Pages
// (YK_UPDATE_URL — для проверки обновления с локального сервера)
const REMOTE_URL = process.env.YK_UPDATE_URL || 'https://korotovsky-taras.github.io/yk_games/';
// Сборка app/ собирается с base '/yk_games/', поэтому раздаём файлы под тем же путём
const BASE_PATH = '/yk_games/';
const SCHEME = 'app';
const START_URL = `${SCHEME}://local${BASE_PATH}index.html`;
const MANIFEST = 'bundle.json';

// Копия игры, вшитая в установщик (в режиме разработки — свежая сборка app/dist)
const BUNDLED_DIR = app.isPackaged
    ? path.join(process.resourcesPath, 'bundle')
    : path.join(__dirname, '../app/dist');

// Скачанные обновления: userData/bundles/<version>/
const bundlesDir = () => path.join(app.getPath('userData'), 'bundles');

logger.init(path.join(app.getPath('userData'), 'logs'));
process.on('uncaughtException', (error) => log('uncaughtException:', error));
process.on('unhandledRejection', (error) => log('unhandledRejection:', error));

// Свой протокол вместо file:// — стабильный origin для localStorage и рабочий fetch.
// Service worker'ы на нём не разрешены: офлайн-режим обеспечивает само приложение.
protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

let activeBundle = null; // { dir, manifest } — бандл, из которого сейчас раздаются файлы
let mainWindow = null;
let updatePromise = null;

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

// Ошибку загрузки только логируем — подробности будут в did-fail-load
function loadGame() {
    mainWindow.loadURL(START_URL).catch((error) => log('loadURL:', error.message));
}

async function readBundle(dir) {
    try {
        const manifest = JSON.parse(await fs.readFile(path.join(dir, MANIFEST), 'utf8'));
        return { dir, manifest };
    } catch {
        return null;
    }
}

// Самый новый из вшитого и скачанных бандлов
async function findNewestBundle() {
    const candidates = [await readBundle(BUNDLED_DIR)];

    const names = await fs.readdir(bundlesDir()).catch(() => []);
    for (const name of names) {
        if (!name.endsWith('.tmp')) {
            candidates.push(await readBundle(path.join(bundlesDir(), name)));
        }
    }

    const valid = candidates.filter(Boolean);
    if (valid.length === 0) {
        throw new Error(`Не найден бандл игры в ${BUNDLED_DIR}`);
    }
    return valid.reduce((a, b) => (b.manifest.version > a.manifest.version ? b : a));
}

// Удаляет недокачанные и устаревшие бандлы (в т.ч. после установки более нового exe)
async function removeOldBundles(keep) {
    const names = await fs.readdir(bundlesDir()).catch(() => []);
    for (const name of names) {
        const dir = path.join(bundlesDir(), name);
        if (dir !== keep.dir) {
            await fs.rm(dir, { recursive: true, force: true });
        }
    }
}

async function fetchRemote(file) {
    // GitHub Pages кэширует ответы, поэтому добавляем метку времени
    const response = await net.fetch(`${REMOTE_URL}${encodeURI(file)}?t=${Date.now()}`, { cache: 'no-store' });
    if (!response.ok) {
        throw new Error(`${file}: HTTP ${response.status}`);
    }
    return Buffer.from(await response.arrayBuffer());
}

// Качает новую версию с GitHub Pages, если она есть. Неизменённые файлы копируются локально.
// Возвращает самый новый бандл (скачанный или уже имеющийся).
async function downloadUpdate() {
    const newest = await findNewestBundle();
    log(`Проверка обновления: ${REMOTE_URL}${MANIFEST}`);
    const remote = JSON.parse((await fetchRemote(MANIFEST)).toString('utf8'));
    log(`Версия на сервере ${remote.version}, локальная ${newest.manifest.version}`);

    if (!(remote.version > newest.manifest.version)) {
        return newest;
    }

    const target = path.join(bundlesDir(), String(remote.version));
    const tmp = `${target}.tmp`;
    await fs.rm(tmp, { recursive: true, force: true });

    const localHashes = new Map(newest.manifest.files.map((file) => [file.path, file.sha256]));
    const changed = remote.files.filter((file) => localHashes.get(file.path) !== file.sha256);
    log(`Скачивание версии ${remote.version}: изменилось файлов ${changed.length} из ${remote.files.length}`);

    for (const file of remote.files) {
        const dest = path.join(tmp, file.path);
        if (!dest.startsWith(tmp + path.sep)) {
            throw new Error(`Недопустимый путь в манифесте: ${file.path}`);
        }
        await fs.mkdir(path.dirname(dest), { recursive: true });

        if (localHashes.get(file.path) === file.sha256) {
            await fs.copyFile(path.join(newest.dir, file.path), dest);
            continue;
        }

        const data = await fetchRemote(file.path);
        // Не совпало — CDN ещё отдаёт старый файл; попробуем в следующий раз
        if (sha256(data) !== file.sha256) {
            throw new Error(`Хеш не совпал: ${file.path}`);
        }
        await fs.writeFile(dest, data);
    }

    // Манифест пишется последним — по нему бандл считается полностью скачанным
    await fs.writeFile(path.join(tmp, MANIFEST), JSON.stringify(remote));
    await fs.rename(tmp, target);

    log(`Скачана версия ${remote.version}`);
    return { dir: target, manifest: remote };
}

// Не даём запустить две загрузки одновременно (фоновая при старте + кнопка)
function downloadUpdateOnce() {
    if (!updatePromise) {
        updatePromise = downloadUpdate().finally(() => {
            updatePromise = null;
        });
    }
    return updatePromise;
}

function registerProtocol() {
    protocol.handle(SCHEME, async (request) => {
        const { pathname } = new URL(request.url);
        if (!pathname.startsWith(BASE_PATH)) {
            return new Response('Not found', { status: 404 });
        }

        let relative = decodeURIComponent(pathname.slice(BASE_PATH.length));
        if (relative === '' || relative.endsWith('/')) {
            relative += 'index.html';
        }
        // PWA-сборка регистрирует service worker, а на app:// он не поддерживается и не нужен
        if (relative === 'registerSW.js') {
            return new Response('', { headers: { 'Content-Type': 'text/javascript' } });
        }

        const filePath = path.join(activeBundle.dir, relative);
        if (!filePath.startsWith(activeBundle.dir + path.sep)) {
            return new Response('Not found', { status: 404 });
        }

        try {
            return await net.fetch(pathToFileURL(filePath).toString());
        } catch {
            return new Response('Not found', { status: 404 });
        }
    });
}

function createWindow() {
    mainWindow = new BrowserWindow({
        fullscreen: true,
        backgroundColor: '#262626',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
        },
    });

    mainWindow.removeMenu();
    // Отключаем масштабирование щипком на тачскринах (после загрузки — к этому моменту renderer уже создан)
    mainWindow.webContents.on('did-finish-load', () => {
        mainWindow.webContents.setVisualZoomLevelLimits(1, 1).catch((error) => log('setVisualZoomLevelLimits:', error.message));
    });

    // Консоль игры (включая iframe пазла) тоже пишется в лог
    mainWindow.webContents.on('console-message', ({ level, message, sourceId, lineNumber }) => {
        log(`[page:${level}] ${message} (${sourceId}:${lineNumber})`);
    });
    mainWindow.webContents.on('did-fail-load', (event, code, description, url) => {
        log(`did-fail-load: ${code} ${description} ${url}`);
    });
    mainWindow.webContents.on('render-process-gone', (event, details) => {
        log('render-process-gone:', details);
    });

    // input.code не зависит от раскладки (на русской Ctrl+Shift+L — это Ctrl+Shift+Д)
    mainWindow.webContents.on('before-input-event', (event, input) => {
        if (input.type !== 'keyDown') return;

        if (input.key === 'F11') {
            mainWindow.setFullScreen(!mainWindow.isFullScreen());
            event.preventDefault();
        } else if (input.control && input.shift && input.code === 'KeyL') {
            saveLogs();
            event.preventDefault();
        } else if (input.control && input.shift && input.code === 'KeyI') {
            mainWindow.webContents.toggleDevTools();
            event.preventDefault();
        }
    });

    loadGame();
}

// Ctrl+Shift+L: сохраняет лог со сведениями о системе в выбранный файл (по умолчанию на рабочий стол)
async function saveLogs() {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[T:]/g, '-');
    const wasFullScreen = mainWindow.isFullScreen();
    // В полноэкранном режиме диалог может оказаться под окном
    mainWindow.setFullScreen(false);

    try {
        const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
            title: 'Захаваць лог',
            defaultPath: path.join(app.getPath('desktop'), `yk-games-log-${stamp}.txt`),
            filters: [{ name: 'Text', extensions: ['txt'] }],
        });
        if (canceled || !filePath) return;

        const info = [
            `Приложение: ${app.getVersion()}, Electron ${process.versions.electron}, Chrome ${process.versions.chrome}`,
            `Система: ${os.version()} ${os.release()} ${process.arch}`,
            `Активная версия игры: ${activeBundle?.manifest.version} (${activeBundle?.dir})`,
            `Сервер обновлений: ${REMOTE_URL}`,
            `Интернет: ${net.isOnline() ? 'есть' : 'нет'}`,
            `Данные: ${app.getPath('userData')}`,
            '',
        ].join('\n');

        await fs.writeFile(filePath, `${info}\n${logger.readAll()}`);
        log(`Лог сохранён: ${filePath}`);
        shell.showItemInFolder(filePath);
    } catch (error) {
        log('Не удалось сохранить лог:', error);
    } finally {
        mainWindow.setFullScreen(wasFullScreen);
    }
}

// Кнопка «Абнавіць дадатак»: качаем обновление и сразу переключаемся на него
ipcMain.handle('desktop:update', async () => {
    let newest;
    try {
        newest = await downloadUpdateOnce();
    } catch (error) {
        log('Обновление по кнопке не удалось:', error);
        throw error;
    }

    if (newest.manifest.version <= activeBundle.manifest.version) {
        log('Обновлений нет');
        return { updated: false };
    }

    log(`Переключение на версию ${newest.manifest.version}`);

    activeBundle = newest;
    loadGame();
    return { updated: true };
});

if (!app.requestSingleInstanceLock()) {
    app.quit();
} else {
    app.on('second-instance', () => {
        if (mainWindow) {
            if (mainWindow.isMinimized()) mainWindow.restore();
            mainWindow.focus();
        }
    });

    app.whenReady().then(async () => {
        activeBundle = await findNewestBundle();
        await removeOldBundles(activeBundle);
        log(`Запуск: приложение ${app.getVersion()}, ${os.version()} ${os.release()} ${process.arch}`);
        log(`Запуск версии ${activeBundle.manifest.version} из ${activeBundle.dir}`);

        registerProtocol();
        createWindow();

        // Фоновая проверка: скачанная версия применится при следующем запуске
        downloadUpdateOnce().catch((error) => log('Фоновое обновление не удалось:', error.message));
    });

    app.on('window-all-closed', () => app.quit());
}
