const { createHash } = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

// Бандлы игры и их обновление с GitHub Pages.
// Модуль не зависит от Electron (fetch передаётся снаружи), поэтому покрыт тестами в desktop/__tests__.

const MANIFEST = 'bundle.json';

const sha256 = (data) => createHash('sha256').update(data).digest('hex');

async function readBundle(dir) {
    try {
        const manifest = JSON.parse(await fs.readFile(path.join(dir, MANIFEST), 'utf8'));
        return { dir, manifest };
    } catch {
        return null;
    }
}

function validateManifest(manifest) {
    const valid =
        manifest &&
        Number.isFinite(manifest.version) &&
        Array.isArray(manifest.files) &&
        manifest.files.every((file) => typeof file.path === 'string' && typeof file.sha256 === 'string');
    if (!valid) {
        throw new Error('Некорректный bundle.json на сервере');
    }
    return manifest;
}

/**
 * @param {object} options
 * @param {string} options.bundledDir — копия игры, вшитая в установщик
 * @param {string} options.bundlesDir — папка для скачанных версий: <bundlesDir>/<version>/
 * @param {string} options.remoteUrl — адрес опубликованной игры (со слешем в конце)
 * @param {(url: string) => Promise<Response>} options.fetch
 * @param {(...args: unknown[]) => void} [options.log]
 */
function createUpdater({ bundledDir, bundlesDir, remoteUrl, fetch, log = () => {} }) {
    let pending = null;

    async function fetchRemote(file) {
        // GitHub Pages кэширует ответы, поэтому добавляем метку времени
        const response = await fetch(`${remoteUrl}${encodeURI(file)}?t=${Date.now()}`);
        if (!response.ok) {
            throw new Error(`${file}: HTTP ${response.status}`);
        }
        return Buffer.from(await response.arrayBuffer());
    }

    // Самый новый из вшитого и скачанных бандлов
    async function findNewestBundle() {
        const candidates = [await readBundle(bundledDir)];

        const names = await fs.readdir(bundlesDir).catch(() => []);
        for (const name of names) {
            if (!name.endsWith('.tmp')) {
                candidates.push(await readBundle(path.join(bundlesDir, name)));
            }
        }

        const valid = candidates.filter(Boolean);
        if (valid.length === 0) {
            throw new Error(`Не найден бандл игры в ${bundledDir}`);
        }
        return valid.reduce((a, b) => (b.manifest.version > a.manifest.version ? b : a));
    }

    // Удаляет недокачанные и устаревшие бандлы (в т.ч. после установки более нового exe)
    async function removeOldBundles(keep) {
        const names = await fs.readdir(bundlesDir).catch(() => []);
        for (const name of names) {
            const dir = path.join(bundlesDir, name);
            if (dir !== keep.dir) {
                await fs.rm(dir, { recursive: true, force: true });
            }
        }
    }

    // Качает новую версию, если она есть. Неизменённые файлы копируются из локального бандла.
    // Возвращает самый новый бандл — скачанный или уже имеющийся.
    async function downloadUpdate() {
        const newest = await findNewestBundle();

        log(`Проверка обновления: ${remoteUrl}${MANIFEST}`);
        const remote = validateManifest(JSON.parse((await fetchRemote(MANIFEST)).toString('utf8')));
        log(`Версия на сервере ${remote.version}, локальная ${newest.manifest.version}`);

        if (!(remote.version > newest.manifest.version)) {
            return newest;
        }

        const target = path.join(bundlesDir, String(remote.version));
        const tmp = `${target}.tmp`;
        await fs.rm(tmp, { recursive: true, force: true });

        const localHashes = new Map(newest.manifest.files.map((file) => [file.path, file.sha256]));
        const changed = remote.files.filter((file) => localHashes.get(file.path) !== file.sha256);
        log(`Скачивание версии ${remote.version}: изменилось файлов ${changed.length} из ${remote.files.length}`);

        try {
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
            await fs.rm(target, { recursive: true, force: true });
            await fs.rename(tmp, target);
        } catch (error) {
            await fs.rm(tmp, { recursive: true, force: true });
            throw error;
        }

        log(`Скачана версия ${remote.version}`);
        return { dir: target, manifest: remote };
    }

    // Не даём запустить две загрузки одновременно (фоновая при старте + кнопка)
    function downloadUpdateOnce() {
        if (!pending) {
            pending = downloadUpdate().finally(() => {
                pending = null;
            });
        }
        return pending;
    }

    return { findNewestBundle, removeOldBundles, downloadUpdate: downloadUpdateOnce };
}

// Путь запроса app://local<basePath>... → файл внутри бандла; null — файла нет или путь выходит за бандл
function resolveRequestPath(bundleDir, basePath, pathname) {
    if (!pathname.startsWith(basePath)) {
        return null;
    }

    let relative = decodeURIComponent(pathname.slice(basePath.length));
    if (relative === '' || relative.endsWith('/')) {
        relative += 'index.html';
    }

    const filePath = path.join(bundleDir, relative);
    return filePath.startsWith(bundleDir + path.sep) ? filePath : null;
}

module.exports = { createUpdater, readBundle, resolveRequestPath, sha256, MANIFEST };
