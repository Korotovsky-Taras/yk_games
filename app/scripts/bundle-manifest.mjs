// Генерирует dist/bundle.json — версию сборки и список файлов с хешами.
// Десктоп-приложение сравнивает его с локальной копией и докачивает только изменившиеся файлы.
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const distDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const MANIFEST = 'bundle.json';

const entries = await readdir(distDir, { recursive: true, withFileTypes: true });

const files = [];
for (const entry of entries) {
    if (!entry.isFile() || entry.name === '.DS_Store') continue;

    const fullPath = path.join(entry.parentPath, entry.name);
    const relative = path.relative(distDir, fullPath).split(path.sep).join('/');
    if (relative === MANIFEST) continue;

    const data = await readFile(fullPath);
    files.push({
        path: relative,
        size: data.length,
        sha256: createHash('sha256').update(data).digest('hex'),
    });
}

files.sort((a, b) => a.path.localeCompare(b.path));

// Версия — время сборки: более новая сборка всегда имеет большую версию
const manifest = { version: Date.now(), files };

await writeFile(path.join(distDir, MANIFEST), JSON.stringify(manifest, null, 2));
console.log(`${MANIFEST}: версия ${manifest.version}, файлов ${files.length}`);
