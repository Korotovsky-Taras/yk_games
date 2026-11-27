/// <reference types="vite/client" />

// API десктоп-обёртки (desktop/preload.cjs); в браузере отсутствует
interface Window {
    desktop?: {
        update(): Promise<{ updated: boolean }>;
        version(): Promise<number | undefined>;
    };
}

/** Версия игры из package.json */
declare const __APP_VERSION__: string;
