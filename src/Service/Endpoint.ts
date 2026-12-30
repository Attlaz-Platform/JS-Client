import {ClientError} from '../Http/ClientError.js';
import {Parameters} from '../Http/Data/Parameters.js';
import {QueryString} from '../Http/Data/QueryString.js';
import {HttpStatus} from '../Http/HttpStatus.js';
import {ITransport} from '../Http/Transport/ITransport.js';
import {DataValueCollection} from '../Model/DataValueCollection.js';
import {ApiError} from '../Model/Error/ApiError.js';
import {CollectionResult} from '../Model/Result/CollectionResult.js';
import {ObjectResult} from '../Model/Result/ObjectResult.js';
import {ObjectWrapper} from '../Model/Result/ObjectWrapper.js';
import {Utils} from '../Utils.js';

export abstract class Endpoint {
    protected httpClient: ITransport;

    public constructor(httpClient: ITransport) {
        this.httpClient = httpClient;
    }

    /**
     * Prepare a request body for sending. Normally the keys are rewritten to the API's snake_case /
     * id-stripped convention (see {@link formatParameters}). A caller that has already shaped the
     * body — or that carries an opaque payload whose keys must NOT be rewritten, such as a flow
     * run's `arguments` — sets `_formatted: true`; then the body is sent verbatim (minus the marker).
     * A JSON-patch body is an array, so it carries the marker as a property rather than a key.
     */
    private prepareParameters(parameters: Parameters): Parameters {
        if (parameters !== null && typeof parameters === 'object' && (parameters as { _formatted?: unknown })._formatted === true) {
            if (Array.isArray(parameters)) {
                return [...parameters];
            }
            const {_formatted, ...rest} = parameters as Record<string, unknown>;
            return rest;
        }
        return this.formatParameters(parameters);
    }

    private formatParameters(data: any | null = null): any {
        if (data === null || data === undefined) {
            return null;
        }

        if (Array.isArray(data)) {
            const result: any[] = [];
            for (const value of data) {
                result.push(this.formatParameters(value));
            }
            return result;
        }

        if (Utils.isDate(data)) {
            return data.toISOString();
        }

        if (typeof data === 'object') {
            // Serializes to a structure whose keys and nested values still need formatting, so it
            // is handled before the plain jsonSerialize() branch below. An EntityId (LogStreamId,
            // CatalogId, …) serializes to a bare string and needs no recursion — the duck-typed
            // branch covers those.
            if (data instanceof DataValueCollection) {
                return this.formatParameters(data.jsonSerialize());
            }

            if (data instanceof QueryString) {
                return data.getParameters();
            }

            // Duck-type check for JsonSerializable: avoids fragile instanceof checks across
            // ESM module boundaries where class identity can differ between realms.
            if (typeof (data as any).jsonSerialize === 'function') {
                return (data as any).jsonSerialize();
            }

            const result: any = {};

            for (const [key, value] of Object.entries(data)) {
                const formattedKey: string = this.formatKey(key);

                result[formattedKey] = this.formatParameters(value);
            }
            return result;
        }

        return data;
    }

    private formatKey(key: string): string {
        let formattedKey: string = key.replace(/([A-Z])/g, ' $1');
        formattedKey = formattedKey.split(' ').join('_').toLowerCase();
        // Intentional: the API expects bare resource names, not ID-suffixed ones.
        // e.g. TypeScript `environmentId` → snake_case `environment_id` → API param `environment`
        if (formattedKey.endsWith('_id')) {
            formattedKey = formattedKey.substring(0, formattedKey.length - '_id'.length);
        }
        // Intentional: same convention for plural IDs.
        // e.g. `categoryIds` → `category_ids` → `categorys` (TODO: handle irregular plurals properly)
        if (formattedKey.endsWith('_ids')) {
            formattedKey = formattedKey.substring(0, formattedKey.length - '_ids'.length) + 's';
        }

        return formattedKey;
    }

    /** Raw response bytes for this action — see `ITransport.requestBytes`. */
    public async requestBytes(action: string, parameters: Parameters = null, method: string = 'GET', signWithOauthToken: boolean = true, headers: Record<string, string> = {}): Promise<Uint8Array> {
        return await this.httpClient.requestBytes(action, parameters, method, signWithOauthToken, headers);
    }

    /**
     * Send raw bytes as the request body. Metadata rides headers because the body IS the value —
     * there is no envelope left to put it in.
     */
    public async requestBinary(action: string, value: Uint8Array, headers: Record<string, string> = {}): Promise<void> {
        await this.httpClient.requestBytes(action, value, 'POST', true, headers);
    }

    public async requestCollection<T>(action: string | QueryString, parser: (input: any) => T, parameters: Parameters = null, method: string = 'GET', signWithOauthToken: boolean = true): Promise<CollectionResult<T>> {
        parameters = this.prepareParameters(parameters);

        if (action instanceof QueryString) {
            action = action.build();
        }
        let requestResponse: any;
        try {
            requestResponse = await this.httpClient.request(action, parameters, method, signWithOauthToken);

        } catch (error) {
            throw this.toApiError(error);
        }

        const result: CollectionResult<T> = new CollectionResult<T>();

        /**
         * Parse data
         */
        if (requestResponse === null || requestResponse === undefined) {
            throw new Error('Unable to parse collection: response is empty for action `[' + method + '] ' + action + '`');
        }
        if (!Object.prototype.hasOwnProperty.call(requestResponse, 'data') || requestResponse.data === undefined) {
            throw new Error('Unable to parse collection: data is not defined in response from action `[' + method + '] ' + action + '`');
        }
        if (!Object.prototype.hasOwnProperty.call(requestResponse, 'has_more') || requestResponse.has_more === undefined) {
            throw new Error('Unable to parse collection: hasMore is not defined in response from action `[' + method + '] ' + action + '`');
        }

        const hasMore: boolean = Utils.isTrue(requestResponse.has_more);

        result.setData(this.parseCollection<T>(requestResponse.data, parser), hasMore);

        return result;
    }

