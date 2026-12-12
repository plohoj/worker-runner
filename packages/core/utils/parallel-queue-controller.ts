import { EventHandlerController } from './event-handler-controller';
import { HalfPromisedIterator, HALF_PROMISED_ITERATOR_DONE, HalfPromisedIteratorResult } from './half-promised-iterator';

export type ConcurrentQueueCompleteFunction<T> = (event: T) => void;

export class ParallelQueueController<T> {
    public readonly eventHandlerController = new EventHandlerController<T>();
    
    private _amount = 0;
    /** The number of reserved task launch events that will be thrown in the future */
    public get amount(): number {
        return this._amount;
    }

    public reserve(): ConcurrentQueueCompleteFunction<T> {
        this._amount++;
        return (event: T) => {
            this._amount--;
            this.eventHandlerController.dispatch(event);
        }
    }

    public iterateUntilEmpty(): HalfPromisedIterator<T> {
        const events: T[] = [];
        let handleTrigger: (() => void) | undefined;
        const eventHandler = (event: T) => {
            events.push(event);
            handleTrigger?.();
        };
        this.eventHandlerController.addHandler(eventHandler);
        return (): HalfPromisedIteratorResult<T> => {
            if (events.length > 0) {
                // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                return events.shift()!;
            }
            if (this.amount === 0) {
                this.eventHandlerController.removeHandler(eventHandler);
                return HALF_PROMISED_ITERATOR_DONE;
            }
            return new Promise<T>(resolve => {
                handleTrigger = () => {
                    handleTrigger = undefined;
                    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
                    resolve(events.shift()!);
                }
            })
        }
    }
}
