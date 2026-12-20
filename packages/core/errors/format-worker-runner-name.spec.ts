import { describe, expect, test } from 'vitest';
import { formatWorkerRunnerName } from './format-worker-runner-name';

describe('formatWorkerRunnerName:', () => {
    test('should return an empty string without runner data', () => {
        expect(formatWorkerRunnerName()).toBe('');
        expect(`Runner${formatWorkerRunnerName()} was destroyed`).toBe('Runner was destroyed');
    });

    test('should format all available runner data with a leading space', () => {
        expect(formatWorkerRunnerName({
            token: 'MyRunnerToken',
            runnerName: 'MyRunner',
            methodName: 'methodName',
        })).toBe(' <"MyRunnerToken": MyRunner.methodName(...)>');
    });

    test('should format available runner data with a leading space', () => {
        expect(formatWorkerRunnerName({ runnerName: 'MyRunner' })).toBe(' <MyRunner>');
        expect(formatWorkerRunnerName({ methodName: 'methodName' })).toBe(' <methodName(...)>');
    });

    test('should add prefix after the leading space', () => {
        expect(formatWorkerRunnerName({ runnerName: 'MyRunner', prefix: 'for' })).toBe(' for <MyRunner>');
    });

    test('should be directly embeddable into a message', () => {
        expect(`Runner${formatWorkerRunnerName({ runnerName: 'MyRunner' })} was destroyed`)
            .toBe('Runner <MyRunner> was destroyed');
    });
});
