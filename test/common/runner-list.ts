import { AnyRunnerIdentifier } from '@worker-runner/core';
import { ErrorStubRunner } from './stubs/error-stub.runner';
import { ExecutableStubRunner, EXECUTABLE_STUB_RUNNER_TOKEN } from './stubs/executable-stub.runner';
import { ExtendedStubRunner, EXTENDED_STUB_RUNNER_TOKEN } from './stubs/extended-stub.runner';
import { RxStubRunner } from './stubs/rx-stub.runner';
import { WithLocalResolverStub } from './stubs/with-local-resolver-stub.runner';
import { WithOtherInstanceStubRunner } from './stubs/with-other-instance-stub.runner';
import { WithTransferableRunnerStub } from './stubs/with-transferable-data.stub';

export const runners = [
    ErrorStubRunner,
    {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
        token: EXECUTABLE_STUB_RUNNER_TOKEN as typeof EXECUTABLE_STUB_RUNNER_TOKEN,
        runner: ExecutableStubRunner,
    },
    {
        // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-assertion
        token: EXTENDED_STUB_RUNNER_TOKEN as typeof EXTENDED_STUB_RUNNER_TOKEN,
        runner: ExtendedStubRunner
    },
    WithOtherInstanceStubRunner,
    RxStubRunner,
    WithLocalResolverStub,
    WithTransferableRunnerStub,
] satisfies AnyRunnerIdentifier[];
