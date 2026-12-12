import { describe, expect, test, vi } from 'vitest';
import { RunnerDestroyError } from '../../errors/runner-errors';
import { ErrorCollector } from '../../utils/error-collector';
import type { RunnerEnvironmentClient } from './runner-environment.client';
import { RunnerEnvironmentClientCollection } from './runner-environment.client.collection';

describe('RunnerEnvironmentClientCollection:', () => {
    test('should complete the queue once when a mapper throws synchronously', async () => {
        const collection = new RunnerEnvironmentClientCollection();
        const firstDestroy = vi.fn(() => {
            throw new Error('FIRST_DESTROY_ERROR');
        });
        const secondDestroy = vi.fn(() => {
            throw new Error('SECOND_DESTROY_ERROR');
        });
        // The collection only uses destroy(), so a full environment client is not needed.
        const addClient = (destroy: () => Promise<void>) => {
            collection.add({ destroy } as unknown as RunnerEnvironmentClient);
        };
        addClient(firstDestroy);
        addClient(secondDestroy);
        const errorFactory = vi.fn((originalErrors: unknown[]) => new RunnerDestroyError({ originalErrors }));
        const errorCollector = new ErrorCollector(errorFactory);

        await expect(collection.destroy(errorCollector)).rejects.toBeInstanceOf(RunnerDestroyError);

        expect(firstDestroy).toHaveBeenCalledOnce();
        expect(secondDestroy).toHaveBeenCalledOnce();
        expect(errorFactory).toHaveBeenCalledOnce();
        expect(errorFactory.mock.calls[0][0]).toHaveLength(2);
    });
});
