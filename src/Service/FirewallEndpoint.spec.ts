import {expect, test} from 'vitest';
import {ITransport} from '../Http/Transport/ITransport.js';
import {FirewallEndpoint} from './FirewallEndpoint.js';

function transport(response: unknown): ITransport {
    return {
        isDebugEnabled: (): boolean => false,
        reportParseError: (): void => undefined,
        request: async (): Promise<unknown> => response,
    } as unknown as ITransport;
}

test.each([true, false])('createIpRule returns what the API answered (%s)', async (success: boolean) => {
    expect(await new FirewallEndpoint(transport({success})).createIpRule('192.0.2.1', 'block')).toBe(success);
});
