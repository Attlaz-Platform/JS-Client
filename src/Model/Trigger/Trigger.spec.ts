import {expect, test} from 'vitest';
import {Trigger} from './Trigger.js';

test('a parsed trigger has its name and description', () => {
    const trigger: Trigger = Trigger.parse({
        id: 'trigger1', type: 'webhook', project_environment: 'environment1', flow: 'flow1', target: 'rfr',
        name: 'Name', description: 'Description', arguments: {}, data: [], state: 'active',
    } as never);

    expect(trigger).toMatchObject({id: 'trigger1', type: 'webhook', flowId: 'flow1', name: 'Name', description: 'Description'});
});
