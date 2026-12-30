import {State} from '../State.js';
import {EventType} from '../Event/EventType.js';
import {LogLevel} from '../../Logging/Model/LogLevel.js';
import {StateAware} from '../StateAware.js';
import {MetaDataAware} from '../../Core/MetaDataAware.js';
import {ApiRecord} from '../ApiRecord.js';
import {Changes} from '../Changes.js';

export class Subscriber extends MetaDataAware implements StateAware {
    public id: string;
    public eventTypes: EventType[];

    public projectEnvironmentId: string;
    public flowId: string;
    // public flowRunId: string;
    public channelIds: string[];
    public logLevelThreshold: LogLevel;
    public state: State = State.Active;

    constructor(id: string, eventTypes: EventType[], projectEnvironmentId: string, flowId: string, channelIds: string[], logLevelThreshold: LogLevel = LogLevel.Debug) {
        super();
        this.id = id;
        this.eventTypes = eventTypes;

        this.projectEnvironmentId = projectEnvironmentId;
        this.flowId = flowId;
        // this.flowRunId = flowRunId;

        this.channelIds = channelIds;
        this.logLevelThreshold = logLevelThreshold;
    }

    public static parseRaw(rawSubscriber: ApiRecord): Subscriber {
        let subscriber: Subscriber = new Subscriber(rawSubscriber.id as string, rawSubscriber.event_types as unknown as EventType[], rawSubscriber.project_environment as string, rawSubscriber.flow as string, rawSubscriber.channels as unknown as string[], rawSubscriber.log_level_threshold as LogLevel);
        subscriber = MetaDataAware.parseMetaData(subscriber, rawSubscriber);

        subscriber.state = State.fromString(rawSubscriber.state as string);

        return subscriber;
    }

    public getLogLevelThreshold(): LogLevel {
        return this.logLevelThreshold;
    }

    public hasLogLevelThreshold(): boolean {
        return this.logLevelThreshold !== null;
    }
}

export type SubscriberChanges = Changes<Subscriber, 'eventTypes' | 'channelIds' | 'logLevelThreshold' | 'state'>;
