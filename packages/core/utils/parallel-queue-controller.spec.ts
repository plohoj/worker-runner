import { describe, expect, test } from 'vitest';
import { HALF_PROMISED_ITERATOR_DONE } from './half-promised-iterator';
import { ParallelQueueController } from './parallel-queue-controller';

describe('ParallelQueueController:', () => {
    test('should not lose events completed while an event is awaited', async () => {
        const queue = new ParallelQueueController<string>();
        const completeFirst = queue.reserve();
        const completeSecond = queue.reserve();
        const iterate = queue.iterateUntilEmpty();

        const firstEvent$ = iterate();
        expect(firstEvent$).toBeInstanceOf(Promise);

        completeFirst('first');
        completeSecond('second');

        await expect(firstEvent$ as Promise<string>).resolves.toBe('first');
        expect(await iterate()).toBe('second');
        expect(iterate()).toBe(HALF_PROMISED_ITERATOR_DONE);
    });

    test('should remove its event handler when iteration is done', async () => {
        const queue = new ParallelQueueController<string>();
        function getHandlerCount(): number {
            // handlers is protected; bracket access is an intentional white-box check of cleanup.
            const handlers = queue.eventHandlerController['handlers'] as Set<unknown>;
            return handlers.size;
        }
        const complete = queue.reserve();
        const iterate = queue.iterateUntilEmpty();

        expect(getHandlerCount()).toBe(1);

        const firstEvent$ = iterate();
        expect(firstEvent$).toBeInstanceOf(Promise);
        complete('first');
        await expect(firstEvent$ as Promise<string>).resolves.toBe('first');
        expect(iterate()).toBe(HALF_PROMISED_ITERATOR_DONE);
        expect(getHandlerCount()).toBe(0);
    });
});
