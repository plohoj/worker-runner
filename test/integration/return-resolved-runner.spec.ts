import { ResolvedRunner } from '@worker-runner/core';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { each } from '../support/utils/each';
import { pickApartResolverFactories } from '../support/utils/pick-apart-resolver-factories';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { WithLocalResolverStub } from '../fixtures/stubs/with-local-resolver-stub.runner';

each(pickResolverFactories(), (mode, resolverFactory) =>
    describe(`${mode} return Resolved Runner:`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should return Resolved Runner as result from other Resolver', async () => {
            const storageData = {
                id: 4326,
                type: 'STORAGE_DATA',
            };
            const withLocalResolverStub = await resolver
                .resolve(WithLocalResolverStub) as ResolvedRunner<WithLocalResolverStub<typeof storageData>>;
            await withLocalResolverStub.run(storageData);

            const executableStubRunner = await withLocalResolverStub.resolveExecutableRunnerWithoutMarkForTransfer();

            await expect(executableStubRunner.getStage()).resolves.toEqual(storageData);
        });
    }),
);

each(pickResolverFactories('Local'), (mode, resolverFactory) =>
    describe(`${mode} return resolved runner:`, () => {
        const resolver = resolverFactory();

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('with mark for transfer and disconnect', async () => {
            const destroySpy = vi.spyOn(ExecutableStubRunner.prototype, 'destroy');
            const withLocalResolverStub = await resolver
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                .resolve(WithLocalResolverStub) as ResolvedRunner<WithLocalResolverStub<any>>;
            await withLocalResolverStub.run({});
            const executableStubRunner = await withLocalResolverStub.resolveExecutableRunnerWithMarkForTransfer();
            expect(destroySpy).not.toHaveBeenCalled();
            await executableStubRunner.disconnect();
            expect(destroySpy).toHaveBeenCalled();
        });

        test('without mark for transfer and disconnect', async () => {
            const destroySpy = vi.spyOn(ExecutableStubRunner.prototype, 'destroy');
            const withLocalResolverStub = await resolver
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                .resolve(WithLocalResolverStub) as ResolvedRunner<WithLocalResolverStub<any>>;
            await withLocalResolverStub.run({});
            const executableStubRunner = await withLocalResolverStub.resolveExecutableRunnerWithoutMarkForTransfer();
            expect(destroySpy).not.toHaveBeenCalled();
            await executableStubRunner.disconnect();
            expect(destroySpy).not.toHaveBeenCalled();
            await withLocalResolverStub.destroy();
            expect(destroySpy).toHaveBeenCalled();
        });
    }),
);

each(pickApartResolverFactories(), (mode, resolverFactory) => 
    describe(`${mode} return resolved runner:`, () => {
        test('without Client configuration', async () => {
            const apartResolversManager = resolverFactory({
                hostConfig: {
                    runners: [
                        WithLocalResolverStub,
                        {
                            token: EXECUTABLE_STUB_RUNNER_TOKEN,
                            runner: ExecutableStubRunner,
                        }
                    ],
                },
            });
            await apartResolversManager.run();
            const withLocalResolverStub = await apartResolversManager.client.resolve(WithLocalResolverStub);
            await withLocalResolverStub.run({});

            await expect(withLocalResolverStub.resolveExecutableRunnerWithMarkForTransfer())
                .resolves.toBeDefined();

            // destroy
            await apartResolversManager.destroy();
        });

        test('without Client and Host configuration', async () => {
            const apartResolversManager = resolverFactory({
                hostConfig: {
                    runners: [WithLocalResolverStub],
                },
            });
            await apartResolversManager.run();
            const withLocalResolverStub = await apartResolversManager.client.resolve(WithLocalResolverStub);
            await withLocalResolverStub.run({});

            await expect(withLocalResolverStub.resolveExecutableRunnerWithMarkForTransfer())
                .resolves.toBeDefined();

            // destroy
            await apartResolversManager.destroy();
        });
    }),
);
