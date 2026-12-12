import { describe, expect, test } from 'vitest';
import { ActionController } from '../../action-controller/action-controller';
import { LocalPortalConnectionChannel } from '../../connection-channels/local-portal.connection-channel';
import { MessageChannelConnectionStrategyHost } from '../../connection-strategies/message-channel/message-channel.connection-strategy-host';
import { WORKER_RUNNER_ERROR_MESSAGES } from '../../errors/error-message';
import { WorkerRunnerUnexpectedError } from '../../errors/worker-runner-error';
import { PluginsResolver } from '../../plugins/plugins.resolver';
import { RunnerTransferPlugin } from '../../plugins/transfer-plugin/runner-transfer-plugin/runner-transfer.plugin';
import { RunnerDefinitionCollection } from '../../runner/runner-definition.collection';
import { RunnerEnvironmentClientAction } from '../client/runner-environment.client.actions';
import { RunnerEnvironmentHost } from './runner-environment.host';

describe('RunnerEnvironmentHost invalid method calls:', () => {
    class HostTestRunner {
        public readonly notMethod = 'NOT_A_METHOD';

        public method(): string {
            return 'RESULT';
        }
    }

    const token = RunnerDefinitionCollection.generateTokenForRunnerConstructor(HostTestRunner);

    function createEnvironmentHost() {
        const collection = new RunnerDefinitionCollection({ runners: [HostTestRunner] });
        const [hostChannel, clientChannel] = LocalPortalConnectionChannel.build();
        const connectionStrategy = new MessageChannelConnectionStrategyHost();
        const host = RunnerEnvironmentHost.initSync({
            token,
            runnerInstance: new HostTestRunner(),
            connectionChannel: hostChannel,
            runnerDefinitionCollection: collection,
            connectionStrategy,
            pluginsResolver: new PluginsResolver({
                plugins: [
                    new RunnerTransferPlugin({ connectionStrategy: connectionStrategy.strategyClient }),
                ],
            }),
        });
        return {
            host,
            actionController: new ActionController({ connectionChannel: clientChannel }),
        };
    }

    function expectInvalidMethodCall(methodName: string): Promise<void> {
        const { host, actionController } = createEnvironmentHost();
        return expect(host.handleCallAction(actionController, {
            type: RunnerEnvironmentClientAction.CALL,
            id: actionController.generateActionIdentifier(),
            method: methodName,
            args: [],
        })).rejects.toMatchObject({
            constructor: WorkerRunnerUnexpectedError,
            name: WorkerRunnerUnexpectedError.name,
            message: WORKER_RUNNER_ERROR_MESSAGES.INVALID_METHOD_CALL({
                token,
                runnerName: HostTestRunner.name,
                methodName,
            }),
        });
    }

    test('should reject a method that the Runner does not declare', async () => {
        await expectInvalidMethodCall('toString');
    });

    test('should reject a Runner property that is not a declared method', async () => {
        await expectInvalidMethodCall('notMethod');
    });
});
