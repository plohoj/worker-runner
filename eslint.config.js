import eslintPluginComments from "@eslint-community/eslint-plugin-eslint-comments/configs";
import eslintJs from "@eslint/js";
import eslintPluginESx from "eslint-plugin-es-x";
import eslintPluginImport from 'eslint-plugin-import';
import eslintPluginPromise from 'eslint-plugin-promise';
import eslintPluginRxjsX from 'eslint-plugin-rxjs-x';
import eslintPluginUnicorn from 'eslint-plugin-unicorn';
import { defineConfig } from 'eslint/config';
import globals from "globals";
import { readdirSync } from 'node:fs';
import path from 'node:path';
import tseslint from 'typescript-eslint';

const modulesDirent = readdirSync(path.resolve(import.meta.dirname, 'packages'), {withFileTypes: true});
const modules = modulesDirent.filter(dirent => dirent.isDirectory()).map(dirent => dirent.name);

export default defineConfig(
    eslintJs.configs.recommended,
    // eslint-disable-next-line import/no-named-as-default-member
    tseslint.configs.recommended,
    // eslint-disable-next-line import/no-named-as-default-member
    tseslint.configs.recommendedTypeChecked,
    eslintPluginComments.recommended,
    eslintPluginUnicorn.configs.recommended,
    // eslint-disable-next-line @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-member-access
    eslintPluginPromise.configs['flat/recommended'],
    eslintPluginImport.flatConfigs.warnings,
    eslintPluginImport.flatConfigs.typescript,
    eslintPluginRxjsX.configs.recommended,
    {ignores: ["**/node_modules", "**/dist/", "**/coverage/"]},
    {
        plugins: {
            "es-x": eslintPluginESx,
        },
        languageOptions: {
            ecmaVersion: 5,
            sourceType: "script",

            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        settings: {
            "import/resolver": {
                typescript: true,
            },
        },
        rules: {
            "eol-last": "warn",

            // #region plugin:typescript-eslint
            "@typescript-eslint/member-ordering": "off",
            "@typescript-eslint/no-restricted-types": ["error", {
                types: {
                    Symbol: "Don't use Symbol because it causes bugs in IE11",
                },
            }],
            "@typescript-eslint/no-unused-vars": ["error", {
                args: "after-used",
            }],
            "@typescript-eslint/no-non-null-assertion": "warn",
            "@typescript-eslint/no-empty-function": "warn",
            "@typescript-eslint/no-redundant-type-constituents": "off",
            // #endregion

            // #region plugin:import
            "import/order": ["warn", {
                "groups": [
                    [
                        "builtin",
                        "external"
                    ],
                    "parent",
                    "sibling",
                    "index"
                ]
            }],
            "import/no-restricted-paths": ["error", {
                basePath: "./",
                zones: [
                    ...modules.flatMap(moduleI => modules
                        .filter(moduleJ => moduleI != moduleJ)
                        .map(moduleJ => ({
                            from: `./packages/${moduleI}/*/**/*`,
                            target: `./packages/${moduleJ}/**/*`,
                            message: 'Forbidden to import using a path deep onto another package'
                        })),
                    ),
                    ...modules.map(module => ({
                        from: `./packages/${module}/*/**/*`,
                        target: `./test/**/*`,
                        message: 'Forbidden to import into tests using a path deep onto another package'
                    })),
                    ...modules.map(module => ({
                        from: `./packages/${module}/index.ts`,
                        target: `./packages/${module}/**/*`,
                        message: 'Forbidden to import from the index file of the current package'
                    })),
                ],
            }],
            // #endregion

            // #region plugin:unicorn
            "unicorn/name-replacements": ["error", {
                allowList: {
                    args: true,
                },
            }],
            "unicorn/switch-case-braces": ["warn", "avoid"],
            "unicorn/single-line-block-comment-style": "off",
            'unicorn/no-non-function-verb-prefix': ["error", {
                ignore: ['destroy'],
            }],
            "unicorn/consistent-class-member-order": "off",
            // #region Too modern yet
            "unicorn/prefer-iterator-to-array": "off",
            "unicorn/no-array-sort": "off",
            'unicorn/prefer-early-return': ['error', {
                maximumStatements: 3,
            }],
            'unicorn/prefer-continue': ['error', {
                maximumStatements: 3,
            }],
            'unicorn/consistent-compound-words': ['error', {
                allowList: {
                    IPreparedForSendRunnerDataBase: true,
                },
            }],
            // #endregion
            // #endregion

            // plugin:es
            "es-x/no-symbol": "error",

            // plugin:eslint-comments
            "@eslint-community/eslint-comments/no-unused-disable": "warn",

            // Banned imports
            "no-restricted-imports": ["error", {
                patterns: ["@worker-runner/*/**/*", "rxjs/Rx", "test/"],
            }],
        },
    }, {
        files: ["**/*.spec.ts", "test/**/*.ts"],
        rules: {
            "unicorn/max-nested-calls": ["error", {"max": 5}],
            "@typescript-eslint/no-unsafe-assignment": "off",
        },
    }, {
        files: ["*.js", "tools/*.js"],
        languageOptions: {
            globals: { ...globals.node }
        },
    }, {
        files: ["*.cjs"],
        languageOptions: {
            globals: { ...globals.node },
        },
        rules: {
            "@typescript-eslint/no-require-imports": "off",
        },
    },
);
