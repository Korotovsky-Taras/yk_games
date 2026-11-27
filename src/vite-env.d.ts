/// <reference types="vite/client" />

// API десктоп-обёртки (desktop/preload.cjs); в браузере отсутствует
interface Window {
    desktop?: {
        update(): Promise<{ updated: boolean }>;
        version(): Promise<number | undefined>;
        /** Нет в установках 1.0.0, которые обновились до новой игры */
        quit?(): Promise<void>;
    };
}

/** Версия игры из package.json */
declare const __APP_VERSION__: string;
