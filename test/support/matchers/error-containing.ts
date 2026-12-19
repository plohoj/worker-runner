import { Constructor } from '@worker-runner/core';
import { expect, DeeplyAllowMatchers, MatcherState } from 'vitest';

export type ExpectedError<T extends Error> = {
    [P in keyof T]?: DeeplyAllowMatchers<T[P]>;
};

declare module 'vitest' {
    interface Matchers<R> {
        toBeErrorContaining<T extends Error>(
            errorConstructor: Constructor<T>,
            sample?: ExpectedError<T>,
        ): R;
    }
}

expect.extend({
    toBeErrorContaining<T extends Error>(
        this: MatcherState,
        received: unknown,
        errorConstructor: Constructor<T>,
        sample: ExpectedError<T> = {},
    ) {
        const expectedSample = {
            name: errorConstructor.name,
            stack: expect.stringMatching(/.+/),
            ...sample,
        };
        const isExpectedError = received instanceof errorConstructor;
        const hasPassed = isExpectedError
            && this.equals(received, expect.objectContaining<object>(expectedSample), this.customTesters);
        const matcherName = 'toBeErrorContaining';

        return {
            pass: hasPassed,
            message: () => {
                const hint = this.utils.matcherHint(matcherName, undefined, undefined, {
                    isNot: this.isNot,
                    promise: this.promise,
                });
                if (!isExpectedError) {
                    return `${hint}\n\nExpected ${errorConstructor.name}, received:\n${this.utils.printReceived(received)}`;
                }
                return `${hint}\n\nExpected ${errorConstructor.name} containing:\n${this.utils.printExpected(expectedSample)}\nReceived:\n${this.utils.printReceived(received)}`;
            },
            actual: received,
            expected: { errorConstructor, sample: expectedSample },
        };
    },
});
