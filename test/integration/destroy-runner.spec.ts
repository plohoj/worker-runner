import { ConnectionClosedError, DisconnectReason, RUNNER_ENVIRONMENT_CLIENT, RunnerDefinitionCollection, RunnerDestroyError, WORKER_RUNNER_ERROR_MESSAGES } from '@worker-runner/core';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { each } from '../support/utils/each';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';
import { ErrorStubRunner } from '../fixtures/stubs/error-stub.runner';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { WithOtherInstanceStubRunner } from '../fixtures/stubs/with-other-instance-stub.runner';

each(pickResolverFactories(), (mode, resolverFactory) =>
    describe(`${mode} destroy runner:`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should destroy Runner', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

            const destroyData = await executableStubRunner.destroy();

            expect(destroyData).toBe(undefined);
        });

        test('should throw an error that occurred during Runner destroying', async () => {
            const errorStubRunner = await resolver.resolve(ErrorStubRunner);

            const destroyPromise$ = errorStubRunner.destroy();

            await expect(destroyPromise$).rejects.toMatchObject({
                constructor: RunnerDestroyError,
                message: WORKER_RUNNER_ERROR_MESSAGES.RUNNER_DESTROY_ERROR({
                    token: RunnerDefinitionCollection.generateTokenForRunnerConstructor(ErrorStubRunner),
                    runnerName: ErrorStubRunner.name,
                }),
                stack: expect.stringMatching(/.+/),
                originalErrors: [{
                    constructor: Error,
                    message: 'DESTROY_EXCEPTION',
                    name: Error.name,
                    stack: expect.stringMatching(/.+/),
                }],
            });
        });

        test('should throw an error when calling a method from a second level Runner via a first level Runner, when the second level Runner has already been destroyed', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            const withOtherInstanceStubRunner = await resolver
                .resolve(WithOtherInstanceStubRunner, executableStubRunner);

            await executableStubRunner.destroy();

            await expect(withOtherInstanceStubRunner.getInstanceStage()).rejects.toMatchObject({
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

        test('should throw an error when destroying an already destroyed Runner', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

            await executableStubRunner.destroy();

            await expect(executableStubRunner.destroy()).rejects.toMatchObject({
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

        test('should return a rejected Promise when destroying an already destroyed Runner environment directly', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

            await executableStubRunner.destroy();

            const destroyPromise$ = executableStubRunner[RUNNER_ENVIRONMENT_CLIENT].destroy();

            expect(destroyPromise$).toBeInstanceOf(Promise);
            await expect(destroyPromise$).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                disconnectReason: DisconnectReason.RunnerDestroyed,
            });
        });
    }),
);

each(pickResolverFactories('Local'), (mode, resolverFactory) =>
    describe(`${mode} destroy runner:`, () => {
        const resolver = resolverFactory();

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should call the overridden destroy method during destroying of the Runner ', async () => {
            class DestroyableRunner {
                public destroy(): void {
                    // stub
                }
            }
            const destroySpy = vi.spyOn(DestroyableRunner.prototype, 'destroy');
            const destroyableRunner = await resolver.resolve(DestroyableRunner);

            await destroyableRunner.destroy();

            expect(destroySpy).toHaveBeenCalled();
        });
        
        test('should not destroy a previously obtained additional Runner during destroying the main Runner', async () => {
            const destroySpy = vi.spyOn(ExecutableStubRunner.prototype, 'destroy');

            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            const withOtherInstanceStubRunner = await resolver
                .resolve(WithOtherInstanceStubRunner, executableStubRunner);

            expect(destroySpy).not.toHaveBeenCalled();
            await withOtherInstanceStubRunner.destroy();
            expect(destroySpy).not.toHaveBeenCalled();
        });

        test('should destroy a previously obtained additional Resolved Runner when additional Runner was mark for transfer during destroying the main Runner', async () => {
            const destroySpy = vi.spyOn(ExecutableStubRunner.prototype, 'destroy');

            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            const withOtherInstanceStubRunner = await resolver
                .resolve(WithOtherInstanceStubRunner, executableStubRunner.markForTransfer());

            expect(destroySpy).not.toHaveBeenCalled();
            await withOtherInstanceStubRunner.destroy();
            expect(destroySpy).calledOnceWith();
        });
    }),
);
