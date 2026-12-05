import { exec } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from "node:path";
import semver from 'semver';

const versionTypeArgument = process.argv.find(argument => /--type[ =].+/.test(argument));
const versionType = versionTypeArgument ? versionTypeArgument.replace(/--type[ =]/, '') : 'patch';

const mainPackageData = await getDataFromJsonFile('./package.json');

const newVersion = semver.inc(mainPackageData.version, versionType);
const dependencyVersion = newVersion.replace(new RegExp(String.raw`\.${semver.patch(newVersion)}$`), '.0');

const moduleNamesDirent = await readdir(path.resolve('packages'), {withFileTypes: true})
const moduleNames = moduleNamesDirent.filter(dirent => dirent.isDirectory()).map(dirent => dirent.name);

/**
 * @param {string} path 
 * @param {boolean} isExcludeUpdateDependencies
 * @returns {Promise<string>}
 */
async function updateVersion(path, isExcludeUpdateDependencies) {
    const packageData = await getDataFromJsonFile(path);
    packageData.version = newVersion;
    if (!isExcludeUpdateDependencies && 'dependencies' in packageData) {
        for (const dependency in packageData.dependencies) {
            if (dependency.includes('@worker-runner/')) {
                packageData.dependencies[dependency] = `^${dependencyVersion}`;
            }
        }
    }
    const modifiedPackageDataString = JSON.stringify(packageData, undefined, '  ') + '\n'
    await writeFile(path, modifiedPackageDataString, 'utf8');
    console.log(`${path}\t→\t ${newVersion}`);
}

/**
 * @param {string} path 
 * @returns {Promise<import('../package.json')>}
 */
async function getDataFromJsonFile(path) {
    const stringData =  await readFile(path, 'utf8');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return JSON.parse(stringData);
}

await Promise.all([
    updateVersion(`./package.json`),
    updateVersion(`./package-lock.json`, true),
    ... moduleNames.map(moduleName => 
        updateVersion(`./packages/${moduleName}/package.json`),
    ),
]);
await new Promise((resolve, reject) => {
    exec(`git commit -m "v${newVersion}" -a`,
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
        (error, stdout) => error ? reject(error) : resolve(stdout))
});
