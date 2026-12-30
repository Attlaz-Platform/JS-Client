import {expect, test} from 'vitest';
import {CatalogProduct} from '../Catalog/Model/CatalogProduct.js';
import {CatalogProductEndpoint} from '../Catalog/Service/CatalogProductEndpoint.js';
import {QualityEndpoint} from '../DataQuality/Service/QualityEndpoint.js';
import {FlowRunStatus} from '../Flow/Model/FlowRunStatus.js';
import {FlowEndpoint} from '../Flow/Service/FlowEndpoint.js';
import {FlowRunEndpoint} from '../Flow/Service/FlowRunEndpoint.js';
import {ClientError} from '../Http/ClientError.js';
import {ITransport} from '../Http/Transport/ITransport.js';
import {PriceAlertEndpoint} from '../MarketPulse/Service/PriceAlertEndpoint.js';
import {PricingEndpoint} from '../MarketPulse/Service/PricingEndpoint.js';
import {VendorProductEndpoint} from '../MarketPulse/Service/VendorProductEndpoint.js';
import {DataValueCollection} from '../Model/DataValueCollection.js';
import {State} from '../Model/State.js';
import {AccessTokenEndpoint} from './AccessTokenEndpoint.js';
import {AdapterConnectionEndpoint} from './AdapterConnectionEndpoint.js';
import {ChannelEndpoint} from './ChannelEndpoint.js';
import {ProjectEndpoint} from './ProjectEndpoint.js';
import {ProjectEnvironmentEndpoint} from './ProjectEnvironmentEndpoint.js';
import {SourcesAccountEndpoint} from './SourcesAccountEndpoint.js';
import {SubscriberEndpoint} from './SubscriberEndpoint.js';
import {TriggerEndpoint} from './TriggerEndpoint.js';
import {UserEndpoint} from './UserEndpoint.js';
import {WorkspaceMemberEndpoint} from './WorkspaceMemberEndpoint.js';

/** Enough of every record for its parser. */
const answer = {id: 'x', state: 'active', type: 'prod', status: 'unknown', parallel_limit: 0, priority: 'medium', log_stream: '3MjoJlNzt8z1Rdg7utN6gjv9W8o', data: []};

/** What an update sends: method, path and body. */
const sentBy = async (update: (transport: ITransport) => Promise<unknown>, response: unknown = answer): Promise<unknown[]> => {
    let sent: unknown[] = [];
    await update({
        isDebugEnabled: (): boolean => false,
        reportParseError: (_message: string, context: {error: unknown}): void => {
            throw context.error;
        },
        request: async (action: string, parameters: unknown, method: string): Promise<unknown> => {
            sent = [method, action, JSON.parse(JSON.stringify(parameters))];
            return response;
        },
    } as unknown as ITransport);
    return sent;
};

const updates: [string, (transport: ITransport) => Promise<unknown>, string, object, unknown?][] = [
    ['flow', async (t) => await new FlowEndpoint(t).update('x', {isDirect: true, codeSourceId: null, runnerPoolId: 'pool'}), '/flows/x', {is_direct: true, code_source: null, runner_pool: 'pool'}],
    ['project', async (t) => await new ProjectEndpoint(t).update('x', {defaultEnvironmentId: 'e'}), '/projects/x', {default_environment: 'e'}],
    ['environment', async (t) => await new ProjectEnvironmentEndpoint(t).update('x', {parentId: null, defaultRunnerPoolId: 'pool'}), '/projectenvironments/x', {parent: null, default_runner_pool: 'pool'}],
    ['channel', async (t) => await new ChannelEndpoint(t).update('x', {workspaces: ['w'], singleUse: true, isPrivate: false}), '/channels/x', {workspaces: ['w'], single_use: true, is_private: false}, {...answer, type: 'email'}],
    ['subscriber', async (t) => await new SubscriberEndpoint(t).update('x', {channelIds: ['c'], eventTypes: []}), '/subscribers/x', {channels: ['c'], event_types: []}],
    ['code source', async (t) => await new SourcesAccountEndpoint(t).updateCodeSource('x', {codeSourceAccountId: 'a', description: null}), '/codesources/x', {code_source_account: 'a', description: null}],
    ['connection', async (t) => await new AdapterConnectionEndpoint(t).updateConnection('x', {name: null}), '/connections/x', {name: null}],
    ['user', async (t) => await new UserEndpoint(t).update('x', {time_zone: 'UTC', phone: null}), '/users/x', {time_zone: 'UTC', phone: null}],
    ['member', async (t) => await new WorkspaceMemberEndpoint(t).updateMember('w', 'x', {roleId: 'r'}), '/workspaces/w/members/x', {role: 'r'}],
    ['trigger', async (t) => await new TriggerEndpoint(t).update('x', {arguments: {zoneId: 1}, data: DataValueCollection.fromObject([{key: 'expression', value: '* * * * *'}])}),
        '/triggers/x', {arguments: {zoneId: 1}, data: [{key: 'expression', value: '* * * * *'}]}],
    ['trigger without data', async (t) => await new TriggerEndpoint(t).update('x', {state: State.Inactive, description: null}), '/triggers/x', {state: 'inactive', description: null}],
    ['flow run', async (t) => await new FlowRunEndpoint(t).updateFlowRun('x', FlowRunStatus.Complete, new Date('2026-05-01T10:30:00Z')), '/flowruns/x', {status: FlowRunStatus.Complete, time: '2026-05-01T10:30:00.000Z'}],
    ['access token', async (t) => await new AccessTokenEndpoint(t).update('x', 'New'), '/access-tokens/x', {name: 'New'}, {...answer, created_at: '2026-05-01T10:30:00.000Z', last_used_at: null, expires_at: null}],
];

