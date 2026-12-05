import { IAction } from '../types/action';
import { IMessageEventTarget } from '../types/targets/message-event-target';
import { BaseMessageEventListenerConnectionChannel, IBaseMessageEventListenerConnectionChannelConfig } from './base-message-event-listener.connection-channel';

export type IMessageEventConnectionChannel<T extends IMessageEventTarget> = IBaseMessageEventListenerConnectionChannelConfig<T>;

export class MessageEventConnectionChannel<T extends IMessageEventTarget> extends BaseMessageEventListenerConnectionChannel<T> {
    
    constructor(config: IMessageEventConnectionChannel<T>) {
        super(config);
    }

    protected override nativeSendAction(action: IAction, transfer?: Transferable[]): void {
        this.target.postMessage(action, transfer)
    }
}
