import { ConnectionClosedError, DisconnectReason, WORKER_RUNNER_ERROR_MESSAGES } from '@worker-runner/core';
import { aroundAll, describe, expect, test, vi } from 'vitest';
import { ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { getResolverCases } from '../support/utils/get-resolver-cases';

describe.for(getResolverCases())('$mode destroy resolver:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        await resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
    });

    test('should resolve Runner after restarting Resolver', async () => {
        await resolver.destroy();
        await resolver.run();

        const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
        await expect(executableStubRunner.amount(17, 68)).resolves.toEqual(85);
    });

    test('should throw an error when destroying an already destroyed Resolver', async () => {
        await resolver.destroy();

        await expect(resolver.destroy()).rejects.toBeErrorContaining(ConnectionClosedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                disconnectReason: DisconnectReason.ConnectionNotYetEstablished,
            }),
            disconnectReason: DisconnectReason.ConnectionNotYetEstablished,
        });

        // restoring
        await resolver.run();
    });

    test('should throw an error on resolving Runner after destroying Resolver', async () => {
        await resolver.destroy();

        await expect(resolver.resolve(ExecutableStubRunner)).rejects.toBeErrorContaining(ConnectionClosedError, {
            message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                disconnectReason: DisconnectReason.ConnectionNotYetEstablished,
            }),
            disconnectReason: DisconnectReason.ConnectionNotYetEstablished,
        });

        // restoring
        await resolver.run();
    });
});

describe.for(getResolverCases('Local'))('$mode destroy resolver:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
    });

    test('should destroy the Runner while destroying the Resolver', async () => {
        class DestroyStub {
            public destroy(): void {
                // Stub
            }
        }
        const destroySpy = vi.spyOn(DestroyStub.prototype, 'destroy');

        await resolver.resolve(DestroyStub);
        await resolver.destroy();

        expect(destroySpy).toHaveBeenCalled();

        // restoring
        resolver.run();
    });
});
