import { ConnectionClosedError, DisconnectReason, ResolvedRunner, RunnerDataTransferError, RunnerExecuteError, WORKER_RUNNER_ERROR_MESSAGES } from '@worker-runner/core';
import { RunnerResolverLocal } from '@worker-runner/promise';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { each } from '../support/utils/each';
import { pickApartResolverFactories } from '../support/utils/pick-apart-resolver-factories';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';
import { runners } from '../fixtures/runner-list';
import { ErrorStubRunner } from '../fixtures/stubs/error-stub.runner';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { EXTENDED_STUB_RUNNER_TOKEN } from '../fixtures/stubs/extended-stub.runner';
import { WithLocalResolverStub } from '../fixtures/stubs/with-local-resolver-stub.runner';
import { WithOtherInstanceStubRunner } from '../fixtures/stubs/with-other-instance-stub.runner';

each(pickResolverFactories(), (mode, resolverFactory) =>
    describe(`${mode} execute:`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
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

            await expect(request$).rejects.toMatchObject({
                constructor: RunnerDataTransferError,
                message: WORKER_RUNNER_ERROR_MESSAGES.DATA_TRANSFER_PREPARATION_ERROR(),
                name: RunnerDataTransferError.name,
                stack: expect.stringMatching(/.+/),
                originalErrors: [{
                    constructor: ConnectionClosedError,
                    message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                        disconnectReason: DisconnectReason.RunnerDestroyed,
                        token: EXECUTABLE_STUB_RUNNER_TOKEN,
                        runnerName: ExecutableStubRunner.name,
                    }),
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    name: ConnectionClosedError.name,
                    stack: expect.stringMatching(/.+/),
                }],
            });
        });

        test('with promise', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            await expect(executableStubRunner.delay(4)).resolves.toBeUndefined() 
        });

        test('with exception', async () => {
            const errorStubRunner = await resolver.resolve(ErrorStubRunner);
            const exceptionError = 'METHOD_EXCEPTION';
            await expect(errorStubRunner.throwError(exceptionError)).rejects.toMatchObject({
                constructor: RunnerExecuteError,
                message: exceptionError,
                name: RunnerExecuteError.name,
                stack: expect.stringMatching(/.+/),
            });
            // eslint-disable-next-line unicorn/prefer-await
            await errorStubRunner.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('with stack trace exception', async () => {
            const errorStubRunner = await resolver.resolve(ErrorStubRunner);
            const exceptionError = 'METHOD_EXCEPTION';
            await expect(errorStubRunner.throwErrorTrace(exceptionError)).rejects.toMatchObject({
                constructor: Error,
                message: exceptionError,
                name: Error.name,
                stack: expect.stringMatching(/throwErrorTrace/),
            });
            // eslint-disable-next-line unicorn/prefer-await
            await errorStubRunner.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('with delay exceptions', async () => {
            const errorStubRunner = await resolver.resolve(ErrorStubRunner);
            const exceptionError = 'METHOD_EXCEPTION_DELAY';
            await expect(errorStubRunner.throwErrorInPromise(exceptionError, 4)).rejects.toMatchObject({
            constructor: RunnerExecuteError,
                message: exceptionError,
                name: RunnerExecuteError.name,
                stack: expect.stringMatching(/.+/),
            });
            // eslint-disable-next-line unicorn/prefer-await
            await errorStubRunner.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('with delay stack trace exceptions', async () => {
            const errorStubRunner = await resolver.resolve(ErrorStubRunner);
            const exceptionError = 'METHOD_EXCEPTION_DELAY';
            await expect(errorStubRunner.throwErrorTraceInPromise(exceptionError, 5)).rejects.toMatchObject({
                constructor: Error,
                message: exceptionError,
                name: Error.name,
                stack: expect.stringMatching(/.+/),
            });
            // eslint-disable-next-line unicorn/prefer-await
            await errorStubRunner.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('should throw an error when executing a method for a Runner that has been destroyed', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

            await executableStubRunner.destroy();

            await expect(executableStubRunner.amount(53, 95)).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    runnerName: ExecutableStubRunner.name,
                }),
                disconnectReason: DisconnectReason.RunnerDestroyed,
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });
        });

        test('soft initialized runner', async () => {
            const executableStubRunner = await resolver.resolve(EXTENDED_STUB_RUNNER_TOKEN);
            await expect(executableStubRunner.amount(2, 5)).resolves.toBe(7);
        });
    }),
);

each({
    ...pickResolverFactories('Worker'),
    ...pickResolverFactories('Iframe'),
    ...pickResolverFactories('Local', 'MessageChannel')
}, (mode, resolverFactory) =>
    describe(`${mode} execute:`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should throw an error when the Resolved Runner that was passed as an argument was destroyed during method execution', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            const withOtherInstanceStubRunner = await resolver.resolve(WithOtherInstanceStubRunner);

            const executeResponse$ = withOtherInstanceStubRunner.pullInstanceStage(executableStubRunner);
            await executableStubRunner.destroy();

            await expect(executeResponse$).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    runnerName: ExecutableStubRunner.name,
                }),
                disconnectReason: DisconnectReason.RunnerDestroyed,
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });
        });
    }),
);

each(pickResolverFactories('Local', 'Repeat'), (mode, resolverFactory) =>
    describe(`${mode} execute:`, () => {
        const resolver = resolverFactory();

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should throw an error when the Resolved Runner that was passed as an argument was destroyed during method execution', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            const withOtherInstanceStubRunner = await resolver.resolve(WithOtherInstanceStubRunner);

            const executeResponse$ = withOtherInstanceStubRunner.pullInstanceStage(executableStubRunner);
            await executableStubRunner.destroy();

            await expect(executeResponse$).rejects.toMatchObject({
                constructor: RunnerDataTransferError,
                message: WORKER_RUNNER_ERROR_MESSAGES.DATA_TRANSFER_PREPARATION_ERROR(),
                name: RunnerDataTransferError.name,
                stack: expect.stringMatching(/.+/),
                originalErrors: [{
                    constructor: ConnectionClosedError,
                    message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                        disconnectReason: DisconnectReason.RunnerDestroyed,
                        token: EXECUTABLE_STUB_RUNNER_TOKEN,
                        runnerName: ExecutableStubRunner.name,
                    }),
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    name: ConnectionClosedError.name,
                    stack: expect.stringMatching(/.+/),
                }],
            });
        });
    }),
);

each(pickApartResolverFactories(), (mode, resolverFactory) => 
    describe(`${mode} execute:`, () => {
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
    }),
);
