const { app, BrowserWindow, dialog, ipcMain, net, protocol, shell } = require('electron');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const logger = require('./logger.cjs');
const { createUpdater, resolveRequestPath } = require('./updater.cjs');

const { log } = logger;

// Откуда качаются обновления — тот же сайт, что выкладывается на GitHub Pages
// (YK_UPDATE_URL — для проверки обновления с локального сервера)
const REMOTE_URL = process.env.YK_UPDATE_URL || 'https://korotovsky-taras.github.io/yk_games/';
// Игра собирается с base '/yk_games/', поэтому раздаём файлы под тем же путём
const BASE_PATH = '/yk_games/';
const SCHEME = 'app';
const START_URL = `${SCHEME}://local${BASE_PATH}index.html`;
// e2e-тесты: отдельная папка данных и скрытое окно
const IS_E2E = Boolean(process.env.YK_E2E);

if (process.env.YK_USER_DATA) {
    app.setPath('userData', process.env.YK_USER_DATA);
}

// Копия игры, вшитая в установщик (в режиме разработки — свежая сборка dist/)
const BUNDLED_DIR = app.isPackaged ? path.join(process.resourcesPath, 'bundle') : path.join(__dirname, '../dist');

logger.init(path.join(app.getPath('userData'), 'logs'));
process.on('uncaughtException', (error) => log('uncaughtException:', error));
process.on('unhandledRejection', (error) => log('unhandledRejection:', error));

const updater = createUpdater({
    bundledDir: BUNDLED_DIR,
    // Скачанные обновления: userData/bundles/<version>/
    bundlesDir: path.join(app.getPath('userData'), 'bundles'),
    remoteUrl: REMOTE_URL,
    fetch: (url) => net.fetch(url, { cache: 'no-store' }),
    log,
});

// Свой протокол вместо file:// — стабильный origin для localStorage и рабочий fetch.
// Service worker'ы на нём не разрешены: офлайн-режим обеспечивает само приложение.
protocol.registerSchemesAsPrivileged([
    { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

let activeBundle = null; // { dir, manifest } — бандл, из которого сейчас раздаются файлы
let mainWindow = null;

// Ошибку загрузки только логируем — подробности будут в did-fail-load
function loadGame() {
    mainWindow.loadURL(START_URL).catch((error) => log('loadURL:', error.message));
}

function registerProtocol() {
    protocol.handle(SCHEME, async (request) => {
        const filePath = resolveRequestPath(activeBundle.dir, BASE_PATH, new URL(request.url).pathname);

        // Старые бандлы (PWA-сборка) регистрируют service worker, а на app:// он не поддерживается
        if (filePath && path.basename(filePath) === 'registerSW.js') {
            return new Response('', { headers: { 'Content-Type': 'text/javascript' } });
        }

        try {
            if (filePath) {
                return await net.fetch(pathToFileURL(filePath).toString());
            }
        } catch {
            // файла нет — ниже 404
        }
        return new Response('Not found', { status: 404 });
    });
}

function createWindow() {
    mainWindow = new BrowserWindow({
        fullscreen: !IS_E2E,
        show: !IS_E2E,
        backgroundColor: '#152937',
        webPreferences: {
            preload: path.join(__dirname, 'preload.cjs'),
        },
    });

    mainWindow.removeMenu();
    // Отключаем масштабирование щипком на тачскринах (после загрузки — к этому моменту renderer уже создан)
    mainWindow.webContents.on('did-finish-load', () => {
        mainWindow.webContents.setVisualZoomLevelLimits(1, 1).catch((error) => log('setVisualZoomLevelLimits:', error.message));
    });

    // Консоль игры тоже пишется в лог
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
        newest = await updater.downloadUpdate();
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

// Версия игры, которая сейчас открыта (для e2e-тестов и отладки)
ipcMain.handle('desktop:version', () => activeBundle?.manifest.version);

// Кнопка выхода на главном экране: окно полноэкранное, без рамки, а на планшете нет Alt+F4
ipcMain.handle('desktop:quit', () => {
    log('Выход по кнопке');
    app.quit();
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
        activeBundle = await updater.findNewestBundle();
        await updater.removeOldBundles(activeBundle);
        log(`Запуск: приложение ${app.getVersion()}, ${os.version()} ${os.release()} ${process.arch}`);
        log(`Запуск версии ${activeBundle.manifest.version} из ${activeBundle.dir}`);

        registerProtocol();
        createWindow();

        // Фоновая проверка: скачанная версия применится при следующем запуске
        updater.downloadUpdate().catch((error) => log('Фоновое обновление не удалось:', error.message));
    });

    app.on('window-all-closed', () => app.quit());
}
