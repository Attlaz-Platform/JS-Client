import {expect, test} from 'vitest';
import {ITransport} from '../Http/Transport/ITransport.js';
import {StorageType} from '../Model/Storage/StorageType.js';
import {StorageEndpoint} from './StorageEndpoint.js';

function transport(response: unknown): ITransport {
    return {
        isDebugEnabled: (): boolean => false,
        reportParseError: (): void => undefined,
        request: async (): Promise<unknown> => response,
    } as unknown as ITransport;
}

test.each([true, false])('clearBucket returns what the API answered (%s)', async (deleted: boolean) => {
    expect(await new StorageEndpoint(transport({deleted})).clearBucket('env1', StorageType.Cache, 'bucket')).toBe(deleted);
});
