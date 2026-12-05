import { ConnectionClosedError, DisconnectReason, ErrorSerializationPluginsResolver, IAction, ITransferPluginController, ITransferPluginControllerConfig, ITransferPluginControllerReceiveDataConfig, ITransferPluginControllerTransferDataConfig, ITransferPluginPreparedData, ITransferPluginReceivedData, ITransferPluginsResolverReceiveDataConfig, normalizeError, PLUGIN_CANNOT_PROCESS_DATA, ProxyConnectionChannel, TransferPluginReceivedData, TransferPluginSendData, TransferPluginsResolver, WorkerRunnerIdentifier, WorkerRunnerUnexpectedError } from '@worker-runner/core';
import { catchError, concatMap, defer, EMPTY, finalize, from, isObservable, map, merge, mergeMap, Observable, of, share, Subject, takeUntil, takeWhile, tap } from 'rxjs';
import { RxRunnerEmitError, RxSubscriptionNotFoundError } from '../../errors/runner-errors';
import { observeEvent } from '../../utils/observe-event';
import { RX_TRANSFER_TYPE } from './rx-transfer-plugin-data';
import { IRxTransferPluginClientActions, IRxTransferPluginClientSubscribeAction, IRxTransferPluginClientUnsubscribeAction, RxTransferPluginClientAction } from './rx-transfer-plugin.client.actions';
import { IRxTransferPluginHostActions, IRxTransferPluginHostCompletedAction, IRxTransferPluginHostEmitAction, IRxTransferPluginHostErrorAction, RxTransferPluginHostAction } from './rx-transfer-plugin.host.actions';

// TODO Split implementation into client and host

const RX_ID_FIELD_NAME = 'rxId';

export class RxTransferPluginController implements ITransferPluginController {
    /**
     * No need to cancel transfer the Observable,
     * because it has not yet been processed and no data has been stored for it
     */
    public readonly cancelTransferData: undefined;

    private transferPluginsResolver!: TransferPluginsResolver;
    private errorSerialization!: ErrorSerializationPluginsResolver;

    public registerPluginConfig(config: ITransferPluginControllerConfig): void {
        this.transferPluginsResolver = config.transferPluginsResolver;
        this.errorSerialization = config.errorSerialization;
    }

    public transferData(
        config: ITransferPluginControllerTransferDataConfig
    ): ITransferPluginPreparedData | typeof PLUGIN_CANNOT_PROCESS_DATA {
        const observable = config.data as Observable<unknown>
        if (!isObservable(observable)) {
            return PLUGIN_CANNOT_PROCESS_DATA;
        }

        // TODO Need to process and send action RxTransferPluginHostAction.RX_NOT_FOUND

        const actionIdentifier = config.actionController.generateActionIdentifier();
        const proxyConnection = new ProxyConnectionChannel(
            config.actionController.connectionChannel,
            [RX_ID_FIELD_NAME, actionIdentifier],
        );
        let wasPreviouslySubscribed = false;
        const sendErrorEmit = (error: unknown) => {
            const errorAction: IRxTransferPluginHostErrorAction = {
                type: RxTransferPluginHostAction.RX_ERROR,
                error: this.errorSerialization.serializeError(
                    normalizeError(error, RxRunnerEmitError),
                ),
            }
            proxyConnection.sendAction(errorAction);
        }
        const destroySubject = new Subject<void>();

        observeEvent<IRxTransferPluginClientActions>(proxyConnection.actionHandlerController).pipe(
            mergeMap(action => {
                switch (action.type) {
                    case RxTransferPluginClientAction.RX_SUBSCRIBE:
                        if (wasPreviouslySubscribed) {
                            throw new RxSubscriptionNotFoundError({
                                message: 'This Rx stream has already been subscribed before',
                            });
                        }
                        wasPreviouslySubscribed = true;

                        return observable.pipe(
                            concatMap(async (data: unknown) => {
                                const preparedData = await this.transferPluginsResolver.transferData({
                                    ...config,
                                    data,
                                });
                                const emitAction: IRxTransferPluginHostEmitAction = {
                                    type: RxTransferPluginHostAction.RX_EMIT,
                                    dataType: preparedData.type,
                                    data: preparedData.data,
                                }
                                if (proxyConnection.disconnectReason) {
                                    await preparedData.cancel?.();
                                }
                                proxyConnection.sendAction(emitAction, preparedData.transfer)
                            }),
                            tap({
                                // TODO error was emitted twice? (see main catchError)
                                error: sendErrorEmit, // TODO Need to destroy the proxy connection?
                                complete: () => {
                                    const completeAction: IRxTransferPluginHostCompletedAction = {
                                        type: RxTransferPluginHostAction.RX_COMPLETED,
                                    }
                                    proxyConnection.sendAction(completeAction);
                                    destroySubject.next();
                                    destroySubject.complete();
                                }
                            }),
                        );
                    case RxTransferPluginClientAction.RX_UNSUBSCRIBE:
                        if (destroySubject.closed) {
                            throw new RxSubscriptionNotFoundError();
                        }
                        destroySubject.next();
                        destroySubject.complete();
                        return EMPTY;
                    default:
                        throw new WorkerRunnerUnexpectedError({
                            message: `Unexpected Action type "${(action as IRxTransferPluginClientActions).type}" for Rx transfer plugin`,
                        });
                }
            }),
            catchError((error: unknown) => {
                if (config.actionController.connectionChannel.disconnectReason) {
                    throw error;
                }

                sendErrorEmit(error);
                return EMPTY;
            }),
            takeUntil(destroySubject),
            takeUntil(observeEvent(config.actionController.connectionChannel.destroyStartHandlerController)),
            finalize(() => proxyConnection.destroy({ disconnectReason: DisconnectReason.ConnectionTransfer })),
        ).subscribe()
        proxyConnection.run();

        return {
            data: actionIdentifier satisfies WorkerRunnerIdentifier as unknown as TransferPluginSendData,
            type: RX_TRANSFER_TYPE,
        };
    }

