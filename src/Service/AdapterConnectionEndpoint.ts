import {path} from '../Http/Data/Path.js';
import {AdapterConnection, AdapterConnectionChanges} from '../Model/Adapter/AdapterConnection.js';
import {parseTestConnectionResult, TestConnectionResult} from '../Model/Adapter/TestConnectionResult.js';
import {ObjectResult} from '../Model/Result/ObjectResult.js';
import {CollectionResult} from '../Model/Result/CollectionResult.js';
import {AdapterConnectionConfigurationValue} from '../Model/Adapter/AdapterConnectionConfigurationValue.js';
import {CursorPagination} from '../Model/Pagination/CursorPagination.js';
import {QueryString} from '../Http/Data/QueryString.js';
import {AdapterConnectionEvent} from '../Model/Adapter/AdapterConnectionEvent.js';
import {Endpoint} from './Endpoint.js';

export class AdapterConnectionEndpoint extends Endpoint {


    public async getConnections(projectId: string, pagination: CursorPagination): Promise<CollectionResult<AdapterConnection>> {
        try {
            const queryString: QueryString = new QueryString(path('/projects/:projectId/connections', {projectId}));
            queryString.addPagination(pagination);

            return await this.requestCollection(queryString, AdapterConnection.parse);
        } catch (error) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to load adapters: ', error);
            }

            throw error;
        }
    }

    public async getConnectionById(connectionId: string): Promise<AdapterConnection | null> {
        try {
            const url: string = path('/connections/:connectionId', {connectionId});

            const result: ObjectResult<AdapterConnection> = await this.requestObject(url, null, AdapterConnection.parse);

            return result.getData();
        } catch (error) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to load connection: ', error);
            }

            throw error;
        }
    }

    public async getConnectionByKey(projectId: string, connectionKey: string): Promise<AdapterConnection | null> {
        try {
            const url: string = path('/projects/:projectId/connections/:connectionKey', {projectId, connectionKey});

            const result: ObjectResult<AdapterConnection> = await this.requestObject(url, null, AdapterConnection.parse);

            return result.getData();
        } catch (error) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to load connection: ', error);
            }

            throw error;
        }
    }

    public async getConnectionConfiguration(connectionId: string): Promise<CollectionResult<AdapterConnectionConfigurationValue>> {
        try {
            const url: string = path('/connections/:connectionId/configuration', {connectionId});

            const parser = (raw: any): AdapterConnectionConfigurationValue => ({
                id: raw.id,
                adapterConnectionId: raw.adapter_connection,
                configurationId: raw.configuration,
                value: raw.value,
            });

            return await this.requestCollection(url, parser);
        } catch (error) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to load connection: ', error);
            }

            throw error;
        }
    }

    public async saveConnection(projectId: string, connection: AdapterConnection): Promise<AdapterConnection> {
        try {
            const url: string = path('/projects/:projectId/connections', {projectId});
            const result: ObjectResult<AdapterConnection> = await this.requestObject(url, connection, AdapterConnection.parse, 'POST');
            const updatedAdapterConnection: AdapterConnection | null = result.getData();
            if (updatedAdapterConnection === null) {
                throw new Error('AdapterConnection not updated');
            }
            return updatedAdapterConnection;
        } catch (error) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to save connection: ', error);
            }
            throw error;
        }
    }

    /** Changes only the given fields. */
    public async updateConnection(connectionId: string, changes: AdapterConnectionChanges): Promise<AdapterConnection> {
        return await this.patchObject(path('/connections/:connectionId', {connectionId}), changes, AdapterConnection.parse);
    }

    /**
     * Writes the supplied configurations and leaves the rest of the connection alone — PATCH, since
     * it is a partial update. A configuration the API does not let a client set (a provider token)
     * is untouched rather than cleared.
     *
     * Needs an API that serves the PATCH route. The POST alias this once relied on has since been
     * removed from Core-Api, so a client older than 1.104.0 can no longer write this at all.
     */
    public async saveConnectionConfiguration(connectionId: string, configuration: AdapterConnectionConfigurationValue[]): Promise<boolean> {
        try {
            const url: string = path('/connections/:connectionId/configuration', {connectionId});

            const parser = (raw: any): { saved: boolean } => ({saved: raw.saved});
            const result: ObjectResult<{
                saved: boolean
            }> = await this.requestObject(url, {configuration: configuration}, parser, 'PATCH');
            const res: { saved: boolean } | null = result.getData();
            if (res === null) {
                throw new Error('Unable to save connection configuration: wrong response from API');
            }
            return res.saved;
        } catch (error) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to save connection: ', error);
            }
            throw error;
        }
    }

    public async getConnectionEvents(connectionId: string, pagination: CursorPagination): Promise<CollectionResult<AdapterConnectionEvent>> {
        const queryString: QueryString = new QueryString(path('/adapters/connections/:connectionId/events', {connectionId}));
        queryString.addPagination(pagination);

        return await this.requestCollection(queryString, AdapterConnectionEvent.parse);
    }

    /**
     * Test an adapter connection end-to-end via Services-Api.
     *
     * Runs schema validation first (config completeness) and then invokes the
     * adapter's `testConnection()` probe. The returned result has a per-check
     * breakdown so the UI can render a step-by-step view; the overall `state`
     * is the worst of the per-check states (skipped < passed < warning < failed).
     *
     * Used by the Web App's "Test" button. Replaces the legacy
     * `POST /connections/:id/check` route on Core-Api (removed).
     */
    public async testConnection(connectionId: string): Promise<TestConnectionResult> {
        const url: string = path('/services/:connectionId/test-connection', {connectionId});
        const result: ObjectResult<TestConnectionResult> = await this.requestObject(url, null, parseTestConnectionResult, 'POST');
        const data: TestConnectionResult | null = result.getData();
        if (data === null) {
            return {state: 'skipped', checks: [], error: 'Empty response from test endpoint'};
        }
        return data;
    }

    /**
     * Run one of the connection's operations, such as `checkVatNumber`, and get its result as the API sends it:
     * with snake_case keys, and timestamps as text.
     *
     * @param params the operation's arguments, named exactly as the connector documents them
     */
    public async runOperation<T>(connectionId: string, operation: string, params: Record<string, unknown> = {}): Promise<T> {
        try {
            const url: string = path('/services/:connectionId/:operation', {connectionId, operation});
            // `_formatted`: argument names go out as they are, or `zoneId` would arrive as `zone`.
            const body: Record<string, unknown> = {_formatted: true, operation, params};
            const result: ObjectResult<{value: T}> = await this.requestObject(url, body, (raw: Record<string, any>): {value: T} => {
                if (!('data' in raw)) {
                    throw new Error('Operation result contains no data');
                }
                return {value: raw.data as T};
            }, 'POST', true, true);

            const data: {value: T} | null = result.getData();
            if (data === null) {
                throw new Error('Unable to run operation `' + operation + '`: empty response');
            }
            return data.value;
        } catch (error) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to run connection operation: ', error);
            }
            throw error;
        }
    }
}
