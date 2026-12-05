export type JsonLike =
    | string
    | number
    | boolean
    | null
    | undefined
    | JsonLike[]
    | { [property: string]: JsonLike };

export type TransferableJsonLike =
    | string
    | number
    | boolean
    | null
    | undefined
    | Transferable
    | TransferableJsonLike[]
    | { [property: string]: TransferableJsonLike };
