import { Nominal } from '../../../types/nominal';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
declare const directionConnectionIdentifierField: unique symbol;
export type DirectionConnectionIdentifierField = string & Nominal<typeof directionConnectionIdentifierField>;

export interface IDirectionConnectionIdentifierFields {
    from: DirectionConnectionIdentifierField;
}
