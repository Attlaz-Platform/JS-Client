import {path} from '../../Http/Data/Path.js';
import {Parameters} from '../../Http/Data/Parameters.js';
import {QueryString} from '../../Http/Data/QueryString.js';
import {HttpStatus} from '../../Http/HttpStatus.js';
import {Flow, FlowChanges} from '../Model/Flow.js';
import {FlowSummary} from '../Model/FlowSummary.js';
import {CursorPagination} from '../../Model/Pagination/CursorPagination.js';
import {CollectionResult} from '../../Model/Result/CollectionResult.js';
import {ObjectResult} from '../../Model/Result/ObjectResult.js';
import {Utils} from '../../Utils.js';
import {Endpoint} from '../../Service/Endpoint.js';

export class FlowEndpoint extends Endpoint {
    public async getByProject(projectId: string, pagination: CursorPagination): Promise<CollectionResult<Flow>> {
        try {
            const queryString: QueryString = new QueryString(path('/projects/:projectId/flows', {projectId}));
            queryString.addPagination(pagination);
            const result: CollectionResult<Flow> = await this.requestCollection(queryString, Flow.parse);
            return result;
        } catch (error) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to get projects: ', error);
            }
            throw error;
        }
    }

    public async getById(flowId: string): Promise<Flow | null> {
        try {
            const result: ObjectResult<Flow> = await this.requestObject(path('/flows/:flowId', {flowId}), null, Flow.parse);

            return result.getData();
        } catch (error: any) {
            if (error.httpStatus === HttpStatus.HTTP_NOTFOUND) {
                return null;
            }
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to load flows: ' + error);
            }

            throw error;
        }
    }

    public async getFlowSummaries(projectId: string, projectEnvironmentId: string | null = null, pagination: CursorPagination | null = null): Promise<CollectionResult<FlowSummary>> {
        let parameters: Parameters = null;
        if (!Utils.isNullOrUndefined(projectEnvironmentId)) {
            parameters = {environment: projectEnvironmentId};
        }

        const queryString: QueryString = new QueryString(path('projects/:projectId/flowsummaries', {projectId}));
        if (pagination !== null) {
            queryString.addPagination(pagination);
        }

        return await this.requestCollection<FlowSummary>(queryString, FlowSummary.parse, parameters);
    }

    public async getFlowSummary(flowId: string, projectEnvironmentId: string | null = null): Promise<FlowSummary | null> {
        let parameters: Parameters = null;
        if (!Utils.isNullOrUndefined(projectEnvironmentId)) {
            parameters = {environment: projectEnvironmentId};
        }

        try {
            const rawFlowSummaries: ObjectResult<FlowSummary> = await this.requestObject(path('flows/:flowId/summaries', {flowId}), parameters, FlowSummary.parse);
            if (rawFlowSummaries.getData() === null) {
                return null;
            }
            return rawFlowSummaries.getData();
        } catch (e) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to load flow by id ' + flowId + ': ' + e);
            }

            throw e;
        }
    }

    public async save(flow: Flow): Promise<Flow> {
        try {
            const url: string = path('/projects/:projectId/flows', {projectId: flow.projectId});
            const result: ObjectResult<Flow> = await this.requestObject(url, flow, Flow.parse, 'POST');
            const updatedFlow: Flow | null = result.getData();
            if (updatedFlow === null) {
                throw new Error('Flow not updated');
            }
            return updatedFlow;
        } catch (e) {
            if (this.httpClient.isDebugEnabled()) {
                console.error('Failed to save flow: ', e);
            }
            throw e;
        }
    }

    /** Changes only the given fields. */
    public async update(flowId: string, changes: FlowChanges): Promise<Flow> {
        return await this.patchObject(path('/flows/:flowId', {flowId}), changes, Flow.parse);
    }
}
