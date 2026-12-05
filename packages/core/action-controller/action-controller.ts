import { IBaseConnectionChannel, IBaseConnectionChannelDestroyOptions } from '../connection-channels/base.connection-channel';
import { DisconnectReason } from '../connections/base/disconnect-reason';
import { ConnectionClosedError } from '../errors/runner-errors';
import { WorkerRunnerError } from '../errors/worker-runner-error';
import { ActionHandler, IAction, IActionWithId } from '../types/action';
import { DisconnectErrorFactory } from '../types/disconnect-error-factory';
import { EventHandlerController } from '../utils/event-handler-controller';
import { IdentifierGenerator, WorkerRunnerIdentifier } from '../utils/identifier-generator';

export interface IPromiseMethods<T = unknown, E = unknown> {
    resolve: (data: T) => void;
    reject: (error: E) => void;
}

export interface IActionControllerConfig {
    connectionChannel: IBaseConnectionChannel;
    disconnectErrorFactory?: DisconnectErrorFactory;
}

/**
 * Wrapper over the base implementation of the action exchange methods {@link IBaseConnectionChannel}.
 * Implements an action identification.
 * Allows to get a promise for actions that are guaranteed to receive one response action.
 * Also allows to track actions by type or ID.
 */
export class ActionController {
    /** Same as {@link sendAction}, but additionally requires an id field */
    public readonly sendActionResponse: 
        <T extends IAction>(action: T & IActionWithId, transfer?: Transferable[]) => void;
    public readonly actionHandlerController: EventHandlerController<IAction>;
    public readonly connectionChannel: IBaseConnectionChannel;

    private readonly disconnectErrorFactory: DisconnectErrorFactory;
    private readonly handlersByIdMap = new Map<WorkerRunnerIdentifier, Set<ActionHandler<IActionWithId>>>();
    private readonly resolveActionRejectSet = new Set<(error: unknown) => void>(); 
    // TODO Action Id controller to solve the problem of id intersection when using one worker in several resolvers
    private readonly identifierGenerator = new IdentifierGenerator();

    constructor(config: IActionControllerConfig) {
        this.connectionChannel = config.connectionChannel;
        this.sendActionResponse = this.sendAction;
        this.actionHandlerController = config.connectionChannel.actionHandlerController;
        this.disconnectErrorFactory = config.disconnectErrorFactory
            || (options => new ConnectionClosedError(options)) satisfies DisconnectErrorFactory;
        this.connectionChannel.destroyStartHandlerController.addHandler(this.destroyHandler);
        this.connectionChannel.destroyFinishHandlerController.addHandler(this.destroyHandler);
    }

    public async resolveAction<I extends IAction = IAction, O extends IAction = IAction>(
        action: I,
        transfer?: Transferable[],
    ): Promise<O & IActionWithId> {
        const { disconnectReason } = this.connectionChannel;
        if (disconnectReason) {
            throw this.disconnectErrorFactory({ disconnectReason });
        }
        const actionId = this.generateActionIdentifier();
        const actionWidthId: IActionWithId = {
            ...action,
            id: actionId,
        };
        const response$ = new Promise<O & IActionWithId>((resolve, reject) => {
            const modifiedReject = (error: unknown) => {
                this.removeActionHandlerById(actionId, handler);
                // eslint-disable-next-line @typescript-eslint/prefer-promise-reject-errors
                reject(error);
            }
            const handler = (actionResponse: O & IActionWithId) => {
                this.resolveActionRejectSet.delete(modifiedReject);
                this.removeActionHandlerById(actionId, handler);
                resolve(actionResponse);
            }
            this.addActionHandlerById(actionId, handler)
            this.resolveActionRejectSet.add(modifiedReject);
        });
        this.connectionChannel.sendAction(actionWidthId, transfer);
        return response$;
    }

    public sendAction = <T extends IAction>(action: T, transfer?: Transferable[]): void => {
        const { disconnectReason } = this.connectionChannel;
        if (disconnectReason) {
            throw this.disconnectErrorFactory({ disconnectReason });
        }
        this.connectionChannel.sendAction(action, transfer);
    }

    /** Initializes event listeners, also calls initialization for the Connection channel */
    public run(): void {
        this.actionHandlerController.addHandler(this.actionHandler);
        this.connectionChannel.run();
    }

    /** Stops listening to all events and calls the destroy method on the Connection channel */
    public destroy(options: IBaseConnectionChannelDestroyOptions): void {
        this.connectionChannel.destroy(options);
    }

    /** Interrupt resolving all actions and throw an error */
    public rejectResolvingAllActions(error: WorkerRunnerError): void {
        for (const reject of this.resolveActionRejectSet) {
            reject(error);
        }
        this.resolveActionRejectSet.clear();
    }

    public generateActionIdentifier(): WorkerRunnerIdentifier {
        return this.identifierGenerator.generate();
    }

    private addActionHandlerById<A extends IAction>(actionId: WorkerRunnerIdentifier, handler: ActionHandler<A>): void {
        let handlers: Set<ActionHandler<IActionWithId>> | undefined = this.handlersByIdMap.get(actionId);
        if (!handlers) {
            handlers = new Set();
            this.handlersByIdMap.set(actionId, handlers);
        }
        handlers.add(handler satisfies ActionHandler<A> as unknown as ActionHandler);
    }

    private removeActionHandlerById<A extends IAction>(actionId: WorkerRunnerIdentifier, handler: ActionHandler<A>): void {
        const handlers: Set<ActionHandler<IActionWithId>> | undefined = this.handlersByIdMap.get(actionId);
        if (!handlers) {
            return;
        }
        handlers.delete(handler satisfies ActionHandler<A> as unknown as ActionHandler);
        if (handlers.size === 0) {
            this.handlersByIdMap.delete(actionId);
        }
    }

    private readonly actionHandler = (action: IActionWithId): void => {
        const handlers = this.handlersByIdMap.get(action.id) || [];
        for (const handler of handlers) {
            handler(action);
        }
    };

    private destroyHandler = (disconnectReason: DisconnectReason): void => {
        this.handlersByIdMap.clear();
        this.rejectResolvingAllActions(this.disconnectErrorFactory({ disconnectReason }));
    }
}
