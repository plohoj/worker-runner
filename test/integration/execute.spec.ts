import { ConnectionClosedError, DisconnectReason, ResolvedRunner, RunnerDataTransferError, RunnerExecuteError, WORKER_RUNNER_ERROR_MESSAGES } from '@worker-runner/core';
import { RunnerResolverLocal } from '@worker-runner/promise';
import { aroundAll, describe, expect, test, vi } from 'vitest';
import { runners } from '../fixtures/runner-list';
import { ErrorStubRunner } from '../fixtures/stubs/error-stub.runner';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { EXTENDED_STUB_RUNNER_TOKEN } from '../fixtures/stubs/extended-stub.runner';
import { WithLocalResolverStub } from '../fixtures/stubs/with-local-resolver-stub.runner';
import { WithOtherInstanceStubRunner } from '../fixtures/stubs/with-other-instance-stub.runner';
import { getApartResolverCases } from '../support/utils/get-apart-resolver-cases';
import { getResolverCases } from '../support/utils/get-resolver-cases';

describe.for(getResolverCases())('$mode execute:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        await resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
    });

    test('with arguments', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
        const result = await executableStubRunner.amount(17, 68);
        expect(result).toBe(85);
    });

    test('with Resolved Runner in arguments', async () => {
        const storageData = {
            id: 5326,
            type: 'STORAGE_DATA',
        };
        const executableStubRunner = await resolver
            .resolve(ExecutableStubRunner, storageData) as ResolvedRunner<
                ExecutableStubRunner<typeof storageData>>;
        const withOtherInstanceStubRunner = await resolver
            .resolve(WithOtherInstanceStubRunner) as ResolvedRunner<
                WithOtherInstanceStubRunner<typeof storageData>>;
        await expect(withOtherInstanceStubRunner.pullInstanceStage(executableStubRunner))
            .resolves.toEqual(storageData);
    });

    test('with Resolved Runner in arguments from another resolver', async () => {
        const storageData = {
            id: 5326,
            type: 'STORAGE_DATA',
        };
        const localResolver = new RunnerResolverLocal({ runners });
        localResolver.run();
        const executableStubRunner = await localResolver
            .resolve(ExecutableStubRunner, storageData) as ResolvedRunner<
                ExecutableStubRunner<typeof storageData>>;
        const withOtherInstanceStubRunner = await resolver
            .resolve(WithOtherInstanceStubRunner) as ResolvedRunner<
                WithOtherInstanceStubRunner<typeof storageData>>;
        await expect(withOtherInstanceStubRunner.pullInstanceStage(executableStubRunner))
            .resolves.toEqual(storageData);
        await localResolver.destroy();
    });

    test('should throw an error when the Resolved Runner that was passed as an argument was destroyed before method executing', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
        const withOtherInstanceStubRunner = await resolver.resolve(WithOtherInstanceStubRunner);

        await executableStubRunner.destroy();
        const request$ = withOtherInstanceStubRunner.pullInstanceStage(executableStubRunner);

        await expect(request$).rejects.toBeErrorContaining(RunnerDataTransferError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.DATA_TRANSFER_PREPARATION_ERROR(),
            originalErrors: [expect.toBeErrorContaining(ConnectionClosedError, {
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    runnerName: ExecutableStubRunner.name,
                }),
                disconnectReason: DisconnectReason.RunnerDestroyed,
            })],
        });
    });

    test('with promise', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
        await expect(executableStubRunner.delay(4)).resolves.toBeUndefined();
    });

    test('with exception', async () => {
        const errorStubRunner = await resolver.resolve(ErrorStubRunner);
        const exceptionError = 'METHOD_EXCEPTION';
        await expect(errorStubRunner.throwError(exceptionError)).rejects.toBeErrorContaining(RunnerExecuteError, {
            message: exceptionError,
        });
        // eslint-disable-next-line unicorn/prefer-await
        await errorStubRunner.destroy().catch(vi.fn().mockName('expected error during destroy'));
    });

    test('with stack trace exception', async () => {
        const errorStubRunner = await resolver.resolve(ErrorStubRunner);
        const exceptionError = 'METHOD_EXCEPTION';
        await expect(errorStubRunner.throwErrorTrace(exceptionError)).rejects.toBeErrorContaining(Error, {
            message: exceptionError,
            stack: expect.stringMatching(/throwErrorTrace/),
        });
        // eslint-disable-next-line unicorn/prefer-await
        await errorStubRunner.destroy().catch(vi.fn().mockName('expected error during destroy'));
    });

    test('with delay exceptions', async () => {
        const errorStubRunner = await resolver.resolve(ErrorStubRunner);
        const exceptionError = 'METHOD_EXCEPTION_DELAY';
        await expect(errorStubRunner.throwErrorInPromise(exceptionError, 4)).rejects.toBeErrorContaining(RunnerExecuteError, {
            message: exceptionError,
        });
        // eslint-disable-next-line unicorn/prefer-await
        await errorStubRunner.destroy().catch(vi.fn().mockName('expected error during destroy'));
    });

    test('with delay stack trace exceptions', async () => {
        const errorStubRunner = await resolver.resolve(ErrorStubRunner);
        const exceptionError = 'METHOD_EXCEPTION_DELAY';
        await expect(errorStubRunner.throwErrorTraceInPromise(exceptionError, 5)).rejects.toBeErrorContaining(Error, {
            message: exceptionError,
        });
        // eslint-disable-next-line unicorn/prefer-await
        await errorStubRunner.destroy().catch(vi.fn().mockName('expected error during destroy'));
    });

    test('should throw an error when executing a method for a Runner that has been destroyed', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        await executableStubRunner.destroy();

        await expect(executableStubRunner.amount(53, 95)).rejects.toBeErrorContaining(ConnectionClosedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                disconnectReason: DisconnectReason.RunnerDestroyed,
                token: EXECUTABLE_STUB_RUNNER_TOKEN,
                runnerName: ExecutableStubRunner.name,
            }),
            disconnectReason: DisconnectReason.RunnerDestroyed,
        });
    });

    test('soft initialized runner', async () => {
        const executableStubRunner = await resolver.resolve(EXTENDED_STUB_RUNNER_TOKEN);
        await expect(executableStubRunner.amount(2, 5)).resolves.toBe(7);
    });
});

