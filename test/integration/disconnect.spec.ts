import { ConnectionClosedError, DisconnectReason, ResolvedRunner, RUNNER_ENVIRONMENT_CLIENT, WORKER_RUNNER_ERROR_MESSAGES } from '@worker-runner/core';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { each } from '../support/utils/each';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { WithOtherInstanceStubRunner } from '../fixtures/stubs/with-other-instance-stub.runner';

each(pickResolverFactories(), (mode, resolverFactory) =>
    describe(`${mode} disconnect runner`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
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
                .resolve(WithOtherInstanceStubRunner, executableStubRunner) as ResolvedRunner<
                    WithOtherInstanceStubRunner<typeof storageData>>;

            await executableStubRunner.disconnect();

            await expect(withOtherInstanceStubRunner.getInstanceStage()).resolves.toEqual(storageData);
        });

        test('should throw an error when disconnecting after disconnecting', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

            await executableStubRunner.disconnect();

            await expect(executableStubRunner.disconnect()).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.RunnerDisconnected,
                    token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    runnerName: ExecutableStubRunner.name,
                }),
                disconnectReason: DisconnectReason.RunnerDisconnected,
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });
        });

        test('should throw a disconnect error after destroying', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

            await executableStubRunner.destroy();

            await expect(executableStubRunner.disconnect()).rejects.toMatchObject({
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

        test('should return a rejected Promise when disconnecting an already disconnected Runner environment directly', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

            await executableStubRunner.disconnect();

            const disconnectPromise$ = executableStubRunner[RUNNER_ENVIRONMENT_CLIENT].disconnect();

            expect(disconnectPromise$).toBeInstanceOf(Promise);
            await expect(disconnectPromise$).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                disconnectReason: DisconnectReason.RunnerDisconnected,
            });
        });
    }),
);

each(pickResolverFactories('Local'), (mode, resolverFactory) =>
    describe(`${mode} disconnect runner:`, () => {
        const resolver = resolverFactory();

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should not destroy a previously obtained additional Runner during disconnecting the main Runner', async () => {
            const destroySpy = vi.spyOn(ExecutableStubRunner.prototype, 'destroy');

            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            const withOtherInstanceStubRunner = await resolver
                .resolve(WithOtherInstanceStubRunner, executableStubRunner);

            expect(destroySpy).not.toHaveBeenCalled();
            await withOtherInstanceStubRunner.disconnect();
            expect(destroySpy).not.toHaveBeenCalled();
        });

        test('should destroy a previously obtained additional Resolved Runner when additional Runner was mark for transfer during disconnecting the main Runner', async () => {
            const destroySpy = vi.spyOn(ExecutableStubRunner.prototype, 'destroy');

            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            const withOtherInstanceStubRunner = await resolver
                .resolve(WithOtherInstanceStubRunner, executableStubRunner.markForTransfer());

            expect(destroySpy).not.toHaveBeenCalled();
            await withOtherInstanceStubRunner.disconnect();
            expect(destroySpy).calledOnceWith();
        });
    }),
);
