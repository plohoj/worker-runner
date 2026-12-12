import { RunnerDefinitionCollection, WORKER_RUNNER_ERROR_MESSAGES, WorkerRunnerUnexpectedError } from '@worker-runner/core';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { each } from '../support/utils/each';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';

each(pickResolverFactories('Local'), (mode, resolverFactory) =>
    describe(`${mode} invalid method calls:`, () => {
        const resolver = resolverFactory();

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should keep the native TypeError when the method implementation is missing', async () => {
            class MissingImplementationRunner {
                public method(): string {
                    return 'RESULT';
                }
            }
            const resolvedRunner = await resolver.resolve(MissingImplementationRunner);
            // The proxy captures the Runner method surface on resolve,
            // so the implementation can be removed afterwards to emulate a missing method.
            Object.defineProperty(MissingImplementationRunner.prototype, 'method', { value: undefined });

            await expect(resolvedRunner.method()).rejects.toMatchObject({
                constructor: TypeError,
                name: TypeError.name,
                stack: expect.stringMatching(/.+/),
            });

            await resolvedRunner.destroy();
        });

        test('should report an invalid method call when the member becomes a function on the second access', async () => {
            class ChangingAccessorRunner {
                public method(): string {
                    return 'RESULT';
                }
            }
            const resolvedRunner = await resolver.resolve(ChangingAccessorRunner);
            let accessCount = 0;
            Object.defineProperty(ChangingAccessorRunner.prototype, 'method', {
                configurable: true,
                get() {
                    accessCount += 1;
                    return accessCount === 1 ? 'NOT_A_FUNCTION' : () => 'NOW_A_FUNCTION';
                },
            });

            await expect(resolvedRunner.method()).rejects.toMatchObject({
                constructor: WorkerRunnerUnexpectedError,
                name: WorkerRunnerUnexpectedError.name,
                message: WORKER_RUNNER_ERROR_MESSAGES.INVALID_METHOD_CALL({
                    token: RunnerDefinitionCollection.generateTokenForRunnerConstructor(ChangingAccessorRunner),
                    runnerName: ChangingAccessorRunner.name,
                    methodName: 'method',
                }),
            });

            await resolvedRunner.destroy();
        });
    }),
);
