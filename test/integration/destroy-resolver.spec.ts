import { ConnectionClosedError, DisconnectReason, WORKER_RUNNER_ERROR_MESSAGES } from '@worker-runner/core';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { each } from '../support/utils/each';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';
import { ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';

each(pickResolverFactories(), (mode, resolverFactory) =>
    describe(`${mode} destroy resolver:`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should resolve Runner after restarting Resolver', async () => {
            await resolver.destroy();
            await resolver.run();

            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);
            await expect(executableStubRunner.amount(17, 68)).resolves.toEqual(85);
        });

        test('should throw an error when destroying an already destroyed Resolver', async () => {
            await resolver.destroy();

            await expect(resolver.destroy()).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.ConnectionNotYetEstablished,
                }),
                disconnectReason: DisconnectReason.ConnectionNotYetEstablished,
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });

            // restoring
            await resolver.run();
        });

        test('should throw an error on resolving Runner after destroying Resolver', async () => {
            await resolver.destroy();

            await expect(resolver.resolve(ExecutableStubRunner)).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.ConnectionNotYetEstablished,
                }),
                disconnectReason: DisconnectReason.ConnectionNotYetEstablished,
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });

            // restoring
            await resolver.run();
        });
    }),
);

each(pickResolverFactories('Local'), (mode, factoryResolver) =>
    describe(`${mode} destroy resolver:`, () => {
        const resolver = factoryResolver();

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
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
    }),
);
