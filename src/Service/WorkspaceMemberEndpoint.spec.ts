import {expect, test} from 'vitest';
import {ITransport} from '../Http/Transport/ITransport.js';
import {WorkspaceMember} from '../Model/Workspace/WorkspaceMember.js';
import {WorkspaceMemberEndpoint} from './WorkspaceMemberEndpoint.js';

const row = {id: 'member', workspace: 'ws', email: 'a@example.test', name: 'A', role: 'role', state: 'active', invite: false, last_login: null};

const load = async (types: string[] | null, data: object[]): Promise<{url: string; members: WorkspaceMember[]}> => {
    let url: string = '';
    const transport = {
        isDebugEnabled: (): boolean => false,
        reportParseError: (): void => undefined,
        request: async (action: {build(): string} | string): Promise<unknown> => {
            url = typeof action === 'string' ? action : action.build();
            return {data, has_more: false};
        },
    } as unknown as ITransport;
    const result = await new WorkspaceMemberEndpoint(transport).getByWorkspace('ws', null, types);
    return {url, members: result.getData()};
};

test('asks for the given types only', async () => {
    expect((await load(null, [])).url).toBe('workspaces/ws/members');
    expect((await load(['user', 'service'], [])).url).toBe('workspaces/ws/members?type=user&type=service');
});

test('reads the type, also one it does not know, and takes a missing one for a person', async () => {
    const {members} = await load(null, [{...row, type: 'service'}, {...row, type: 'agent'}, row]);
    expect(members.map((member: WorkspaceMember) => member.type)).toEqual(['service', 'agent', 'user']);
});
