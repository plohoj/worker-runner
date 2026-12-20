import { RunnerToken } from '../types/runner-identifier';

export interface IRunnerMessageConfig {
    token?: RunnerToken;
    runnerName?: string;
}

export interface IRunnerExecuteMessageConfig extends IRunnerMessageConfig {
    methodName?: string;
}

export interface IRunnerNameConfig extends IRunnerExecuteMessageConfig {
    prefix?: string;
}

/**
 * Formats available Runner description parts into `<...>` with a leading space.
 * Returns an empty string when there is no data, so the result can be embedded
 * directly into an error message. An optional `prefix` is placed before `<...>`
 * after the leading space.
 *
 * @param config - Runner description fields to include and an optional prefix.
 * @returns Leading-space-prefixed formatted name, or an empty string.
 *
 * @example
 * formatWorkerRunnerName()
 * // ''
 * `Runner${formatWorkerRunnerName({ runnerName: 'MyRunner' })} was destroyed`
 * // 'Runner <MyRunner> was destroyed'
 * formatWorkerRunnerName({ runnerName: 'MyRunner', prefix: 'for' })
 * // ' for <MyRunner>'
 * formatWorkerRunnerName({ token: 'MyRunnerToken', runnerName: 'MyRunner', methodName: 'methodName' })
 * // ' <"MyRunnerToken": MyRunner.methodName(...)>'
 * formatWorkerRunnerName({ token: 'MyRunnerToken', methodName: 'methodName' })
 * // ' <"MyRunnerToken".methodName(...)>'
 * formatWorkerRunnerName({ methodName: 'methodName' })
 * // ' <methodName(...)>'
 */

export function formatWorkerRunnerName(config: IRunnerNameConfig = {}): string {
    let info = '';
    if (config.token) {
        info += `"${config.token}"`;
    }
    if (config.runnerName) {
        info += info ? `: ${config.runnerName}` : config.runnerName;
    }
    if (config.methodName) {
        info += info ? `.${config.methodName}` : config.methodName;
        info += '(...)';
    }
    if (!info) {
        return '';
    }
    info = `<${info}>`;
    if (config.prefix) {
        info = config.prefix + ' ' + info;
    }
    return ' ' + info;
}
