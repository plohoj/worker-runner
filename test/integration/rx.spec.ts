import { ConnectionClosedError, DisconnectReason, ProxyReceiveConnectionChannelInterceptor, ResolvedRunner, RUNNER_ENVIRONMENT_CLIENT, WORKER_RUNNER_ERROR_MESSAGES } from '@worker-runner/core';
import { RX_WORKER_RUNNER_ERROR_MESSAGES, RxRunnerEmitError } from '@worker-runner/rx';
import { lastValueFrom, NEVER, Observable, of, tap } from 'rxjs';
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest';
import { each } from '../support/utils/each';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';
import { ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';
import { RxStubRunner } from '../fixtures/stubs/rx-stub.runner';

each(pickResolverFactories('Rx'), (mode, resolverFactory) =>
    describe(`${mode} Rx:`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should emit', async () => {
            const rxStubRunner = await resolver.resolve(RxStubRunner);

            const observable = await rxStubRunner.emitMessages(['Book', 'Pen'])

            await expect(lastValueFrom(observable)).resolves.toBe('Pen');

            // destroy
            await rxStubRunner.destroy();
        });

        test('should emit with delay', async () => {
            const rxStubRunner = await resolver.resolve(RxStubRunner);
            const emitDelay = 4;

            const observable = await rxStubRunner.emitMessages(['Work', 'Job'], emitDelay);

            await expect(lastValueFrom(observable)).resolves.toBe('Job');

            // destroy
            await rxStubRunner.destroy();
        });

        test('should throw connection error on emit stream after destroying Runner', async () => {
            const rxStubRunner = await resolver.resolve(RxStubRunner);

            const observable = await rxStubRunner.emitMessages([], 7);
            await rxStubRunner.destroy();

            await expect(lastValueFrom(observable)).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    // token: RxStubRunner.name, // TODO Use Runner name in plugins for informative error messages
                    // runnerName: RxStubRunner.name,
                }),
                disconnectReason: DisconnectReason.RunnerDestroyed,
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });
        });

        test('should throw connection error on error stream after destroying Runner', async () => {
            const rxStubRunner = await resolver.resolve(RxStubRunner);

            const observable = await rxStubRunner.emitError();
            await rxStubRunner.destroy();

            await expect(lastValueFrom(observable)).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    // token: RxStubRunner.name,
                    // runnerName: RxStubRunner.name,
                }),
                disconnectReason: DisconnectReason.RunnerDestroyed,
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });
        });

        test('should emit Resolved Runner', async () => {
            const storageData = {
                id: 5136,
                type: 'STORAGE_DATA',
            };
            const rxStubRunner = await resolver.resolve(RxStubRunner);
            await rxStubRunner.run();

            const observable = await rxStubRunner.resolveExecutableRunner(
                storageData
            ) as Observable<ResolvedRunner<ExecutableStubRunner<typeof storageData>>>;
            const executableStubRunner = await lastValueFrom(observable);

            await expect(executableStubRunner.getStage()).resolves.toEqual(storageData);
        });

        test('should emit error', async () => {
            const errorData = {
                id: 5166,
                type: 'ERROR',
            };
            const rxStubRunner = await resolver.resolve(RxStubRunner);
            const expectedProperty = {
                constructor: RxRunnerEmitError,
                // eslint-disable-next-line @typescript-eslint/no-base-to-string
                message: String(errorData),
                name: RxRunnerEmitError.name,
                stack: expect.stringMatching(/.+/),
            } satisfies Record<string, unknown>;

            const observable = await rxStubRunner.emitError(errorData);

            await expect(lastValueFrom(observable)).rejects.toMatchObject(expectedProperty);
        });

        test('should retranslate emit from anther Runner stream', async () => {
            const firstRxStubRunner = await resolver.resolve(RxStubRunner);
            const secondRxStubRunner = await resolver.resolve(RxStubRunner);

            const observable = await secondRxStubRunner.getObservableFromOtherRxStub(firstRxStubRunner, ['Work', 'Job']);

            await expect(lastValueFrom(observable)).resolves.toEqual('Job');
        });

        test('should throw connection error after subscribing and then destroying Runner', async () => {
            const rxStubRunner = await resolver.resolve(RxStubRunner);
            
            const observable = await rxStubRunner.emitMessages([], 5);
            observable.subscribe({error: vi.fn().mockName('expected error')});
            // eslint-disable-next-line @typescript-eslint/no-floating-promises
            rxStubRunner.destroy();

            await expect(
                lastValueFrom(observable),
            ).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.RunnerDestroyed,
                    // token: RxStubRunner.name,
                    // runnerName: RxStubRunner.name,
                }),
                disconnectReason: DisconnectReason.RunnerDestroyed,
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });

            // destroy
            vi.spyOn(console, 'error').mockImplementation(vi.fn().mockName('console error log'));
            await resolver.destroy();
            await resolver.run();
        });

        test('should pass Observable for Runner as argument', async () => {
            const message = 'stub:customMessage';
            const observable = of(message);
            const rxStubRunner = await resolver.resolve(RxStubRunner);

            const receivedMessage = await rxStubRunner.forwardObservableMessage(observable);

            expect(receivedMessage).toEqual(message);
        })
    })
);

