import { AbstractConstructor, Constructor } from '../types/constructor';
import { WORKER_RUNNER_ERROR_MESSAGES } from './error-message';

export interface IRunnerErrorConfigBase {
    // TODO The name can only really be changed for UnexpectedError
    name?: string; // TODO deprecated?
    message?: string;
}

interface IRunnerErrorConfigStack {
    stack?: string; // TODO deprecated?
}

export interface IRunnerErrorConfigCaptureOpt {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    captureOpt?: ((...args: any[]) => any) | Constructor | AbstractConstructor; // TODO deprecated?
}

export type IWorkerRunnerErrorConfig = IRunnerErrorConfigBase
    & (IRunnerErrorConfigStack | IRunnerErrorConfigCaptureOpt);

export type WorkerRunnerErrorConstructor = Constructor<WorkerRunnerError, [IWorkerRunnerMultipleErrorConfig]>;

export abstract class WorkerRunnerError extends Error {
    constructor(config: IWorkerRunnerErrorConfig = {}) {
        super(config.message);
        if ((config as IRunnerErrorConfigStack).stack) {
            this.stack = (config as IRunnerErrorConfigStack).stack;
        // eslint-disable-next-line unicorn/no-nonstandard-builtin-properties
        } else if (Error.captureStackTrace) {
            if ((config as IRunnerErrorConfigCaptureOpt).captureOpt) {
                // eslint-disable-next-line unicorn/no-nonstandard-builtin-properties
                Error.captureStackTrace(this, (config as IRunnerErrorConfigCaptureOpt).captureOpt);
            }
            // eslint-disable-next-line unicorn/no-nonstandard-builtin-properties
            Error.captureStackTrace(WorkerRunnerError);
        }
        this.name = config.name || WorkerRunnerError.name;
    }
}

export interface IRunnerErrorConfigOriginalErrors {
    // TODO rename to "cause"
    originalErrors?: unknown[];
}

export type IWorkerRunnerMultipleErrorConfig = IWorkerRunnerErrorConfig & IRunnerErrorConfigOriginalErrors;

export abstract class WorkerRunnerMultipleError extends WorkerRunnerError {
    public readonly originalErrors?: ReadonlyArray<unknown>;
    constructor(config: IWorkerRunnerMultipleErrorConfig = {}) {
        super(combineErrorConfig( config, {
            captureOpt: (config as IRunnerErrorConfigCaptureOpt).captureOpt || WorkerRunnerMultipleError,
        }));
        if (config.originalErrors) {
            this.originalErrors = config.originalErrors;
        }
    }
}

export class WorkerRunnerUnexpectedError extends WorkerRunnerError {
    constructor(config: IWorkerRunnerErrorConfig = {}) {
        super(combineErrorConfig(config, {
            name: WorkerRunnerUnexpectedError.name,
            message: WORKER_RUNNER_ERROR_MESSAGES.UNEXPECTED_ERROR(),
            captureOpt: WorkerRunnerUnexpectedError,
        }));
    }
}

export class WorkerRunnerCommonConnectionStrategyError extends WorkerRunnerError {
    constructor(config: IWorkerRunnerErrorConfig = {}) {
        super(combineErrorConfig(config, {
            name: WorkerRunnerCommonConnectionStrategyError.name,
            message: WORKER_RUNNER_ERROR_MESSAGES.COMMON_CONNECTION_STRATEGY_ERROR(),
            captureOpt: WorkerRunnerCommonConnectionStrategyError,
        }));
    }
}

export type IWorkerRunnerAlternativeErrorConfig = IRunnerErrorConfigBase & IRunnerErrorConfigCaptureOpt;

export function combineErrorConfig(
    primaryConfig: IWorkerRunnerMultipleErrorConfig,
    alternativeConfig: IWorkerRunnerAlternativeErrorConfig,
): IWorkerRunnerErrorConfig {
    const config: IWorkerRunnerErrorConfig = {
        name: primaryConfig.name || alternativeConfig.name,
        message: primaryConfig.message || alternativeConfig.message,
    };
    const stack = (primaryConfig as IRunnerErrorConfigStack).stack || (alternativeConfig as IRunnerErrorConfigStack).stack
    if (stack) {
        (config as IRunnerErrorConfigStack).stack = stack;
    } else {
        (config as IRunnerErrorConfigCaptureOpt).captureOpt = (primaryConfig as IRunnerErrorConfigCaptureOpt).captureOpt
            || (alternativeConfig as IRunnerErrorConfigCaptureOpt).captureOpt
    }
    if (primaryConfig.originalErrors?.length) {
        (config as IWorkerRunnerMultipleErrorConfig).originalErrors = primaryConfig.originalErrors;
    }
    return config;
}
