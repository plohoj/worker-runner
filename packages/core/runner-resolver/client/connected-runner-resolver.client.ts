import { ActionController } from '../../action-controller/action-controller';
import { IBaseConnectionChannel } from '../../connection-channels/base.connection-channel';
import { BaseConnectionStrategyClient } from '../../connection-strategies/base/base.connection-strategy-client';
import { DataForSendRunner } from "../../connection-strategies/base/prepared-for-send-data";
import { DisconnectReason } from '../../connections/base/disconnect-reason';
import { WORKER_RUNNER_ERROR_MESSAGES } from '../../errors/error-message';
import { ConnectionClosedError, RunnerResolverClientDestroyError } from '../../errors/runner-errors';
import { IPlugin } from '../../plugins/plugins';
import { PluginsResolver } from '../../plugins/plugins.resolver';
import { TransferPluginSendData } from '../../plugins/transfer-plugin/base/transfer-plugin-data';
import { ICollectionTransferPluginSendArrayData } from '../../plugins/transfer-plugin/collection-transfer-plugin/collection-transfer-plugin-data';
import { RunnerTransferPlugin } from '../../plugins/transfer-plugin/runner-transfer-plugin/runner-transfer.plugin';
import { ResolvedRunner } from '../../runner/resolved-runner';
import { RunnerDefinitionCollection } from '../../runner/runner-definition.collection';
import { IRunnerDescription } from '../../runner/runner-description';
import { RunnerController } from '../../runner/runner.controller';
import { RunnerEnvironmentClient, RunnerEnvironmentClientFactory } from '../../runner-environment/client/runner-environment.client';
import { RunnerEnvironmentClientCollection } from '../../runner-environment/client/runner-environment.client.collection';
import { TransferRunnerArray } from '../../transfer-data/transfer-runner-array';
import { IActionWithId } from '../../types/action';
import { IRunnerParameter, RunnerConstructor } from '../../types/constructor';
import { AnyRunnerIdentifier, IRunnerTokenIdentifier, RunnerIdentifierConfigList, RunnerToken } from "../../types/runner-identifier";
import { ErrorCollector } from '../../utils/error-collector';
import { parallelPromises } from '../../utils/parallel-promises';
import { ParallelQueueController } from '../../utils/parallel-queue-controller';
import { rowPromisesErrors } from '../../utils/row-promises-errors';
import { IRunnerResolverHostAction, IRunnerResolverHostRunnerInitedAction, IRunnerResolverHostSoftRunnerInitedAction, RunnerResolverHostAction } from '../host/runner-resolver.host.actions';
import { IRunnerResolverClientAction, IRunnerResolverClientDestroyAction, IRunnerResolverClientInitRunnerAction, IRunnerResolverClientSoftInitRunnerAction, RunnerResolverClientAction } from './runner-resolver.client.actions';

export interface IConnectedRunnerResolverClientConfig {
    connectionChannel: IBaseConnectionChannel;
    connectionStrategy: BaseConnectionStrategyClient,
    runnerDefinitionCollection: RunnerDefinitionCollection<RunnerIdentifierConfigList>;
    plugins?: IPlugin[],
}

export class ConnectedRunnerResolverClient {
    
    private readonly actionController: ActionController;
    private readonly runnerDefinitionCollection: RunnerDefinitionCollection<RunnerIdentifierConfigList>;
    private readonly connectionStrategy: BaseConnectionStrategyClient;
    private readonly environmentCollection: RunnerEnvironmentClientCollection = new RunnerEnvironmentClientCollection();
    private readonly pluginsResolver: PluginsResolver;
    private readonly environmentFactory: RunnerEnvironmentClientFactory;
    private readonly initializationQueueController = new ParallelQueueController<RunnerEnvironmentClient | void>();

