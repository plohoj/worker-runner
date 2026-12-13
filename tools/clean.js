import { rmSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/**
 * Removes the package `dist` directory (relative to the current working directory).
 *
 * Both `rollup` and `tsc` only write files: when a source file is deleted or renamed,
 * its previous output stays in `dist` and can end up in the published package.
 */
export function cleanDistribution() {
    rmSync('dist', { recursive: true, force: true });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    cleanDistribution();
}
