import { ConnectionClosedError, DisconnectReason, ResolvedRunner, RunnerDataTransferError, RunnerDefinitionCollection, RunnerInitError, RunnerNotFound, WORKER_RUNNER_ERROR_MESSAGES } from '@worker-runner/core';
import { RunnerResolverLocal } from '@worker-runner/promise';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { each } from '../support/utils/each';
import { pickApartResolverFactories } from '../support/utils/pick-apart-resolver-factories';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';
import { runners } from '../fixtures/runner-list';
import { ErrorStubRunner } from '../fixtures/stubs/error-stub.runner';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { EXTENDED_STUB_RUNNER_TOKEN, ExtendedStubRunner } from '../fixtures/stubs/extended-stub.runner';
import { WithOtherInstanceStubRunner } from '../fixtures/stubs/with-other-instance-stub.runner';

each(pickResolverFactories(), (mode, resolverFactory) =>
    describe(`${mode} constructor:`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('with arguments', async () => {
            const storageData = {
                id: 5326,
                type: 'STORAGE_DATA',
            };
            const executableStubRunner = await resolver
                .resolve(ExecutableStubRunner, storageData) as ResolvedRunner<
                    ExecutableStubRunner<typeof storageData>>;
            await expect(executableStubRunner.getStage()).resolves.toEqual(storageData);
        });

        test('with arguments by token', async () => {
            const storageData = {
                id: 186,
                type: 'STORAGE_DATA',
            };
            const executableStubRunner = await resolver
                .resolve(EXECUTABLE_STUB_RUNNER_TOKEN, storageData) as ResolvedRunner<
                    ExecutableStubRunner<typeof storageData>>;
            await expect(executableStubRunner.getStage()).resolves.toEqual(storageData);
        });

        test('with Resolved Runner in arguments', async () => {
            const storageData = {
                id: 675,
                type: 'STORAGE_DATA',
            };
            const executableStubRunner = await resolver
                .resolve(ExecutableStubRunner, storageData) as ResolvedRunner<
                    ExecutableStubRunner<typeof storageData>>;
            const withOtherInstanceStubRunner = await resolver
                .resolve(WithOtherInstanceStubRunner, executableStubRunner) as ResolvedRunner<
                    WithOtherInstanceStubRunner<typeof storageData>>;
            await expect(withOtherInstanceStubRunner.getInstanceStage()).resolves.toEqual(storageData);
        });

        test('with Resolved Runner in arguments from another resolver', async () => {
            const storageData = {
                id: 5326,
                type: 'STORAGE_DATA',
            };
            const localResolver =  new RunnerResolverLocal({ runners });
            localResolver.run();
            const executableStubRunner = await localResolver
                .resolve(ExecutableStubRunner, storageData) as ResolvedRunner<
                    ExecutableStubRunner<typeof storageData>>;
            const withOtherInstanceStubRunner = await resolver
                .resolve(WithOtherInstanceStubRunner, executableStubRunner) as ResolvedRunner<
                    WithOtherInstanceStubRunner<typeof storageData>>;

            await expect(withOtherInstanceStubRunner.getInstanceStage()).resolves.toEqual(storageData);
            await localResolver.destroy();
        });

        test('should throw an error when the argument for the Runner constructor is a Runner that has already been destroyed', async () => {
            const executableStubRunner = await resolver.resolve(ExecutableStubRunner);

            await executableStubRunner.destroy();
            const withOtherInstanceStubRunner$ = resolver.resolve(WithOtherInstanceStubRunner, executableStubRunner);

            await expect(withOtherInstanceStubRunner$).rejects.toMatchObject({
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

        test('with extended class', async () => {
            const executableStubRunner = await resolver.resolve(ExtendedStubRunner);
            await expect(executableStubRunner.amount(7, 35)).resolves.toEqual(42);
        });

        test('with exception', async () => {
            const errorMessage = 'Constructor Error';
            await expect(resolver.resolve(ErrorStubRunner, errorMessage)).rejects.toMatchObject({
                constructor: RunnerInitError,
                message: errorMessage,
                name: RunnerInitError.name,
                stack: expect.stringMatching(/.+/),
            });
        });

        test('should throw an exception for an undeclared token on host', async () => {
            const token = 'NotExistRunnerToken';

            const request$ = resolver.resolve(token);

            await expect(request$).rejects.toMatchObject({
                constructor: RunnerNotFound,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONSTRUCTOR_NOT_FOUND({ token }),
                name: RunnerNotFound.name,
                stack: expect.stringMatching(/.+/),
            });
        });

        test('should throw an error when the Resolved Runner that was passed as an argument was destroyed during resolving Runner', async () => {
            // This case is reproduced only for the local Resolver (for instant message delivery through the channel)
            const storageData = {
                id: 5326,
                type: 'STORAGE_DATA',
            };
            const executableStubRunner = await resolver
                .resolve(ExecutableStubRunner, storageData) as ResolvedRunner<ExecutableStubRunner<typeof storageData>>;

            const destroy$ = executableStubRunner.destroy();
            const withOtherInstanceStubRunner$ = resolver.resolve(
                WithOtherInstanceStubRunner, executableStubRunner
            ) as Promise<ResolvedRunner<WithOtherInstanceStubRunner<typeof storageData>>>;
            await destroy$;

            await expect(withOtherInstanceStubRunner$).rejects.toMatchObject({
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

each({...pickResolverFactories('Worker'), ...pickResolverFactories('Iframe')}, (mode, resolverFactory) =>
    describe(`${mode} constructor:`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('with soft token configured', async () => {
            const executableStubRunner = await resolver.resolve(EXTENDED_STUB_RUNNER_TOKEN);
            await expect(executableStubRunner.amount(7, 35)).resolves.toEqual(42);
        });

        test('should throw an exception for an undeclared runner on the host', async () => {
            class AnonymRunner {}

            const request$ = resolver.resolve(AnonymRunner);

            await expect(request$).rejects.toMatchObject({
                constructor: RunnerNotFound,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONSTRUCTOR_NOT_FOUND({
                    token: RunnerDefinitionCollection.generateTokenForRunnerConstructor(AnonymRunner)
                }),
                name: RunnerNotFound.name,
                stack: expect.stringMatching(/.+/),
            });
        });
    }),
);

each(pickResolverFactories('Local'), (mode, resolverFactory) =>
    describe(`${mode} constructor:`, () => {
        const resolver = resolverFactory([]);

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should resolve Soft Runner without configuration', async () => {
            class RunnerStub {}

            await expect(resolver.resolve(RunnerStub)).resolves.toBeDefined();
        });
    }),
);

each(pickApartResolverFactories(), (mode, resolverFactory) =>
    describe(`${mode} constructor:`, () => {
        test('by token without Client configuration', async () => {
            const apartResolversManager = resolverFactory({
                hostConfig: {
                    runners: [
                        {
                            token: EXECUTABLE_STUB_RUNNER_TOKEN,
                            runner: ExecutableStubRunner,
                        },
                    ],
                },
            });
            await apartResolversManager.run();

            await expect(apartResolversManager.client.resolve(EXECUTABLE_STUB_RUNNER_TOKEN)).resolves.toBeDefined();

            await apartResolversManager.destroy();
        });

        test('by runner constructor without Client configuration', async () => {
            const apartResolversManager = resolverFactory({
                hostConfig: {
                    runners: [ExecutableStubRunner],
                },
            });
            await apartResolversManager.run();

            await expect(apartResolversManager.client.resolve(ExecutableStubRunner)).resolves.toBeDefined();

            await apartResolversManager.destroy();
        });

        test('should request methods names for Resolved Runner as argument, from Local Resolver when Runner not exist in Client/Host Resolver configuration', async () => {
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    runners: [WithOtherInstanceStubRunner],
                },
                hostConfig: {
                    runners: [
                        WithOtherInstanceStubRunner,
                    ],
                },
            });
            const localResolver = new RunnerResolverLocal();
            localResolver.run();
            const resolvedExecutableStubRunner = await localResolver.resolve(ExecutableStubRunner);
            await apartResolversManager.run();

            const request$ = apartResolversManager.client
                .resolve(WithOtherInstanceStubRunner, resolvedExecutableStubRunner)
            
            await expect(request$).resolves.toBeDefined();

            // destroy
            await apartResolversManager.destroy();
        });
    }),
);
