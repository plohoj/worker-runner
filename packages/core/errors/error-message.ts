import { DisconnectReason } from '../connections/base/disconnect-reason';
import {
    formatWorkerRunnerName,
    IRunnerExecuteMessageConfig,
    IRunnerMessageConfig,
} from './format-worker-runner-name';

export const WORKER_RUNNER_ERROR_MESSAGES = {
    CONSTRUCTOR_NOT_FOUND(config: IRunnerMessageConfig = {}): string {
        return `Runner constructor${formatWorkerRunnerName({ ...config, prefix: 'for' })} not found`;
    },
    CONNECTION_CLOSED(config: IRunnerMessageConfig & {disconnectReason: DisconnectReason}): string {
        switch (config.disconnectReason) {
            case DisconnectReason.ConnectionNotYetEstablished:
                return `Connection${formatWorkerRunnerName({ ...config, prefix: 'for' })} has not yet been established`;
            case DisconnectReason.ConnectionError:
                return `An error occurred while establishing a connection${formatWorkerRunnerName({ ...config, prefix: 'for' })}`;
            case DisconnectReason.ConnectionLost:
                return `Connection${formatWorkerRunnerName({ ...config, prefix: 'for' })} was lost`;
            case DisconnectReason.ConnectionTransfer:
                return `Connection${formatWorkerRunnerName({ ...config, prefix: 'for' })} was interrupted because the original connection channel has been transferred to another connection instance`;
            case DisconnectReason.ResolverDestroyed:
                return `Connection${formatWorkerRunnerName({ ...config, prefix: 'for' })} was interrupted because the Resolver was destroyed`;
            case DisconnectReason.RunnerDestroyed:
                return `Connection${formatWorkerRunnerName({ ...config, prefix: 'for' })} was interrupted because the Runner was destroyed`;
            case DisconnectReason.RunnerDisconnected:
                return `Connection${formatWorkerRunnerName({ ...config, prefix: 'for' })} was interrupted because the .disconnect() method was called for Runner`;
            case DisconnectReason.RunnerTransfer:
                return `Connection${formatWorkerRunnerName({ ...config, prefix: 'for' })} was interrupted because control of the Runner was transferred to another area`;
        }

        return `Connection${formatWorkerRunnerName({ ...config, prefix: 'with' })} was closed`;
    },

    RUNNER_INIT_ERROR(config: IRunnerMessageConfig = {}): string {
        return `An error occurred while initializing Runner${formatWorkerRunnerName(config)}`;
    },
    RUNNER_DESTROY_ERROR(config: IRunnerMessageConfig = {}): string {
        return `An error occurred while destroying Runner${formatWorkerRunnerName(config)}`;
    },
    EXECUTE_ERROR(config: IRunnerExecuteMessageConfig = {}): string {
        return `Runtime Error${formatWorkerRunnerName({ ...config, prefix: 'for' })}`;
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

    ACTION_IN_PROGRESS(config: IRunnerMessageConfig & {
        requestedOperation: string;
        pendingOperation: string;
    }): string {
        return `Cannot call ${config.requestedOperation}() while ${config.pendingOperation}() is in progress`
            + formatWorkerRunnerName({ ...config, prefix: 'for' });
    },

    UNEXPECTED_ERROR(config: IRunnerMessageConfig = {}): string {
        return `Unexpected Error${formatWorkerRunnerName({ ...config, prefix: 'for' })}`;
    },
};
