import {expect, test} from 'vitest';
import {FlowEndpoint} from '../Flow/Service/FlowEndpoint.js';
import {ClientError} from '../Http/ClientError.js';
import {ITransport} from '../Http/Transport/ITransport.js';
import {DataValueCollection} from '../Model/DataValueCollection.js';
import {State} from '../Model/State.js';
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
const answer = {id: 'x', state: 'active', type: 'prod', status: 'unknown', parallel_limit: 0, data: []};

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
