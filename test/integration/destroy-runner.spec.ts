import { ConnectionClosedError, DisconnectReason, RUNNER_ENVIRONMENT_CLIENT, RunnerDefinitionCollection, RunnerDestroyError, WORKER_RUNNER_ERROR_MESSAGES, WorkerRunnerUnexpectedError } from '@worker-runner/core';
import { aroundAll, describe, expect, test, vi } from 'vitest';
import { ErrorStubRunner } from '../fixtures/stubs/error-stub.runner';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { WithOtherInstanceStubRunner } from '../fixtures/stubs/with-other-instance-stub.runner';
import { getResolverCases } from '../support/utils/get-resolver-cases';

describe.for(getResolverCases())('$mode destroy runner:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        await resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
    });

    test('should destroy Runner', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        const destroyData = await executableStubRunner.destroy();

        expect(destroyData).toBe(undefined);
    });

    test('should throw an error that occurred during Runner destroying', async () => {
        const errorStubRunner = await resolver.resolve(ErrorStubRunner);

        const destroyPromise$ = errorStubRunner.destroy();

        await expect(destroyPromise$).rejects.toBeErrorContaining(RunnerDestroyError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.RUNNER_DESTROY_ERROR({
                token: RunnerDefinitionCollection.generateTokenForRunnerConstructor(ErrorStubRunner),
                runnerName: ErrorStubRunner.name,
            }),
            originalErrors: [expect.toBeErrorContaining(Error, {
                message: 'DESTROY_EXCEPTION',
            })],
        });
    });

    test('should throw an error when calling a method from a second level Runner via a first level Runner, when the second level Runner has already been destroyed', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
        const withOtherInstanceStubRunner = await resolver
            .resolve(WithOtherInstanceStubRunner, executableStubRunner);

        await executableStubRunner.destroy();

        await expect(withOtherInstanceStubRunner.getInstanceStage()).rejects.toBeErrorContaining(ConnectionClosedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                disconnectReason: DisconnectReason.RunnerDestroyed,
                token: EXECUTABLE_STUB_RUNNER_TOKEN,
                runnerName: ExecutableStubRunner.name,
            }),
            disconnectReason: DisconnectReason.RunnerDestroyed,
        });
    });

    test('should throw an error when destroying an already destroyed Runner', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        await executableStubRunner.destroy();

        await expect(executableStubRunner.destroy()).rejects.toBeErrorContaining(ConnectionClosedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                disconnectReason: DisconnectReason.RunnerDestroyed,
                token: EXECUTABLE_STUB_RUNNER_TOKEN,
                runnerName: ExecutableStubRunner.name,
            }),
            disconnectReason: DisconnectReason.RunnerDestroyed,
        });
    });

    test('should return a rejected Promise when destroying an already destroyed Runner environment directly', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        await executableStubRunner.destroy();

        const destroyPromise$ = executableStubRunner[RUNNER_ENVIRONMENT_CLIENT].destroy();

        expect(destroyPromise$).toBeInstanceOf(Promise);
        await expect(destroyPromise$).rejects.toBeErrorContaining(ConnectionClosedError, {
            disconnectReason: DisconnectReason.RunnerDestroyed,
        });
    });

    test('should reject disconnect while destroy is in progress', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        const destroyPromise$ = executableStubRunner.destroy();
        const disconnectPromise$ = executableStubRunner.disconnect();

        await expect(disconnectPromise$).rejects.toBeErrorContaining(WorkerRunnerUnexpectedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.ACTION_IN_PROGRESS({
                token: EXECUTABLE_STUB_RUNNER_TOKEN,
                runnerName: ExecutableStubRunner.name,
                requestedOperation: 'disconnect',
                pendingOperation: 'destroy',
            }),
        });
        await destroyPromise$;
    });

    test('should reject concurrent destroy calls', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        const destroyPromise$ = executableStubRunner.destroy();
        const repeatedDestroyPromise$ = executableStubRunner.destroy();

        await expect(repeatedDestroyPromise$).rejects.toBeErrorContaining(WorkerRunnerUnexpectedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.ACTION_IN_PROGRESS({
                token: EXECUTABLE_STUB_RUNNER_TOKEN,
                runnerName: ExecutableStubRunner.name,
                requestedOperation: 'destroy',
                pendingOperation: 'destroy',
            }),
        });
        await destroyPromise$;
    });
});

describe.for(getResolverCases('Local'))('$mode destroy runner:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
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
        expect(destroySpy).toHaveBeenCalledOnce();
    });
});
