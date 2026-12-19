import { apartResolversFactories } from '../resolver-list';

type AllApartResolverFactories = typeof apartResolversFactories;
export type ApartResolverMode = keyof AllApartResolverFactories;

export type ApartResolverCase<Mode extends ApartResolverMode = ApartResolverMode> = {
    mode: Mode;
    resolverFactory: AllApartResolverFactories[Mode];
};

const allApartResolverCases = (Object.keys(apartResolversFactories) as ApartResolverMode[]).map(
    mode => ({
        mode,
        resolverFactory: apartResolversFactories[mode],
    }),
);

export function getApartResolverCases(): ApartResolverCase[] {
    return allApartResolverCases;
}
