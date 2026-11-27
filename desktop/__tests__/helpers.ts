import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer, Server } from 'node:http';
import { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { writeManifest } from '../../scripts/bundle-manifest.mjs';

// Общие помощники для тестов обновления: временные бандлы и «GitHub Pages» на локальном HTTP-сервере

export async function makeTempDir(prefix = 'yk-games-test-') {
    return mkdtemp(path.join(os.tmpdir(), prefix));
}

/** Создаёт папку игры с файлами и bundle.json — так же, как это делает npm run build */
export async function makeBundle(dir: string, files: Record<string, string | Buffer>, version: number) {
    await rm(dir, { recursive: true, force: true });
    for (const [file, content] of Object.entries(files)) {
        const target = path.join(dir, file);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, content);
    }
    return writeManifest(dir, version);
}

/** Все файлы папки (кроме bundle.json) с содержимым — для сравнения бандлов */
export async function readTree(dir: string): Promise<Record<string, string>> {
    const result: Record<string, string> = {};
    const entries = await readdir(dir, { recursive: true, withFileTypes: true });
    for (const entry of entries) {
        if (!entry.isFile()) continue;
        const relative = path.relative(dir, path.join(entry.parentPath, entry.name)).split(path.sep).join('/');
        if (relative !== 'bundle.json') result[relative] = (await readFile(path.join(dir, relative))).toString('utf8');
    }
    return result;
}

type Fault = (file: string) => { status?: number; body?: string; destroy?: boolean } | undefined;

/**
 * HTTP-сервер, раздающий папку root по адресу /yk_games/... как GitHub Pages.
 * requests — какие файлы запрашивались; fault — подмена ответа для отдельных файлов.
 */
export async function startPagesServer(root: string) {
    const requests: string[] = [];
    let fault: Fault = () => undefined;

    const server: Server = createServer(async (request, response) => {
        const { pathname } = new URL(request.url ?? '/', 'http://localhost');
        const file = decodeURIComponent(pathname.replace(/^\/yk_games\//, ''));
        requests.push(file);

        const override = fault(file);
        if (override?.destroy) {
            response.socket?.destroy();
            return;
        }
        if (override) {
            response.writeHead(override.status ?? 200);
            response.end(override.body ?? '');
            return;
        }

        try {
            const data = await readFile(path.join(root, file));
            response.writeHead(200);
            response.end(data);
        } catch {
            response.writeHead(404);
            response.end('Not found');
        }
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;

    return {
        url: `http://127.0.0.1:${port}/yk_games/`,
        requests,
        setFault(next: Fault) {
            fault = next;
        },
        close: () => new Promise<void>((resolve) => server.close(() => resolve())),
    };
}
