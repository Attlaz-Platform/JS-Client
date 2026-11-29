import {ApiRecord} from '../../Model/ApiRecord.js';

export type CrawlJobStatus = 'pending' | 'started' | 'cancelled' | 'stopped' | 'finished';

/** Why a crawl ended `stopped`. Mirrors apps-lib's CrawlJobStopReason. */
export type CrawlJobStopReason =
    | 'no_currency'
    | 'no_parser'
    | 'empty_listing'
    | 'all_pages_failed'
    | 'no_pages_registered'
    | 'never_dispatched'
    | 'already_running'
    | 'run_failed';

/**
 * A Market Pulse crawl job: one run of scraping a vendor. Its lifecycle (pending → started →
 * finished) drives the vendor's "last scraped" timestamp (`finishedAt`) and, on finish, triggers
 * post-crawl processing (price history, product matching, …).
 */
export class CrawlJob {
    public id: string;
    public vendorId: string;
    public status: CrawlJobStatus;
    public requestedAt: Date | null;
    public startedAt: Date | null;
    public finishedAt: Date | null;
    /**
     * This crawl looked at only part of the catalogue, so it is excluded from the delisting window:
     * it never looked for most products, so its silence about them proves nothing.
     */
    public isPartial: boolean = false;
    /**
     * Progress (populated by list endpoints): total pages and how many reached a terminal state.
     *
     * `failed` is part of `processed`, not separate from it — a finished crawl has
     * `processed === total` whether or not pages failed, so `failed > 0` is the only thing that
     * distinguishes a crawl that lost pages from a clean one.
     */
    public total: number = 0;
    public processed: number = 0;
    public failed: number = 0;
    /**
     * Why a `stopped` crawl stopped (populated by list endpoints). Null for any other status, and for a
     * crawl stopped before reasons were recorded or by a writer that gave none.
     */
    public stopReason: CrawlJobStopReason | null = null;

    public constructor(id: string, vendorId: string) {
        this.id = id;
        this.vendorId = vendorId;
        this.status = 'pending';
        this.requestedAt = null;
        this.startedAt = null;
        this.finishedAt = null;
    }

    public static parse(raw: ApiRecord): CrawlJob {
        const job: CrawlJob = new CrawlJob(raw.id as string, (raw.vendor ?? raw.vendor_id) as string);
        job.status = (raw.status as CrawlJobStatus) ?? 'pending';
        job.requestedAt = raw.requested_at ? new Date(raw.requested_at as string) : null;
        job.startedAt = raw.started_at ? new Date(raw.started_at as string) : null;
        job.finishedAt = raw.finished_at ? new Date(raw.finished_at as string) : null;
        job.isPartial = raw.is_partial === true;
        job.total = Number(raw.total ?? 0);
        job.processed = Number(raw.processed ?? 0);
        job.failed = Number(raw.failed ?? 0);
        job.stopReason = typeof raw.stop_reason === 'string' ? raw.stop_reason as CrawlJobStopReason : null;
        return job;
    }
}
