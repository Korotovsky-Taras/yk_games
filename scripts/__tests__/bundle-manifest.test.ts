// @vitest-environment node
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { makeTempDir } from '../../desktop/__tests__/helpers';
import { writeManifest } from '../bundle-manifest.mjs';

describe('bundle.json', () => {
    let dir: string;

    beforeEach(async () => {
        dir = await makeTempDir();
        await mkdir(path.join(dir, 'assets'), { recursive: true });
        await writeFile(path.join(dir, 'index.html'), 'html');
        await writeFile(path.join(dir, 'assets', 'pic.jpg'), 'картинка');
        await writeFile(path.join(dir, '.DS_Store'), 'мусор macOS');
    });

    afterEach(() => rm(dir, { recursive: true, force: true }));

    it('перечисляет все файлы сборки с размером и sha256', async () => {
        const manifest = await writeManifest(dir, 123);
        const picture = Buffer.from('картинка');

        expect(manifest).toEqual({
            version: 123,
            files: [
                { path: 'assets/pic.jpg', size: picture.length, sha256: createHash('sha256').update(picture).digest('hex') },
                { path: 'index.html', size: 4, sha256: createHash('sha256').update('html').digest('hex') },
            ],
        });
        expect(JSON.parse(await readFile(path.join(dir, 'bundle.json'), 'utf8'))).toEqual(manifest);
    });

    it('не включает сам себя при повторной сборке', async () => {
        await writeManifest(dir, 1);
        const manifest = await writeManifest(dir, 2);
        expect(manifest.files.map((file) => file.path)).not.toContain('bundle.json');
    });

    it('без явной версии — время сборки, каждая следующая сборка новее', async () => {
        const first = await writeManifest(dir);
        await new Promise((resolve) => setTimeout(resolve, 5));
        const second = await writeManifest(dir);
        expect(second.version).toBeGreaterThan(first.version);
    });
});
