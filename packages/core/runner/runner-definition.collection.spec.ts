import { describe, expect, test } from 'vitest';
import { WORKER_RUNNER_ERROR_MESSAGES } from '../errors/error-message';
import { RunnerNotFound } from '../errors/runner-errors';
import { RunnerDefinitionCollection } from './runner-definition.collection';

const specialTokens = ['toString', 'valueOf', 'hasOwnProperty', 'constructor', '__proto__'];

// TODO Think about the general approach of error checking
function expectRunnerNotFound(callback: () => unknown, message: string): void {
    let thrownError: unknown;
    try {
        callback();
    } catch (error) {
        thrownError = error;
    }
    expect(thrownError).toBeInstanceOf(RunnerNotFound);
    expect(thrownError).toMatchObject({
        name: RunnerNotFound.name,
        message,
    });
}

describe('RunnerDefinitionCollection special tokens:', () => {
    for (const token of specialTokens) {
        test(`should not treat an inherited property as a defined token: ${token}`, () => {
            const collection = new RunnerDefinitionCollection({ runners: [] });
            const expectedMessage = WORKER_RUNNER_ERROR_MESSAGES.CONSTRUCTOR_NOT_FOUND({ token });

            expect(collection.hasToken(token)).toBe(false);
            expect(collection.getRunnerConstructorSoft(token)).toBeUndefined();
            expectRunnerNotFound(() => collection.getRunnerConstructor(token), expectedMessage);
            expectRunnerNotFound(() => collection.getRunnerControllerConstructor(token), expectedMessage);
        });

        test(`should store a Runner under a special token: ${token}`, () => {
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
    }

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
