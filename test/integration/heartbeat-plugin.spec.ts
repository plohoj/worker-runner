import { ConnectionClosedError, DisconnectReason, HeartbeatAction, HeartbeatInterceptPlugin, IAction, WORKER_RUNNER_ERROR_MESSAGES } from '@worker-runner/core';
import { filter, fromEvent, lastValueFrom, take } from 'rxjs';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { each } from '../support/utils/each';
import { pickApartResolverFactories } from '../support/utils/pick-apart-resolver-factories';
import { EXECUTABLE_STUB_RUNNER_TOKEN, ExecutableStubRunner } from '../fixtures/stubs/executable-stub.runner';

async function waitHeartbeatPulseAction(port: MessagePort): Promise<void> {
    await lastValueFrom(
        fromEvent<MessageEvent<IAction>>(port, 'message').pipe(
            // eslint-disable-next-line @typescript-eslint/no-unsafe-enum-comparison
            filter(event => event.data.type === HeartbeatAction.HeartbeatPulse),
            take(1),
        )
    );
}

each(pickApartResolverFactories(), (mode, resolverFactory) => 
    describe(`${mode} HeartbeatInterceptPlugin:`, () => {

        beforeEach(() => {
            vi.useFakeTimers();
        });

        afterEach(() => {
            vi.useRealTimers();
        })

        test('should throw disconnect error when client was silent before resolving runner', async () => {
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                },
                hostConfig: {
                    runners: [],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                }
            });
            await apartResolversManager.run();

            vi.spyOn(apartResolversManager.clientPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent client MessagePort.postMessage')
            );
            vi.advanceTimersByTime(6);

            await expect(apartResolversManager.client.resolve(ExecutableStubRunner)).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                disconnectReason: DisconnectReason.ConnectionLost,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.ConnectionLost
                }),
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });

            // Destroying errors are expected because the connection was lost
            // eslint-disable-next-line unicorn/prefer-await
            await apartResolversManager.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('should throw disconnect error when client was silent during execute method', async () => {
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    runners: [{
                        runner: ExecutableStubRunner,
                        token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    }],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                },
                hostConfig: {
                    runners: [{
                        runner: ExecutableStubRunner,
                        token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    }],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                }
            });
            await apartResolversManager.run();

            const runner = await apartResolversManager.client.resolve(EXECUTABLE_STUB_RUNNER_TOKEN);
            vi.spyOn(apartResolversManager.clientPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent client MessagePort.postMessage')
            );
            const executeResult$ = runner.delay(10);
            vi.advanceTimersByTime(6);

            await expect(executeResult$).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                disconnectReason: DisconnectReason.ConnectionLost,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.ConnectionLost,
                    runnerName: ExecutableStubRunner.name,
                    token: EXECUTABLE_STUB_RUNNER_TOKEN,
                }),
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });

            // Destroying errors are expected because the connection was lost
            // eslint-disable-next-line unicorn/prefer-await
            await apartResolversManager.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('should throw disconnect error when host was silent before resolving runner', async () => {
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                },
                hostConfig: {
                    runners: [],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                }
            });
            await apartResolversManager.run();

            vi.spyOn(apartResolversManager.hostPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent host MessagePort.postMessage')
            );
            vi.advanceTimersByTime(6);

            await expect(apartResolversManager.client.resolve(ExecutableStubRunner)).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                disconnectReason: DisconnectReason.ConnectionLost,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.ConnectionLost
                }),
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });
            
            // Destroying errors are expected because the connection was lost
            // eslint-disable-next-line unicorn/prefer-await
            await apartResolversManager.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('should throw disconnect error when host was silent during execute method', async () => {
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    runners: [{
                        runner: ExecutableStubRunner,
                        token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    }],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                },
                hostConfig: {
                    runners: [{
                        runner: ExecutableStubRunner,
                        token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    }],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                }
            });
            await apartResolversManager.run();

            const runner = await apartResolversManager.client.resolve(EXECUTABLE_STUB_RUNNER_TOKEN);
            vi.spyOn(apartResolversManager.hostPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent host MessagePort.postMessage')
            );
            const executeResult$ = runner.delay(10);
            vi.advanceTimersByTime(6);

            await expect(executeResult$).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                disconnectReason: DisconnectReason.ConnectionLost,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.ConnectionLost,
                    runnerName: ExecutableStubRunner.name,
                    token: EXECUTABLE_STUB_RUNNER_TOKEN,
                }),
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });

            // Destroying errors are expected because the connection was lost
            // eslint-disable-next-line unicorn/prefer-await
            await apartResolversManager.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('should throw disconnect error when client and host was silent before resolving runner', async () => {
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                },
                hostConfig: {
                    runners: [],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                }
            });
            await apartResolversManager.run();

            vi.spyOn(apartResolversManager.clientPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent client MessagePort.postMessage')
            );
            vi.spyOn(apartResolversManager.hostPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent host MessagePort.postMessage')
            );
            vi.advanceTimersByTime(6);

            await expect(apartResolversManager.client.resolve(ExecutableStubRunner)).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                disconnectReason: DisconnectReason.ConnectionLost,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.ConnectionLost
                }),
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });

            // Destroying errors are expected because the connection was lost
            // eslint-disable-next-line unicorn/prefer-await
            await apartResolversManager.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('should throw disconnect error when client and host was silent during execute method', async () => {
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    runners: [{
                        runner: ExecutableStubRunner,
                        token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    }],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                },
                hostConfig: {
                    runners: [{
                        runner: ExecutableStubRunner,
                        token: EXECUTABLE_STUB_RUNNER_TOKEN,
                    }],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                    })]
                }
            });
            await apartResolversManager.run();

            const runner = await apartResolversManager.client.resolve(EXECUTABLE_STUB_RUNNER_TOKEN);
            vi.spyOn(apartResolversManager.clientPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent client MessagePort.postMessage')
            );
            vi.spyOn(apartResolversManager.hostPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent host MessagePort.postMessage')
            );
            const executeResult$ = runner.delay(10);
            vi.advanceTimersByTime(6);

            await expect(executeResult$).rejects.toMatchObject({
                constructor: ConnectionClosedError,
                disconnectReason: DisconnectReason.ConnectionLost,
                message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                    disconnectReason: DisconnectReason.ConnectionLost,
                    runnerName: ExecutableStubRunner.name,
                    token: EXECUTABLE_STUB_RUNNER_TOKEN,
                }),
                name: ConnectionClosedError.name,
                stack: expect.stringMatching(/.+/),
            });

            // Destroying errors are expected because the connection was lost
            // eslint-disable-next-line unicorn/prefer-await
            await apartResolversManager.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('should call disconnect callback when client and host was silent', async () => {
            const clientDisconnectCallbackSpy = vi.fn().mockName('client disconnect callback');
            const hostDisconnectCallbackSpy = vi.fn().mockName('host disconnect callback');
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                        onConnectionLost: clientDisconnectCallbackSpy,
                    })]
                },
                hostConfig: {
                    runners: [],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                        onConnectionLost: hostDisconnectCallbackSpy,
                    })]
                }
            });
            await apartResolversManager.run();

            vi.spyOn(apartResolversManager.clientPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent client MessagePort.postMessage')
            );
            vi.spyOn(apartResolversManager.hostPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent host MessagePort.postMessage')
            );
            vi.advanceTimersByTime(6);

            expect(clientDisconnectCallbackSpy).calledOnceWith();
            expect(hostDisconnectCallbackSpy).calledOnceWith();

            // Destroying errors are expected because the connection was lost
            // eslint-disable-next-line unicorn/prefer-await
            await apartResolversManager.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('should call disconnect callback when client was silent ', async () => {
            const clientDisconnectCallbackSpy = vi.fn().mockName('client disconnect callback');
            const hostDisconnectCallbackSpy = vi.fn().mockName('host disconnect callback');
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                        onConnectionLost: clientDisconnectCallbackSpy,
                    })]
                },
                hostConfig: {
                    runners: [],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                        onConnectionLost: hostDisconnectCallbackSpy,
                    })]
                },
            });
            await apartResolversManager.run();

            vi.spyOn(apartResolversManager.clientPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent client MessagePort.postMessage')
            );
            vi.advanceTimersByTime(3);
            await waitHeartbeatPulseAction(apartResolversManager.clientPort);
            vi.advanceTimersByTime(3);

            expect(clientDisconnectCallbackSpy).not.toHaveBeenCalled();
            expect(hostDisconnectCallbackSpy).calledOnceWith();

            vi.advanceTimersByTime(3);
            await waitHeartbeatPulseAction(apartResolversManager.clientPort);
            vi.advanceTimersByTime(3);
            
            expect(clientDisconnectCallbackSpy).calledOnceWith();
            expect(hostDisconnectCallbackSpy).calledOnceWith();

            // Destroying errors are expected because the connection was lost
            // eslint-disable-next-line unicorn/prefer-await
            await apartResolversManager.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });

        test('should call disconnect callback when host was silent ', async () => {
            const clientDisconnectCallbackSpy = vi.fn().mockName('client disconnect callback');
            const hostDisconnectCallbackSpy = vi.fn().mockName('host disconnect callback');
            const apartResolversManager = resolverFactory({
                clientConfig: {
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                        onConnectionLost: clientDisconnectCallbackSpy,
                    })]
                },
                hostConfig: {
                    runners: [],
                    plugins: [new HeartbeatInterceptPlugin({
                        sendInterval: 1,
                        receiveTimeout: 5,
                        onConnectionLost: hostDisconnectCallbackSpy,
                    })]
                }
            });
            await apartResolversManager.run();

            vi.spyOn(apartResolversManager.hostPort, 'postMessage').mockImplementation(
                vi.fn().mockName('silent host MessagePort.postMessage')
            );
            vi.advanceTimersByTime(3);
            await waitHeartbeatPulseAction(apartResolversManager.hostPort);
            vi.advanceTimersByTime(3);

            expect(clientDisconnectCallbackSpy).calledOnceWith();
            expect(hostDisconnectCallbackSpy).not.toHaveBeenCalled();

            vi.advanceTimersByTime(3);
            await waitHeartbeatPulseAction(apartResolversManager.hostPort);
            vi.advanceTimersByTime(3);

            expect(clientDisconnectCallbackSpy).calledOnceWith();
            expect(hostDisconnectCallbackSpy).calledOnceWith();

            // Destroying errors are expected because the connection was lost
            // eslint-disable-next-line unicorn/prefer-await
            await apartResolversManager.destroy().catch(vi.fn().mockName('expected error during destroy'));
        });
    })
);
