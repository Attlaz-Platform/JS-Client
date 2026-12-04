import {ApiRecord} from '../../Model/ApiRecord.js';

/**
 * A vendor as one catalog watches it — the `/pulse/catalogs/:catalogId/competing-vendors` resource
 * (a `Competitor` server-side). The same vendor can be a competitor in several catalogs, which is
 * why the counts and timestamps below belong here and not on {@link Vendor}.
 *
 * `priceIndex` is this competitor's prices relative to the catalog's own, over the matched
 * products: 100 means level, below 100 means the competitor is cheaper.
 */
export class Competitor {
    public id: string;
    public vendorId: string;
    public name: string;
    /** The competitor's storefront root, scheme included — e.g. `https://shop.com/nl`. */
    public url: string = '';
    public icon: string | null = null;
    public type: string | null = null;
    /** ISO 4217 code this storefront quotes prices in. */
    public currency: string | null = null;
    /** Lowercase `#rrggbb` for this competitor's avatar and chart line; null = none chosen. */
    public color: string | null = null;
    public matchCount: number = 0;
    public productCount: number = 0;
    public priceIndex: number = 0;
    public lastScrapedAt: Date | null = null;
    public lastIndexedAt: Date | null = null;
    public lastMatchedAt: Date | null = null;
    /**
     * Status of the newest crawl / index / match job, whatever it is — a newer failed or queued job
     * is not visible in the dates above. Null = never run.
     */
    public crawlStatus: string | null = null;
    public indexStatus: string | null = null;
    public matchStatus: string | null = null;
    /** Products changed since the last index. */
    public shouldReindex: boolean = false;
    /** This competitor, or the catalog owner, was re-indexed since the last match. */
    public shouldRematch: boolean = false;

    public constructor(id: string, vendorId: string, name: string) {
        this.id = id;
        this.vendorId = vendorId;
        this.name = name;
    }

    public static parse(raw: ApiRecord): Competitor {
        const competitor: Competitor = new Competitor(
            raw.id as string,
            raw.vendor as string,
            (raw.name as string | undefined) ?? '',
        );
        competitor.url = (raw.url as string | undefined) ?? '';
        competitor.icon = (raw.icon as string | undefined) ?? null;
        competitor.type = (raw.type as string | undefined) ?? null;
        competitor.currency = (raw.currency as string | undefined) ?? null;
        competitor.color = (raw.color as string | undefined) ?? null;
        competitor.matchCount = Number(raw.match_count ?? 0);
        competitor.productCount = Number(raw.product_count ?? 0);
        competitor.priceIndex = Number(raw.price_index ?? 0);
        competitor.lastScrapedAt = raw.last_scraped_at ? new Date(raw.last_scraped_at as string) : null;
        competitor.lastIndexedAt = raw.last_indexed_at ? new Date(raw.last_indexed_at as string) : null;
        competitor.lastMatchedAt = raw.last_matched_at ? new Date(raw.last_matched_at as string) : null;
        competitor.crawlStatus = (raw.crawl_status as string | undefined) ?? null;
        competitor.indexStatus = (raw.index_status as string | undefined) ?? null;
        competitor.matchStatus = (raw.match_status as string | undefined) ?? null;
        competitor.shouldReindex = raw.should_reindex === true;
        competitor.shouldRematch = raw.should_rematch === true;

        return competitor;
    }
}