test.each(updates)('updating a %s sends only what is given', async (_name, update, path, body, response) => {
    expect(await sentBy(update, response)).toEqual(['PATCH', path, body]);
});

test('a field that is undefined is not sent, because null would clear it', async () => {
    expect(await sentBy(async (t) => await new FlowEndpoint(t).update('x', {name: 'New', description: undefined}))).toEqual(['PATCH', '/flows/x', {name: 'New'}]);
});

test('a whole record is refused by the type', async () => {
    // @ts-expect-error A record has an id
    await sentBy(async (t) => await new FlowEndpoint(t).update('x', {id: 'x', name: 'New'}));
});

test('an update of a record that does not exist says so', async () => {
    const error: ClientError = Object.assign(new ClientError('Not found', 404), {response: {data: {error: {message: 'Flow does not exist'}}}});
    const transport = {isDebugEnabled: (): boolean => false, request: async (): Promise<unknown> => await Promise.reject(error)} as unknown as ITransport;
    await expect(new FlowEndpoint(transport).update('x', {name: 'New'})).rejects.toThrow('Flow does not exist');
});

test('a vendor product sends only the given fields, and nothing for undefined', async () => {
    expect(await sentBy(async (t) => await new VendorProductEndpoint(t).updateFields('v', 'x', {originalPrice: null, stockStatus: 'in_stock', brand: undefined}))).toEqual([
        'PATCH', '/pulse/vendors/v/products/x', [{op: 'add', path: 'original_price', value: null}, {op: 'add', path: 'stock_status', value: 'in_stock'}],
    ]);
});

test('a vendor product refuses a field that cannot be updated', async () => {
    // @ts-expect-error Not a field of the update
    await expect(sentBy(async (t) => await new VendorProductEndpoint(t).updateFields('v', 'x', {identifier: 'new'}))).rejects.toThrow('`identifier` is not a field');
});

test.each<[string, (transport: ITransport) => Promise<unknown>, object]>([
    ['pricing rule', async (t) => await new PricingEndpoint(t).updateRule('x', {name: 'New', floorPrice: null, productGroup: undefined}), {name: 'New', floor_price: null}],
    ['price alert', async (t) => await new PriceAlertEndpoint(t).updateConfig('x', {name: 'New', productGroup: undefined}), {name: 'New'}],
    ['dataset', async (t) => await new QualityEndpoint(t).updateDataset('x', {name: 'New', autoCloseMode: undefined}), {name: 'New'}],
])('a %s sends nothing for undefined', async (_name, update, body) => {
    expect((await sentBy(update))[2]).toEqual(body);
});

test.each<[string, (transport: ITransport) => Promise<unknown>]>([
    ['vendor product', async (t) => await new VendorProductEndpoint(t).updateFields('v', 'x', {name: 'New'})],
    ['catalog product', async (t) => await new CatalogProductEndpoint(t).update(CatalogProduct.parse({id: 'x', catalog: 'c', identifier: 'i'}))],
])('updating a %s that does not exist is an error', async (_name, update) => {
    const transport = {
        isDebugEnabled: (): boolean => false,
        request: async (): Promise<unknown> => await Promise.reject(Object.assign(new Error('Product not found'), {httpStatus: 404})),
    } as unknown as ITransport;

    await expect(update(transport)).rejects.toThrow('Product not found');
});
