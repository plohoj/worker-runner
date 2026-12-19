import { RunnerDefinitionCollection, WORKER_RUNNER_ERROR_MESSAGES, WorkerRunnerUnexpectedError } from '@worker-runner/core';
import { aroundAll, describe, expect, test } from 'vitest';
import { getResolverCases } from '../support/utils/get-resolver-cases';

describe.for(getResolverCases('Local'))('$mode invalid method calls:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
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

        await expect(resolvedRunner.method()).rejects.toBeErrorContaining(TypeError);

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

        await expect(resolvedRunner.method()).rejects.toBeErrorContaining(WorkerRunnerUnexpectedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.INVALID_METHOD_CALL({
                token: RunnerDefinitionCollection.generateTokenForRunnerConstructor(ChangingAccessorRunner),
                runnerName: ChangingAccessorRunner.name,
                methodName: 'method',
            }),
        });

        await resolvedRunner.destroy();
    });
});
