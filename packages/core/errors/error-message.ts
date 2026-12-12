import { DisconnectReason } from '../connections/base/disconnect-reason';
import { RunnerToken } from "../types/runner-identifier";
import { formatWorkerRunnerName } from './format-worker-runner-name';

export interface IRunnerMessageConfig {
    token?: RunnerToken;
    runnerName?: string;
}

export interface IRunnerExecuteMessageConfig extends IRunnerMessageConfig {
    methodName?: string;
}

export const WORKER_RUNNER_ERROR_MESSAGES = {
    CONSTRUCTOR_NOT_FOUND(config: IRunnerMessageConfig = {}): string {
        return `Runner constructor${formatWorkerRunnerName(config, 'for')} not found`;
    },
    CONNECTION_CLOSED(config: IRunnerMessageConfig & {disconnectReason: DisconnectReason}): string {
        switch (config.disconnectReason) {
            case DisconnectReason.ConnectionNotYetEstablished:
                return `Connection${formatWorkerRunnerName(config, 'for')} has not yet been established`;
            case DisconnectReason.ConnectionError:
                return `An error occurred while establishing a connection${formatWorkerRunnerName(config, 'for')}`;
            case DisconnectReason.ConnectionLost:
                return `Connection${formatWorkerRunnerName(config, 'for')} was lost`;
            case DisconnectReason.ConnectionTransfer:
                return `Connection${formatWorkerRunnerName(config, 'for')} was interrupted because the original connection channel has been transferred to another connection instance`;
            case DisconnectReason.ResolverDestroyed:
                return `Connection${formatWorkerRunnerName(config, 'for')} was interrupted because the Resolver was destroyed`;
            case DisconnectReason.RunnerDestroyed:
                return `Connection${formatWorkerRunnerName(config, 'for')} was interrupted because the Runner was destroyed`;
            case DisconnectReason.RunnerDisconnected:
                return `Connection${formatWorkerRunnerName(config, 'for')} was interrupted because the .disconnect() method was called for Runner`;
            case DisconnectReason.RunnerTransfer:
                return `Connection${formatWorkerRunnerName(config, 'for')} was interrupted because control of the Runner was transferred to another area`;
        }

        return `Connection${formatWorkerRunnerName(config, 'with')} was closed`;
    },

    RUNNER_INIT_ERROR(config: IRunnerMessageConfig = {}): string {
        return `An error occurred while initializing Runner${formatWorkerRunnerName(config)}`;
    },
    RUNNER_DESTROY_ERROR(config: IRunnerMessageConfig = {}): string {
        return `An error occurred while destroying Runner${formatWorkerRunnerName(config)}`;
    },
    EXECUTE_ERROR(config: IRunnerExecuteMessageConfig = {}): string {
        return `Runtime Error${formatWorkerRunnerName(config, 'for')}`;
    },
    INVALID_METHOD_CALL(config: IRunnerExecuteMessageConfig = {}): string {
        return `Attempt to call an invalid method${formatWorkerRunnerName(config)}`;
    },
    RUNNER_RESOLVER_CLIENT_DESTROY_ERROR(): string {
        return `An error occurred while destroying RunnerResolverClient`;
    },
    RUNNER_RESOLVER_HOST_DESTROY_ERROR(): string {
        return `An error occurred while destroying RunnerResolverHost`;
    },
    COMMON_CONNECTION_STRATEGY_ERROR(): string {
        return `Common connection strategy for Client and Host not found`;
    },
    DATA_TRANSFER_PREPARATION_ERROR(): string {
        return `An error occurred while preparing data for transfer`;
    },
    DATA_TRANSFER_UNEXPECTED_TYPE_ERROR(): string {
        return `An unexpected data type was received for transfer`;
    },

    UNEXPECTED_ERROR(config: IRunnerMessageConfig = {}): string {
        return `Unexpected Error${formatWorkerRunnerName(config, 'for')}`;
    },
};