    public receiveData(
        config: ITransferPluginControllerReceiveDataConfig,
    ): ITransferPluginReceivedData {
        const actionIdentifier = config.data satisfies TransferPluginSendData as unknown as WorkerRunnerIdentifier;
        const proxyConnection = new ProxyConnectionChannel(
            config.actionController.connectionChannel,
            [RX_ID_FIELD_NAME, actionIdentifier],
        );
        let wasPreviouslySubscribed = false;

        const observable = defer(() => {
            const { disconnectReason, destroyStartHandlerController } = config.actionController.connectionChannel;
            if (disconnectReason) {
                throw new ConnectionClosedError({ disconnectReason }); 
            }
            if (wasPreviouslySubscribed) {
                throw new ConnectionClosedError({ disconnectReason: DisconnectReason.ConnectionError });
            }
            wasPreviouslySubscribed = true;
            return merge(
                observeEvent<IRxTransferPluginHostActions>(proxyConnection.actionHandlerController),
                observeEvent(destroyStartHandlerController).pipe(
                    tap(disconnectReason => {
                        throw new ConnectionClosedError({ disconnectReason });
                    }),
                ) as Observable<never>,
                defer(() => { // Send a subscribe action after the listen action has started
                    const subscribeAction: IRxTransferPluginClientSubscribeAction = {
                        type: RxTransferPluginClientAction.RX_SUBSCRIBE,
                    };
                    proxyConnection.run();
                    proxyConnection.sendAction(subscribeAction);
                    return EMPTY;
                }),
            )
        }) .pipe(
            takeWhile(action => action.type !== RxTransferPluginHostAction.RX_COMPLETED),
            concatMap(action => {
                switch (action.type) {
                    case RxTransferPluginHostAction.RX_EMIT: {
                        const receivedData$ = this.transferPluginsResolver.receiveData({
                            ...config,
                            type: action.dataType,
                            data: action.data,
                        })
                        if (receivedData$ instanceof Promise) {
                            return from(receivedData$).pipe(
                                map(receivedData => receivedData.data)
                            );
                        }
                        return of(receivedData$.data);
                    }
                    case RxTransferPluginHostAction.RX_ERROR: {
                        const deserializedError = this.errorSerialization.deserializeError(action.error);
                        // eslint-disable-next-line @typescript-eslint/only-throw-error
                        throw deserializedError;
                    }
                    case RxTransferPluginHostAction.RX_NOT_FOUND:
                        throw new RxSubscriptionNotFoundError();
                    default:
                        throw new WorkerRunnerUnexpectedError({
                            message: `Unexpected Action type "${(action as IAction).type}" for Rx transfer plugin`,
                        });
                }
            }),
            tap({
                unsubscribe: () => {
                    const unsubscribeAction: IRxTransferPluginClientUnsubscribeAction = {
                        type: RxTransferPluginClientAction.RX_UNSUBSCRIBE,
                    };
                    proxyConnection.sendAction(unsubscribeAction);
                }}
            ),
            tap({finalize: () => proxyConnection.destroy({ disconnectReason: DisconnectReason.ConnectionTransfer })}),
            share(),
        )

        return {
            data: observable satisfies Observable<TransferPluginReceivedData> as unknown as TransferPluginReceivedData,
        };
    }

    public cancelReceiveData(config: ITransferPluginsResolverReceiveDataConfig): void {
        const actionIdentifier = config.data satisfies TransferPluginSendData as unknown as WorkerRunnerIdentifier;
        const action: IRxTransferPluginClientUnsubscribeAction & {[RX_ID_FIELD_NAME]: WorkerRunnerIdentifier} = {
            rxId: actionIdentifier,
            type: RxTransferPluginClientAction.RX_UNSUBSCRIBE,
        }
        config.actionController.sendAction(action);
    }
}
