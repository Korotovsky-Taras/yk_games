// Генерирует dist/bundle.json — версию сборки и список файлов с хешами.
// Десктоп-приложение сравнивает его с локальной копией и докачивает только изменившиеся файлы.
//
//   node scripts/bundle-manifest.mjs [папка] [версия]
//
// По умолчанию папка — dist/, версия — время сборки (более новая сборка всегда больше).
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const MANIFEST = 'bundle.json';

export async function writeManifest(dir, version = Date.now()) {
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });

    const files = [];
    for (const entry of entries) {
        if (!entry.isFile() || entry.name === '.DS_Store') continue;

        const fullPath = path.join(entry.parentPath, entry.name);
        const relative = path.relative(dir, fullPath).split(path.sep).join('/');
        if (relative === MANIFEST) continue;

        const data = await readFile(fullPath);
        files.push({
            path: relative,
            size: data.length,
            sha256: createHash('sha256').update(data).digest('hex'),
        });
    }

    files.sort((a, b) => a.path.localeCompare(b.path));

    const manifest = { version, files };
    await writeFile(path.join(dir, MANIFEST), JSON.stringify(manifest, null, 2));
    return manifest;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
    const dir = path.resolve(process.argv[2] ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '../dist'));
    const version = process.argv[3] ? Number(process.argv[3]) : undefined;
    const manifest = await writeManifest(dir, version);
    console.log(`${MANIFEST}: версия ${manifest.version}, файлов ${manifest.files.length}`);
}
