import { ConnectionClosedError, DisconnectReason, ResolvedRunner, RUNNER_ENVIRONMENT_CLIENT, WORKER_RUNNER_ERROR_MESSAGES, WorkerRunnerUnexpectedError } from '@worker-runner/core';
import { aroundAll, describe, expect, test, vi } from 'vitest';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { WithOtherInstanceStubRunner } from '../fixtures/stubs/with-other-instance-stub.runner';
import { getResolverCases } from '../support/utils/get-resolver-cases';

describe.for(getResolverCases())('$mode disconnect runner', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        await resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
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

        await expect(executableStubRunner.disconnect()).rejects.toBeErrorContaining(ConnectionClosedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                disconnectReason: DisconnectReason.RunnerDisconnected,
                token: EXECUTABLE_STUB_RUNNER_TOKEN,
                runnerName: ExecutableStubRunner.name,
            }),
            disconnectReason: DisconnectReason.RunnerDisconnected,
        });
    });

    test('should throw a disconnect error after destroying', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        await executableStubRunner.destroy();

        await expect(executableStubRunner.disconnect()).rejects.toBeErrorContaining(ConnectionClosedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                disconnectReason: DisconnectReason.RunnerDestroyed,
                token: EXECUTABLE_STUB_RUNNER_TOKEN,
                runnerName: ExecutableStubRunner.name,
            }),
            disconnectReason: DisconnectReason.RunnerDestroyed,
        });
    });

    test('should return a rejected Promise when disconnecting an already disconnected Runner environment directly', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        await executableStubRunner.disconnect();

        const disconnectPromise$ = executableStubRunner[RUNNER_ENVIRONMENT_CLIENT].disconnect();

        expect(disconnectPromise$).toBeInstanceOf(Promise);
        await expect(disconnectPromise$).rejects.toBeErrorContaining(ConnectionClosedError, {
            disconnectReason: DisconnectReason.RunnerDisconnected,
        });
    });

    test('should reject destroy while disconnect is in progress', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        const disconnectPromise$ = executableStubRunner.disconnect();
        const destroyPromise$ = executableStubRunner.destroy();

        await expect(destroyPromise$).rejects.toBeErrorContaining(WorkerRunnerUnexpectedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.ACTION_IN_PROGRESS({
                token: EXECUTABLE_STUB_RUNNER_TOKEN,
                runnerName: ExecutableStubRunner.name,
                requestedOperation: 'destroy',
                pendingOperation: 'disconnect',
            }),
        });
        await disconnectPromise$;
    });

    test('should reject concurrent disconnect calls', async () => {
        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

        const disconnectPromise$ = executableStubRunner.disconnect();
        const repeatedDisconnectPromise$ = executableStubRunner.disconnect();

        await expect(repeatedDisconnectPromise$).rejects.toBeErrorContaining(WorkerRunnerUnexpectedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.ACTION_IN_PROGRESS({
                token: EXECUTABLE_STUB_RUNNER_TOKEN,
                runnerName: ExecutableStubRunner.name,
                requestedOperation: 'disconnect',
                pendingOperation: 'disconnect',
            }),
        });
        await disconnectPromise$;
    });
});

describe.for(getResolverCases('Local'))('$mode disconnect runner:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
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
        expect(destroySpy).toHaveBeenCalledOnce();
    });
});
