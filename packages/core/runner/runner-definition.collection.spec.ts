import { describe, expect, test } from 'vitest';
import { WORKER_RUNNER_ERROR_MESSAGES } from '../errors/error-message';
import { RunnerNotFound } from '../errors/runner-errors';
import { RunnerDefinitionCollection } from './runner-definition.collection';

const specialTokens = ['toString', 'valueOf', 'hasOwnProperty', 'constructor', '__proto__'];

describe('RunnerDefinitionCollection special tokens:', () => {
    test.for(specialTokens)('should not treat an inherited property as a defined token: %s', token => {
        const collection = new RunnerDefinitionCollection({ runners: [] });
        const expectedMessage = WORKER_RUNNER_ERROR_MESSAGES.CONSTRUCTOR_NOT_FOUND({ token });

        expect(collection.hasToken(token)).toBe(false);
        expect(collection.getRunnerConstructorSoft(token)).toBeUndefined();
        expect(() => collection.getRunnerConstructor(token))
            .toThrow(expect.toBeErrorContaining(RunnerNotFound, { message: expectedMessage }));
        expect(() => collection.getRunnerControllerConstructor(token))
            .toThrow(expect.toBeErrorContaining(RunnerNotFound, { message: expectedMessage }));
    });

    test.for(specialTokens)('should store a Runner under a special token: %s', token => {
        class SpecialTokenRunner {}

        const collection: RunnerDefinitionCollection = new RunnerDefinitionCollection({ runners: [] });

        collection.defineRunnerConstructor(token, SpecialTokenRunner);

        expect(collection.hasToken(token)).toBe(true);
        expect(collection.getRunnerConstructor(token)).toBe(SpecialTokenRunner);
        expect(collection.getRunnerConstructorSoft(token)).toBe(SpecialTokenRunner);
        expect(collection.getRunnerControllerConstructor(token)).toBeDefined();
        expect(collection.getRunnerToken(SpecialTokenRunner)).toBe(token);
        expect(collection.getRunnerMethodsNames(token)).toEqual([]);
    });

    test('should accept special tokens in the Runner configuration', () => {
        class ConfiguredRunner {
            public method(): void {
                // stub
            }
        }

        const collection = new RunnerDefinitionCollection({
            runners: [{
                token: 'toString',
                runner: ConfiguredRunner,
            }],
        });

        expect(collection.getRunnerConstructor('toString')).toBe(ConfiguredRunner);
        expect(collection.getRunnerMethodsNames('toString')).toEqual(['method']);
        expect(collection.hasToken('constructor')).toBe(false);
        expect(collection.getRunnerConstructorSoft('constructor')).toBeUndefined();
    });
});
