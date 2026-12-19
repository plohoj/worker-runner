import { ResolvedRunner } from '@worker-runner/core';
import { aroundAll, describe, expect, test, vi } from 'vitest';
import { getApartResolverCases } from '../support/utils/get-apart-resolver-cases';
import { getResolverCases } from '../support/utils/get-resolver-cases';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { WithLocalResolverStub } from '../fixtures/stubs/with-local-resolver-stub.runner';

describe.for(getResolverCases())('$mode return Resolved Runner:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        await resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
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
});

describe.for(getResolverCases('Local'))('$mode return resolved runner:', ({ resolverFactory }) => {
    const resolver = resolverFactory();

    aroundAll(async runSuite => {
        resolver.run();
        try {
            await runSuite();
        } finally {
            await resolver.destroy();
        }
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
});

describe.for(getApartResolverCases())('$mode return resolved runner:', ({ resolverFactory }) => {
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
});
