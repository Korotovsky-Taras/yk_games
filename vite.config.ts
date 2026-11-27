/// <reference types="vitest" />
/// <reference types="vite/client" />

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig(({ command }) => {
    // Сайт публикуется на GitHub Pages в /yk_games/; десктоп раздаёт файлы под тем же путём
    const basePath = command === 'build' ? '/yk_games/' : './';

    return {
        base: basePath,
        define: {
            __APP_VERSION__: JSON.stringify(version),
        },
        resolve: {
            alias: { '~': fileURLToPath(new URL('./src', import.meta.url)) },
        },
        plugins: [
            tailwindcss(),
            react(),
        ],
        build: {
            outDir: 'dist',
            emptyOutDir: true,
            // Картинки игр не встраиваем в JS, чтобы обновление докачивало только изменившиеся файлы
            assetsInlineLimit: 0,
        },
        test: {
            globals: true,
            environment: 'jsdom',
            setupFiles: './src/test/setup.ts',
            include: ['src/**/*.test.{ts,tsx}', 'desktop/**/*.test.ts', 'scripts/**/*.test.ts'],
            css: true,
        },
    };
});