describe.for(
    [
        ...getResolverCases('Worker'),
        ...getResolverCases('Iframe'),
        ...getResolverCases('Local', 'MessageChannel'),
    ],
)('$mode execute:', ({ resolverFactory }) => {
        const resolver = resolverFactory();

        aroundAll(async runSuite => {
            await resolver.run();
            try {
                await runSuite();
            } finally {
                await resolver.destroy();
            }
        });

        test('should throw an error when the Resolved Runner that was passed as an argument was destroyed during method execution', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            const withOtherInstanceStubRunner = await resolver.resolve(WithOtherInstanceStubRunner);

            const executeResponse$ = withOtherInstanceStubRunner.pullInstanceStage(executableStubRunner);
            await executableStubRunner.destroy();

            await expect(executeResponse$).rejects.toBeErrorContaining(ConnectionClosedError, {
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    runnerName: ExecutableStubRunner.name,
                }),
                disconnectReason: DisconnectReason.RunnerDestroyed,
            });
        });
    },
);

describe.for(getResolverCases('Local', 'Repeat'))('$mode execute:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
    });

    test('should throw an error when the Resolved Runner that was passed as an argument was destroyed during method execution', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
        const withOtherInstanceStubRunner = await resolver.resolve(WithOtherInstanceStubRunner);

        const executeResponse$ = withOtherInstanceStubRunner.pullInstanceStage(executableStubRunner);
        await executableStubRunner.destroy();

        await expect(executeResponse$).rejects.toBeErrorContaining(RunnerDataTransferError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.DATA_TRANSFER_PREPARATION_ERROR(),
            originalErrors: [expect.toBeErrorContaining(ConnectionClosedError, {
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    runnerName: ExecutableStubRunner.name,
                }),
                disconnectReason: DisconnectReason.RunnerDestroyed,
            })],
        });
    });
});

describe.for(getApartResolverCases())('$mode execute:', ({ resolverFactory }) => {
    test('with soft runner argument', async () => {
        const apartResolversManager = resolverFactory({
            clientConfig: {
                runners: [WithLocalResolverStub],
            },
            hostConfig: {
                runners: [
                    {
                        token: EXECUTABLE_STUB_RUNNER_TOKEN,
                        runner: ExecutableStubRunner,
                    },
                    WithLocalResolverStub,
                ],
            },
        });
        await apartResolversManager.run();
        const withLocalResolverStub = await apartResolversManager.client.resolve(WithLocalResolverStub);
        await withLocalResolverStub.run('');

        await expect(
            withLocalResolverStub.resolveExecutableRunnerWithMarkForTransfer()
        ).resolves.toBeDefined();

        // destroy
        await apartResolversManager.destroy();
    });
});
