import {expect, test} from 'vitest';
import {ClientError} from '../Http/ClientError.js';
import {ITransport} from '../Http/Transport/ITransport.js';
import {AdapterConnectionEndpoint} from './AdapterConnectionEndpoint.js';

function endpoint(answer: () => unknown): {connections: AdapterConnectionEndpoint; sent: unknown[]} {
    const sent: unknown[] = [];
    const transport = {
        isDebugEnabled: (): boolean => false,
        reportParseError: (): void => undefined,
        request: async (action: string, parameters: unknown, method: string): Promise<unknown> => {
            sent.push({action, parameters, method});
            return answer();
        },
    } as unknown as ITransport;
    return {connections: new AdapterConnectionEndpoint(transport), sent};
}

test('runOperation sends the arguments as they are named and returns the result', async () => {
    const {connections, sent} = endpoint(() => ({data: {status: 'registered', consultation_number: null}}));

    expect(await connections.runOperation('con1', 'listRules', {zoneId: 'z1', perPage: 5})).toEqual({status: 'registered', consultation_number: null});
    expect(sent).toEqual([{
        action: '/services/con1/listRules', method: 'POST', parameters: {operation: 'listRules', params: {zoneId: 'z1', perPage: 5}},
    }]);
});

test('runOperation returns a result that is no object, or nothing', async () => {
    expect(await endpoint(() => ({data: 'Hello'})).connections.runOperation('con1', 'prompt')).toBe('Hello');
    expect(await endpoint(() => ({data: null})).connections.runOperation('con1', 'prompt')).toBeNull();
});

test('runOperation throws for an unknown connection', async () => {
    const {connections} = endpoint(() => { throw Object.assign(new Error('Not found'), {httpStatus: 404}); });
    await expect(connections.runOperation('con1', 'prompt')).rejects.toThrow();
});

test('runOperation says what was not found, in the words of the API', async () => {
    const {connections} = endpoint(() => {
        const error: ClientError = new ClientError('Not Found', 404);
        error.response = {data: {error: {type: 'invalid_request_error', code: 'resource_missing', message: 'Light not found: 7'}}} as never;
        throw error;
    });

    await expect(connections.runOperation('con1', 'getLight')).rejects.toMatchObject({httpStatus: 404, code: 'resource_missing', message: 'Light not found: 7'});
});
