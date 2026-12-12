import { TransferRunnerData } from '@worker-runner/core';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { each } from '../support/utils/each';
import { pickResolverFactories } from '../support/utils/pick-resolver-factories';
import { WithTransferableRunnerStub } from '../fixtures/stubs/with-transferable-data.stub';

// TODO should work with ...pickResolverFactories('Local', 'MessageChannel') 
each({...pickResolverFactories('Worker'), ...pickResolverFactories('Iframe')}, (mode, resolverFactory) =>
    describe(`${mode} Transfer data:`, () => {
        const resolver = resolverFactory();

        beforeAll(async () => {
            await resolver.run();
        });

        afterAll(async () => {
            await resolver.destroy();
        });

        test('by constructor', async () => {
            const int8Array = new Int8Array(1);
            const initialNumber = 13;
            int8Array[0] = initialNumber;
            const withTransferableRunnerStub = await resolver.resolve(WithTransferableRunnerStub,
                new TransferRunnerData(int8Array.buffer, [int8Array.buffer]));
            try {
                expect(int8Array[0]).toBeUndefined();
            // eslint-disable-next-line no-empty
            } catch {}
            expect(int8Array.length).toBe(0);
            const arrayBuffer = await withTransferableRunnerStub.transferArrayBuffer();
            const int8ArrayResponse = new Int8Array(arrayBuffer);
            expect(int8ArrayResponse[0]).toBe(initialNumber);
            expect(int8ArrayResponse.length).toBe(1);
        });

        test('by arguments', async () => {
            const int8Array = new Int8Array(1);
            const initialNumber = 11;
            int8Array[0] = initialNumber;
            const withTransferableRunnerStub = await resolver.resolve(WithTransferableRunnerStub);
            await withTransferableRunnerStub
                .setArrayBuffer(new TransferRunnerData(int8Array.buffer, [int8Array.buffer]));
            try {
                expect(int8Array[0]).toBeUndefined();
            // eslint-disable-next-line no-empty
            } catch {}
            expect(int8Array.length).toBe(0);
            const arrayBuffer = await withTransferableRunnerStub.transferArrayBuffer();
            const int8ArrayResponse = new Int8Array(arrayBuffer);
            expect(int8ArrayResponse[0]).toBe(initialNumber);
            expect(int8ArrayResponse.length).toBe(1);
        });
    }),
);

