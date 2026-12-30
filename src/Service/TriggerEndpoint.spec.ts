import {expect, test} from 'vitest';
import {ITransport} from '../Http/Transport/ITransport.js';
import {Trigger} from '../Model/Trigger/Trigger.js';
import {TriggerEndpoint} from './TriggerEndpoint.js';

const stored = {
    id: 'trigger', type: 'schedule', flow: 'flow', project_environment: 'environment', state: 'inactive',
    name: 'Nightly', description: 'Runs at night',
    arguments: {zoneId: 'z', camelCase: 1, order_id: 3, nested: {productIds: [1]}},
    data: [{key: 'expression', value: '0 1 * * *'}],
};

test('saving a loaded trigger sends back what was stored, argument names included', async () => {
    let action: string = '';
    let sent: unknown = null;
    const transport = {
        isDebugEnabled: (): boolean => false,
        reportParseError: (): void => undefined,
        request: async (requestedAction: string, parameters: unknown): Promise<unknown> => {
            action = requestedAction;
            sent = JSON.parse(JSON.stringify(parameters));
            return stored;
        },
    } as unknown as ITransport;

    await new TriggerEndpoint(transport).save(Trigger.parse(stored));

    expect(action).toBe('/flows/flow/triggers');
    expect(sent).toEqual(stored);
});