    constructor(config: IConnectedRunnerResolverClientConfig) {
        this.runnerDefinitionCollection = config.runnerDefinitionCollection;
        this.connectionStrategy = config.connectionStrategy;
        this.actionController = new ActionController({connectionChannel: config.connectionChannel});
        const runnerTransferPlugin = new RunnerTransferPlugin({
            connectionStrategy: this.connectionStrategy,
        })
        this.pluginsResolver = new PluginsResolver({
            plugins: [
                ...config.plugins || [],
                runnerTransferPlugin,
            ],
        });
        this.environmentFactory = RunnerEnvironmentClient.buildFactory({
            connectionStrategy: this.connectionStrategy,
            pluginsResolver: this.pluginsResolver,
            runnerDefinitionCollection: this.runnerDefinitionCollection,
        });
    }

    public run(): void {
        this.actionController.run();
    }

    /**
     * Asynchronous initialization of a Runner instance.
     * During initialization, a destroy process may be started.
     * But the destroy process will wait for the end of initialization using {@link initializationQueueController}
     *
     * Returns a runner control object that will call the methods of the source instance
     */
    public async resolve(identifier: AnyRunnerIdentifier, ...args: IRunnerParameter[]): Promise<RunnerController> {
        const completeFunction = this.initializationQueueController.reserve();
        let environmentClient: RunnerEnvironmentClient | undefined;
        try {
            const token: RunnerToken = this.getTokenByIdentifier(identifier);
            const { disconnectReason: disconnectReasonBeforeTransferData } = this.actionController.connectionChannel;
            if (disconnectReasonBeforeTransferData) {
                throw new ConnectionClosedError({ disconnectReason: disconnectReasonBeforeTransferData });
            }
            const runnerDescription: IRunnerDescription = {
                token,
                runnerName: this.runnerDefinitionCollection.getRunnerConstructorSoft(token)?.name,
            };
            const transferPluginsResolver = this.pluginsResolver.resolveTransferResolver({
                runnerEnvironmentClientFactory: this.environmentFactory,
                runnerDescription,
            });
            const preparedData = await transferPluginsResolver.transferData({
                actionController: this.actionController,
                data: new TransferRunnerArray(args),
            });
            const { disconnectReason: disconnectReasonAfterTransferData } = this.actionController.connectionChannel;
            if (disconnectReasonAfterTransferData) {
                await preparedData.cancel?.();
                await transferPluginsResolver.destroy();
                throw new ConnectionClosedError({ disconnectReason: disconnectReasonAfterTransferData });
            }

            type IInitAction = IRunnerResolverHostRunnerInitedAction | IRunnerResolverHostSoftRunnerInitedAction;
            const responseAction = await this.resolveActionAndHandleError<
                IRunnerResolverClientInitRunnerAction | IRunnerResolverClientSoftInitRunnerAction,
                IInitAction
            >({
                type: this.runnerDefinitionCollection.hasControllerConstructor(token)
                    ? RunnerResolverClientAction.INIT_RUNNER
                    : RunnerResolverClientAction.SOFT_INIT_RUNNER,
                token: token,
                args: preparedData.data satisfies TransferPluginSendData as unknown as ICollectionTransferPluginSendArrayData,
            }, preparedData.transfer);

            if (responseAction.type === RunnerResolverHostAction.SOFT_RUNNER_INITED) {
                this.runnerDefinitionCollection.defineRunnerController(token, responseAction.methodsNames);
            }
            const connectionChannel = this.connectionStrategy.resolveConnectionForRunner(
                this.actionController.connectionChannel,
                responseAction satisfies IInitAction as unknown as DataForSendRunner,
            )
            environmentClient = await this.environmentFactory({
                token,
                connectionChannel,
                transferPluginsResolver,
            });
            environmentClient.destroyHandlerController.addHandler(
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                () => this.environmentCollection.remove(environmentClient!)
            );

            // While waiting for the turn of promises Runner could be destroyed.
            // Before adding a runner to the collection,
            // we check the fact that the runner was not destroyed.
            // If the check fails, a connection error will be thrown.
            const { disconnectReason: runnerDisconnectReason } = connectionChannel;
            if (runnerDisconnectReason) {
                throw new ConnectionClosedError({
                    message: WORKER_RUNNER_ERROR_MESSAGES.CONNECTION_CLOSED({
                        ...runnerDescription,
                        disconnectReason: runnerDisconnectReason,
                    }),
                    disconnectReason: runnerDisconnectReason,
                });
            }
            this.environmentCollection.add(environmentClient);
            return environmentClient.resolvedRunner;
        } finally {
            completeFunction(environmentClient);
        }
    }

