// @vitest-environment node
import path from 'node:path';
import { resolveRequestPath } from '../updater.cjs';

describe('раздача файлов игры по app://local/yk_games/...', () => {
    const dir = path.join(path.sep, 'data', 'bundles', '200');
    const resolve = (pathname: string) => resolveRequestPath(dir, '/yk_games/', pathname);

    it('корень и папки отдают index.html', () => {
        expect(resolve('/yk_games/')).toBe(path.join(dir, 'index.html'));
        expect(resolve('/yk_games/sub/')).toBe(path.join(dir, 'sub', 'index.html'));
    });

    it('файлы внутри бандла', () => {
        expect(resolve('/yk_games/assets/index-abc.js')).toBe(path.join(dir, 'assets', 'index-abc.js'));
        expect(resolve('/yk_games/assets/%D0%BA.jpg')).toBe(path.join(dir, 'assets', 'к.jpg'));
    });

    it('за пределы бандла и вне /yk_games/ — нельзя', () => {
        expect(resolve('/yk_games/../../etc/passwd')).toBeNull();
        expect(resolve('/yk_games/%2e%2e/%2e%2e/secret')).toBeNull();
        expect(resolve('/other/index.html')).toBeNull();
    });
});
