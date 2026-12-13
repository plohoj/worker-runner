import { buildPackage } from '../../tools/build-package.js';

await buildPackage({ packageName: 'rx', copyFiles: ['README.md'] });
