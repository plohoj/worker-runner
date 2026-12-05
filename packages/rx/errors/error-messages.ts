import { formatWorkerRunnerName, IRunnerMessageConfig } from '@worker-runner/core';

export const RX_WORKER_RUNNER_ERROR_MESSAGES = {
    
    SUBSCRIPTION_NOT_FOUND(config: IRunnerMessageConfig = {}): string {
        return `Subscription of a completed method${formatWorkerRunnerName(config)} not found`;
    },
    SUBSCRIBER_NOT_FOUND(config: IRunnerMessageConfig = {}): string {
        return `The subscriber${formatWorkerRunnerName(config)}`
            + ` was not found after the event was emitted`;
    },
    EMITTED_ERROR(config: IRunnerMessageConfig = {}): string {
        return `Subscription${formatWorkerRunnerName(config)} rejected error`;
    },
};