each(pickResolverFactories('Rx', 'Local', 'Repeat'), (mode, resolverFactory) =>
    describe(`${mode} Rx:`, () => {
        const resolver = resolverFactory();

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should emit error before sync unsubscribe was called', async () => {
            const rxStubRunner = await resolver.resolve(RxStubRunner);
            const errorSpy = vi.fn();

            const observable = await rxStubRunner.emitError();
            observable.subscribe({error: errorSpy}).unsubscribe();

            expect(errorSpy).toHaveBeenCalledWith(expect.objectContaining({
                constructor: RxRunnerEmitError,
                name: RxRunnerEmitError.name,
                message: RX_WORKER_RUNNER_ERROR_MESSAGES.EMITTED_ERROR(),
            }));
        });
    })
);

each(pickResolverFactories('Rx', 'Local'), (mode, resolverFactory) =>
    describe(`${mode} Rx:`, () => {
        const resolver = resolverFactory();

        beforeAll(() => {
            resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('should unsubscribe from original Observable', async () => {
            const subscribeSpy = vi.fn<() => void>().mockName('subscribe');
            const unsubscribeSpy = vi.fn<() => void>().mockName('unsubscribe');
            const rxUnsubscribeRunner = await resolver.resolve(class UnsubscribeRunnerStub {
                getObservable(): Observable<void> {
                    return NEVER.pipe(
                        tap({
                            subscribe: subscribeSpy,
                            unsubscribe: unsubscribeSpy,
                        })
                    );
                }
            });

            const observable = await rxUnsubscribeRunner.getObservable();
            observable.subscribe().unsubscribe();
            await rxUnsubscribeRunner.destroy();

            expect(subscribeSpy).calledOnceWith();
            expect(unsubscribeSpy).calledOnceWith();
        });

        test('should cancel receive Observable as an argument for non-existing method', async () => {
            class ObservableRunnerStub {
                subscribeToObservable(observable: Observable<void>): void {
                    observable.subscribe();
                }
            }
            const rxSubscribeRunner = await resolver.resolve(ObservableRunnerStub);
            Object.assign(ObservableRunnerStub.prototype, {
                subscribeToObservable: undefined,
            });
            function hasRxProxy(): boolean {
                const runnerActionController = rxSubscribeRunner[RUNNER_ENVIRONMENT_CLIENT]['actionController'];
                const interceptors = [...runnerActionController.connectionChannel.interceptorsComposer['interceptors']];
                return interceptors.some(interceptor => 
                    (interceptor as ProxyReceiveConnectionChannelInterceptor)['proxyData'][0] === 'rxId'
                );
            }

            expect(hasRxProxy(), 'before calling a non-existing method').toBe(false);
            const promise$ = rxSubscribeRunner.subscribeToObservable(NEVER)
                // eslint-disable-next-line unicorn/prefer-await
                .catch(vi.fn().mockName('expected error'));
            expect(hasRxProxy(), 'after calling a non-existing method').toBe(true);
            await promise$;
            expect(hasRxProxy(), 'after waiting for call to a non-existing method to complete').toBe(false);
        });
    })
);