    public wrapRunner(
        runnerInstance: InstanceType<RunnerConstructor>,
        connectionChannel: IBaseConnectionChannel
    ): ResolvedRunner<RunnerConstructor> {
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access
        const runnerConstructor: RunnerConstructor = Object.getPrototypeOf(runnerInstance).constructor;
        let token = this.runnerDefinitionCollection.getRunnerTokenSoft(runnerConstructor);
        if (!token) {
            token = RunnerDefinitionCollection.generateTokenForRunnerConstructor(runnerConstructor);
            this.runnerDefinitionCollection.defineRunnerConstructor(token, runnerConstructor);
        }
        const runnerControllerConstructor = this.runnerDefinitionCollection.getRunnerControllerConstructor(token);
        const environmentClient: RunnerEnvironmentClient = RunnerEnvironmentClient.initSync({
            token: token,
            connectionChannel,
            connectionStrategy: this.connectionStrategy,
            pluginsResolver: this.pluginsResolver,
            runnerDefinitionCollection: this.runnerDefinitionCollection,
            runnerControllerConstructor,
        });
        environmentClient.destroyHandlerController.addHandler(
            () => this.environmentCollection.remove(environmentClient)
        );
        this.environmentCollection.add(environmentClient);

        return environmentClient.resolvedRunner;
    }

    /** Destroying of all resolved Runners instance */
    public destroy(): Promise<void> {
        // TODO Possible attempt to initialize a new Runner during destroying the connection.
        const errorCollector = new ErrorCollector(
            originalErrors => new RunnerResolverClientDestroyError({originalErrors})
        );
        return rowPromisesErrors([
            () => this.resolveActionAndHandleError<IRunnerResolverClientDestroyAction>({
                type: RunnerResolverClientAction.DESTROY,
            }),
            () => parallelPromises({
                values: [
                    () => this.environmentCollection.destroy(errorCollector),
                    () => parallelPromises({
                        values: this.initializationQueueController.iterateUntilEmpty(),
                        stopAtFirstError: false,
                        mapper: runnerEnvironment => runnerEnvironment?.destroy(),
                        errorCollector: errorCollector,
                    }) as unknown,
                ],
                mapper: destroy => destroy(),
                stopAtFirstError: false,
                errorCollector,
            }),
            () => this.actionController.destroy({ disconnectReason: DisconnectReason.ResolverDestroyed }),
        ], {errorCollector});
    }

    private getTokenByIdentifier(identifier: AnyRunnerIdentifier): RunnerToken {
        if (typeof identifier === 'string') {
            return identifier;
        }

        if ((identifier as IRunnerTokenIdentifier).token) {
            return (identifier as IRunnerTokenIdentifier).token;
        }

        const softToken = this.runnerDefinitionCollection.getRunnerTokenSoft(identifier as RunnerConstructor);
        if (softToken) {
            return softToken;
        }
        const token = RunnerDefinitionCollection.generateTokenForRunnerConstructor(identifier as RunnerConstructor);
        this.runnerDefinitionCollection.defineRunnerConstructor(token, identifier as RunnerConstructor);
        return token;
    }

    private async resolveActionAndHandleError< // TODO Move duplicated code to actionController?
        I extends IRunnerResolverClientAction,
        O extends IRunnerResolverHostAction = IRunnerResolverHostAction,
    >(action: I, transfer?: Transferable[]): Promise<O & IActionWithId> {
        const responseAction = await this.actionController.resolveAction<I, O>(action, transfer);
        if (responseAction.type === RunnerResolverHostAction.ERROR) {
            // eslint-disable-next-line @typescript-eslint/only-throw-error
            throw this.pluginsResolver.errorSerialization.deserializeError(responseAction.error);
        }
        return responseAction;
    }
}
