import { describe, expect, test, vi } from 'vitest';
import { DisconnectReason } from '../connections/base/disconnect-reason';
import { WindowMessageEventConnectionChannel } from './window-message-event.connection-channel';

describe('WindowMessageEventConnectionChannel origin validation:', () => {
    test('should accept only an exact origin match', () => {
        class FakeWindowMessageEventTarget {
            public messageHandler?: (event: MessageEvent) => void;

            public addEventListener(_type: 'message', handler: (event: MessageEvent) => void): void {
                this.messageHandler = handler;
            }

            public removeEventListener(_type: 'message', handler: (event: MessageEvent) => void): void {
                if (this.messageHandler === handler) {
                    this.messageHandler = undefined;
                }
            }

            public postMessage(): void {
                // stub
            }
        }

        const eventListenerTarget = new FakeWindowMessageEventTarget();
        const postMessageTarget = new FakeWindowMessageEventTarget();
        const channel = new WindowMessageEventConnectionChannel({
            eventListenerTarget,
            postMessageTarget,
            targetOrigin: 'https://example.com',
        });
        const actionHandler = vi.fn();
        channel.actionHandlerController.addHandler(actionHandler);
        channel.run();

        const action = { type: 'TEST_ACTION' };
        const messageHandler = eventListenerTarget.messageHandler;
        if (!messageHandler) {
            throw new Error('Message handler was not registered');
        }

        messageHandler(new MessageEvent('message', {
            origin: 'https://example.com.evil.com',
            data: action,
        }));
        expect(actionHandler).not.toHaveBeenCalled();

        messageHandler(new MessageEvent('message', {
            origin: 'https://example.com',
            data: action,
        }));
        expect(actionHandler).toHaveBeenCalledOnce();
        expect(actionHandler).toHaveBeenCalledWith(action);

        channel.destroy({ disconnectReason: DisconnectReason.ResolverDestroyed });
    });
});