    /** A 404 gives a result without data, or with `throwOnNotFound` an error with the API's message. */
    public async requestObject<T>(
        action: string | QueryString,
        parameters: Parameters = null,
        parser: (input: Record<string, any>) => T,
        method: string = 'GET',
        signWithOauthToken: boolean = true,
        throwOnNotFound: boolean = false,
    ): Promise<ObjectResult<T>> {
        parameters = this.prepareParameters(parameters);
        if (action instanceof QueryString) {
            action = action.build();
        }
        const result: ObjectResult<T> = new ObjectResult<T>();
        let requestResponse: any;
        try {
            requestResponse = await this.httpClient.request(action, parameters, method, signWithOauthToken);
        } catch (error: unknown) {
            if (!throwOnNotFound && (error as ApiError).httpStatus === HttpStatus.HTTP_NOTFOUND) {
                result.setData(null);
                return result;
            }
            throw this.toApiError(error);

        }


        // TODO: add errors
        /**
         * Parse errors
         */
        if (requestResponse === null || requestResponse === undefined) {
            throw new ApiError('Unable to parse object: response is empty for action `[' + method + '] ' + action + '`', HttpStatus.HTTP_INTERNAL_SERVER_ERROR);
        }
        result.setData(this.parseObject<T>(requestResponse, parser));

        return result;
    }

    /** For the fields of an update: `undefined` would go out as `null`, and so clear the field. */
    protected withoutUndefined(changes: object): Record<string, unknown> {
        return Object.fromEntries(Object.entries(changes).filter(([, value]) => value !== undefined));
    }

    /** Updates a record with only the given fields. The API keeps the others; `null` clears a field. */
    protected async patchObject<T>(action: string, changes: object, parser: (input: Record<string, any>) => T): Promise<T> {
        const result: ObjectResult<T> = await this.requestObject(action, this.withoutUndefined(changes), parser, 'PATCH', true, true);
        const updated: T | null = result.getData();
        if (updated === null) {
            throw new Error('Unable to read the updated record: wrong response from API for `' + action + '`');
        }
        return updated;
    }

    private toApiError(error: unknown): ApiError {
        if (error instanceof ClientError) {
            const apiError: ApiError = new ApiError(error.message, error.httpStatus);

            if (error.response !== null && error.response !== undefined) {
                const response: {
                    data: {
                        error: {
                            type: string | undefined;
                            code: string | undefined;
                            message: string | undefined;
                            param?: string | undefined
                        } | undefined
                    } | undefined
                } = error.response as any;


                if (response.data !== null && response.data !== undefined && response.data.error !== undefined) {
                    if (response.data.error.type !== undefined) {
                        apiError.type = response.data.error.type;
                    }
                    if (response.data.error.code !== undefined) {
                        apiError.code = response.data.error.code;
                    }
                    if (response.data.error.message !== undefined) {
                        apiError.message = response.data.error.message;
                    }
                    if (response.data.error.param !== undefined) {
                        apiError.param = response.data.error.param;
                    }
                }


            }


            return apiError;
        }
        // Not a ClientError at all — a bug in this client or in a dependency, rather than anything
        // the API said. Its message is carried through and the original attached as `cause`:
        // replacing both with 'Unknown Error' is what made a browser-only ReferenceError
        // undiagnosable from the console during a production outage.
        const apiError: ApiError = new ApiError(
            error instanceof Error && error.message !== '' ? error.message : 'Unknown Error',
            HttpStatus.HTTP_INTERNAL_SERVER_ERROR,
        );
        if (error instanceof Error) {
            apiError.name = error.name;
            apiError.stack = error.stack;
        }
        apiError.cause = error;
        return apiError;
    }

    public parseCollection<T>(rawData: object[], parser: (input: any) => T): T[] {
        const data: T[] = [];

        if (!Array.isArray(rawData)) {
            throw new Error('Invalid data');
        }
        for (const rawDataEntry of rawData) {
            const parsedObject: T | null = this.parseObject<T>(rawDataEntry, parser);
            if (parsedObject !== null) {
                data.push(parsedObject);
            }
        }

        return data;
    }

    private parseObject<T>(rawObject: any, parser: (input: any) => T): T | null {
        // Parse the raw object directly by default. With debug enabled the object is wrapped so
        // that reads of properties the response doesn't contain get reported — useful for spotting
        // schema drift, but too noisy (and a per-object Proxy cost) to run normally.
        // Enable via client.getHttpClient().enableDebug().
        const data: any = this.httpClient.isDebugEnabled() ? ObjectWrapper.wrap(rawObject) : rawObject;
        try {
            return parser(data);
        } catch (error: unknown) {
            // Report through the transport's parse-error handler (defaults to console.error;
            // consumers can route it to a logger / error tracker via Client.setParseErrorHandler).
            this.httpClient.reportParseError('Unable to parse object', {object: rawObject, error});
            // In debug, surface schema drift loudly (dev/tests) by rethrowing. In production,
            // degrade gracefully — return null so the caller skips the row / shows a not-found
            // state, and a single unparseable object never breaks an entire view.
            if (this.httpClient.isDebugEnabled()) {
                throw error;
            }
        }
        return null;
    }
}
