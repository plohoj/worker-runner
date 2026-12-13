import { buildPackage } from '../../tools/build-package.js';

await buildPackage({ packageName: 'promise', copyFiles: ['README.md'] });
