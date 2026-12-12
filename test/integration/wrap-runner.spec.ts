import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { each } from '../support/utils/each';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';
import { ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { WithOtherInstanceStubRunner } from '../fixtures/stubs/with-other-instance-stub.runner';

each(pickResolverFactories('Local'), (mode, resolverFactory) =>
    describe(`${mode} wrap runner:`, () => {
        const resolver = resolverFactory();

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should destroy the wrapped Runner argument for the wrapped Runner only once after disconnecting all links', async () => {
            const storageData = {
                id: 5326,
                type: 'STORAGE_DATA',
            };
            const destroySpy = vi.spyOn(ExecutableStubRunner.prototype, 'destroy');
            const executableStubRunner = new ExecutableStubRunner(storageData);
            const resolvedExecutableStubRunner = resolver.wrapRunner(executableStubRunner);
            const withOtherInstanceResolverStub = new WithOtherInstanceStubRunner<typeof storageData>();
            const resolvedWithOtherInstanceResolverStub = resolver.wrapRunner(withOtherInstanceResolverStub);

            await expect(resolvedWithOtherInstanceResolverStub.pullInstanceStage(resolvedExecutableStubRunner))
                .resolves.toEqual(storageData);

            expect(destroySpy).not.toHaveBeenCalled();
            await resolvedWithOtherInstanceResolverStub.destroy();
            expect(destroySpy).not.toHaveBeenCalled();
            await resolvedExecutableStubRunner.disconnect();
            expect(destroySpy).calledOnceWith();
        });

        test('should destroy the wrapped Runner argument for the wrapped Runner only once after destroy original Runner', async () => {
            const storageData = {
                id: 5326,
                type: 'STORAGE_DATA',
            };
            const destroySpy = vi.spyOn(ExecutableStubRunner.prototype, 'destroy');
            const executableStubRunner = new ExecutableStubRunner(storageData);
            const resolvedExecutableStubRunner = resolver.wrapRunner(executableStubRunner);
            const withOtherInstanceResolverStub = new WithOtherInstanceStubRunner<typeof storageData>();
            const resolvedWithOtherInstanceResolverStub = resolver.wrapRunner(withOtherInstanceResolverStub);

            await expect(resolvedWithOtherInstanceResolverStub.pullInstanceStage(resolvedExecutableStubRunner))
                .resolves.toEqual(storageData);

            expect(destroySpy).not.toHaveBeenCalled();
            await resolvedWithOtherInstanceResolverStub.destroy();
            expect(destroySpy).not.toHaveBeenCalled();
            await resolvedExecutableStubRunner.destroy();
            expect(destroySpy).calledOnceWith();
        });

        test('should wrap Runner without configuration', async () => {
            const helloMessage = 'Hello';
            const runnerSub = new class RunnerStub {
                public getHelloMessage() {
                    return helloMessage;
                }
            }

            const resolvedRunnerSub = resolver.wrapRunner(runnerSub);

            await expect(resolvedRunnerSub.getHelloMessage()).resolves.toEqual(helloMessage)
        });
    }),
);
