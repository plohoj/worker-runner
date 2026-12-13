import { execFileSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { rollup } from 'rollup';
import dtsPlugin from 'rollup-plugin-dts';
import typescriptPlugin from 'rollup-plugin-typescript2';

import { cleanDistribution } from './clean.js';

/**
 * External dependencies and their UMD globals, shared by the JS and the
 * declaration passes.
 *
 * @type {import('rollup').GlobalsOption}
 */
const externalLibs = {
    'rxjs': 'rxjs',
    'tslib': 'tslib',

    'rxjs/operators': 'rxjs.operators',
    '@worker-runner/core': 'WorkerRunnerCore',
    '@worker-runner/promise': 'WorkerRunnerPromise',
    '@worker-runner/rx': 'WorkerRunnerRx',
};

const external = Object.keys(externalLibs);

const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const tscCli = path.join(repoRoot, 'node_modules', 'typescript', 'bin', 'tsc');

/**
 * The JS pass reuses `tsconfig.build.json`: clear `paths` and exclude the build
 * script and specs, so dependents type-check against the published declaration
 * entry (the same view `tsc` uses for the declaration pass) and do not pull the
 * other packages' sources into the program.
 */
const typescript = typescriptPlugin({
    tsconfig: './tsconfig.build.json',
    tsconfigOverride: {
        compilerOptions: {
            declaration: false,
            declarationMap: false,
            emitDeclarationOnly: false,
        },
    },
});

/**
 * @param {string} packageName
 */
function moduleFormats(packageName) {
    return [
        { format: 'esm', file: `./dist/esm/worker-runner-${packageName}.js` },
        { format: 'cjs', file: `./dist/cjs/worker-runner-${packageName}.cjs` },
        { format: 'umd', file: `./dist/umd/worker-runner-${packageName}.js` },
    ];
}

/**
 * Builds the package in the current working directory: removes `dist`, copies the
 * files that are shared between packages, bundles ESM/CJS/UMD, emits declarations
 * with `tsc`, and bundles them into `dist/index.d.ts` plus `dist/index.d.cts`.
 *
 * @param {object} config
 * @param {string} config.packageName
 * @param {string[]} [config.copyFiles] repository-relative files copied into the package root, e.g. the shared README
 */
export async function buildPackage({ packageName, copyFiles = [] }) {
    cleanDistribution();
    for (const source of copyFiles) {
        copyFileSync(path.join(repoRoot, source), path.basename(source));
    }

    const bundle = await rollup({
        input: './index.ts',
        external,
        plugins: [typescript],
    });
    try {
        for (const { format, file } of moduleFormats(packageName)) {
            await bundle.write({
                name: `@worker-runner/${packageName}`,
                globals: externalLibs,
                sourcemap: true,
                exports: 'named',
                format,
                file,
            });
        }
    } finally {
        await bundle.close();
    }

    execFileSync(process.execPath, [tscCli, '-p', 'tsconfig.build.json'], { stdio: 'inherit' });

    const typesBundle = await rollup({
        input: './dist/types/index.d.ts',
        external,
        plugins: [dtsPlugin()],
    });
    try {
        for (const file of ['./dist/index.d.ts', './dist/index.d.cts']) {
            await typesBundle.write({ format: 'es', sourcemap: true, file });
        }
    } finally {
        await typesBundle.close();
    }
}
