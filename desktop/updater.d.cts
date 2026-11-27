// Типы для desktop/updater.cjs (используются в тестах)

export type BundleFile = { path: string; size?: number; sha256: string };
export type BundleManifest = { version: number; files: BundleFile[] };
export type Bundle = { dir: string; manifest: BundleManifest };

export type Updater = {
    findNewestBundle(): Promise<Bundle>;
    removeOldBundles(keep: Bundle): Promise<void>;
    downloadUpdate(): Promise<Bundle>;
};

export function createUpdater(options: {
    bundledDir: string;
    bundlesDir: string;
    remoteUrl: string;
    fetch: (url: string) => Promise<Response>;
    log?: (...args: unknown[]) => void;
}): Updater;

export function readBundle(dir: string): Promise<Bundle | null>;
export function resolveRequestPath(bundleDir: string, basePath: string, pathname: string): string | null;
export function sha256(data: Buffer | string): string;
export const MANIFEST: string;
