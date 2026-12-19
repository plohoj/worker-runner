import { allRunnerResolversFactories } from '../resolver-list';
import { RunnerResolverNamePart } from '../types/runner-resolver-name';

type AllResolverFactories = typeof allRunnerResolversFactories;
export type ResolverMode = keyof AllResolverFactories;

type ResolverModePart<Mode extends ResolverMode> =
    Mode extends `${infer PackageName}#${infer ConnectionSideName}#${infer ConnectionStrategyName}`
        ? PackageName | ConnectionSideName | ConnectionStrategyName
        : never;

type ResolverModeForParts<Parts extends RunnerResolverNamePart[]> =
    [Parts[number]] extends [never]
        ? ResolverMode
        : {
            [Mode in ResolverMode]: Parts[number] extends ResolverModePart<Mode> ? Mode : never;
        }[ResolverMode];

export type ResolverCase<Mode extends ResolverMode = ResolverMode> = {
    mode: Mode;
    resolverFactory: AllResolverFactories[Mode];
};

const allResolverCases = (Object.keys(allRunnerResolversFactories) as ResolverMode[]).map(
    mode => ({
        mode,
        resolverFactory: allRunnerResolversFactories[mode],
    }),
);

/**
 * Returns resolver cases whose `Package#Transport#Strategy` name contains every passed part.
 * For example, `getResolverCases('Local', 'MessageChannel')`.
 */
export function getResolverCases<Parts extends RunnerResolverNamePart[]>(
    ...parts: Parts
): ResolverCase<ResolverModeForParts<Parts>>[] {
    return allResolverCases.filter(({ mode }) => {
        const modeParts = new Set(mode.split('#'));
        return parts.every(part => modeParts.has(part));
    }) as ResolverCase<ResolverModeForParts<Parts>>[];
}
