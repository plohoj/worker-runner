import { IRunnerMessageConfig } from '../errors/format-worker-runner-name';
import { RunnerToken } from '../types/runner-identifier';

export interface IRunnerDescription extends IRunnerMessageConfig {
    token: RunnerToken;
    runnerName?: string;
}
