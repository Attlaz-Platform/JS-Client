import {expect, test} from 'vitest';
import {ITransport} from '../../Http/Transport/ITransport.js';
import {PriceAlertConfig} from '../Model/PriceAlertConfig.js';
import {PriceAlertEndpoint} from './PriceAlertEndpoint.js';

test('an alert is sent and read with its channel', async () => {
    let sent: unknown = null;
    const transport = {
        isDebugEnabled: (): boolean => false,
        reportParseError: (): void => undefined,
        request: async (_action: string, parameters: unknown): Promise<unknown> => {
            sent = JSON.parse(JSON.stringify(parameters));
            // As the API answers: its serializer drops `_id`
            return {id: 'alert', catalog: 'catalog', name: 'Cheaper', condition_type: 'x', channel: 'channel1'};
        },
    } as unknown as ITransport;

    const created: PriceAlertConfig | null = await new PriceAlertEndpoint(transport).createConfig('catalog', {name: 'Cheaper', conditionType: 'x', channelId: 'channel1'});

    expect(sent).toEqual({name: 'Cheaper', condition_type: 'x', channel: 'channel1'});
    expect(created?.channelId).toBe('channel1');
});
