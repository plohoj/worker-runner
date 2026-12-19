import { RunnerResolverHost } from "@worker-runner/promise";
import { describe, expect, test, vi } from 'vitest';
import { getApartResolverCases } from '../support/utils/get-apart-resolver-cases';

describe.for(getApartResolverCases())('$mode', ({ resolverFactory }) => {
    test('delayed connection:', async () => {
        const apartResolversManager = resolverFactory({
            hostConfig: { runners: [] },
        });
        // eslint-disable-next-line @typescript-eslint/unbound-method
        const originalRunMethod = apartResolversManager.host.run;
        vi.spyOn(apartResolversManager.host, 'run').mockImplementation(function(this: typeof RunnerResolverHost) {
            setTimeout(originalRunMethod.bind(this), 4);
        });

        await expect(apartResolversManager.run()).resolves.toBeUndefined();

        await apartResolversManager.destroy();
    });
});
