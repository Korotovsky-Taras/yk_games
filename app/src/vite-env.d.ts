/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

// API десктоп-обёртки (desktop/preload.js); в браузере отсутствует
interface Window {
    desktop?: {
        update(): Promise<{ updated: boolean }>;
    };
}
