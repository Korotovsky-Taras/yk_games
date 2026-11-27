import type { BundleManifest } from '../desktop/updater.cjs';

export function writeManifest(dir: string, version?: number): Promise<BundleManifest>;
