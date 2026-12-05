import { IRunnerExecuteMessageConfig } from './error-message';

/**
 * @example
 * <"MyRunnerToken": MyRunner.methodName(...)>
 * <"MyRunnerToken".methodName(...)>
 * <MyRunner.methodName(...)>
 * <methodName(...)>
 * <"MyRunnerToken">
 * <MyRunner>
 */

export function formatWorkerRunnerName(config: IRunnerExecuteMessageConfig = {}, prefix?: string): string {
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
    if (prefix) {
        info = prefix + ' ' + info;
    }
    return ' ' + info;
}
