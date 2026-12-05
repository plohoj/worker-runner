import { Nominal } from '../types/nominal';

// eslint-disable-next-line @typescript-eslint/no-unused-vars
declare const pluginCannotProcessData: unique symbol;
type PluginCannotProcessData = Nominal<typeof pluginCannotProcessData>;
/** A flag that means that this plugin cannot process data */
export const PLUGIN_CANNOT_PROCESS_DATA: PluginCannotProcessData = Object.freeze({
    nominal: 'PLUGIN_CANNOT_PROCESS_DATA',
}) as unknown as PluginCannotProcessData;
