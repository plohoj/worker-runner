
export class ErrorStubRunner {
    constructor(errorMessage?: string) {
        if (errorMessage) {
            // eslint-disable-next-line @typescript-eslint/only-throw-error
            throw errorMessage;
        }
    }

    public throwError(errorMessage: string): void {
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw errorMessage;
    }

    public throwErrorTrace(errorMessage: string): void {
        throw new Error(errorMessage);
    }

    public throwErrorInPromise(errorMessage: string, delay?: number): Promise<void> {
        if (delay) {
            // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
            return new Promise((resolve, reject) => setTimeout(() => reject(errorMessage), delay));
        }
        // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
        return Promise.reject(errorMessage);
    }

    public throwErrorTraceInPromise(errorMessage: string, delay?: number): Promise<void> {
        if (delay) {
            return new Promise((resolve, reject) => setTimeout(() => reject(new Error(errorMessage)), delay));
        }
        return Promise.reject(new Error(errorMessage));
    }

    public destroy(): void {
        throw new Error('DESTROY_EXCEPTION');
    }
}
