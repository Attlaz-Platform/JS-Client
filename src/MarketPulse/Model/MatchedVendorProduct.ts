import {ApiRecord} from '../../Model/ApiRecord.js';
import {parseStockStatus, StockStatus} from './StockStatus.js';
import {Vendor} from './Vendor.js';

/**
 * A competitor's product as it appears against one of your own — what
 * `/pulse/catalogs/:catalogId/products?expand=matches.vendor` nests under each product.
 *
 * It carries the competitor product's own fields plus the linkage back to the match record
 * ({@link ProductMatch}) and the job that produced it, so the UI can show the price side by side
 * and still open the match.
 */
export class MatchedVendorProduct {
    /** Id of the competitor's product. */
    public id: string;
    /** Id of the match record joining it to your product; null for an unreviewed direct hit. */
    public matchId: string | null = null;
    public matchJobId: string | null = null;
    /** `accepted` counts in every comparison; `pending` is an unconfirmed suggestion. Null from an API that does not send it. */
    public matchStatus: string | null = null;

    public vendor: Vendor | null = null;
    public name: string = '';
    public image: string | null = null;
    public brand: string | null = null;
    public gtin: string | null = null;
    public sku: string | null = null;
    public url: string | null = null;
    public price: number = 0;
    public originalPrice: number | null = null;
    /** ISO 4217. Null falls back to the vendor's currency — never assume EUR when rendering. */
    public currency: string | null = null;
    public shippingCost: number = 0;
    public stockStatus: StockStatus = 'unknown';
    /** The scraped attribute bag (category, tags, variant options). Keys are data, not schema. */
    public properties: Record<string, unknown> | null = null;
    public updatedAt: Date | null = null;

    public constructor(id: string) {
        this.id = id;
    }

    /** A suggestion nobody has confirmed: shown on request, never part of a comparison. */
    public get isUnconfirmed(): boolean {
        return this.matchStatus === 'pending';
    }

    /**
     * Sold below the shop's own normal price — the rule the API records as `is_promotion`. A shop that
     * publishes no normal price is never on promotion here, however far its price dropped.
     */
    public get isOnPromotion(): boolean {
        return this.originalPrice !== null && this.originalPrice > this.price;
    }

    public static parse(raw: ApiRecord): MatchedVendorProduct {
        const product: MatchedVendorProduct = new MatchedVendorProduct(raw.id as string);
        product.matchId = (raw.match as string | undefined) ?? null;
        product.matchJobId = (raw.match_job as string | undefined) ?? null;
        product.matchStatus = (raw.match_status as string | undefined) ?? null;

        const vendor: unknown = raw.vendor;
        if (vendor !== null && typeof vendor === 'object') {
            product.vendor = Vendor.parse(vendor as ApiRecord);
        }

        product.name = (raw.name as string | undefined) ?? '';
        product.image = (raw.image as string | undefined) ?? null;
        product.brand = (raw.brand as string | undefined) ?? null;
        product.gtin = (raw.gtin as string | undefined) ?? null;
        product.sku = (raw.sku as string | undefined) ?? null;
        product.url = (raw.url as string | undefined) ?? null;
        product.price = parseFloat(raw.price as string) || 0;
        product.originalPrice = raw.original_price === null || raw.original_price === undefined
            ? null
            : parseFloat(raw.original_price as string);
        product.currency = (raw.currency as string | undefined) ?? null;
        product.shippingCost = parseFloat(raw.shipping_cost as string) || 0;
        product.stockStatus = parseStockStatus(raw.stock_status);
        product.properties = (raw.properties as Record<string, unknown> | undefined) ?? null;
        product.updatedAt = raw.updated_at ? new Date(raw.updated_at as string) : null;

        return product;
    }
}
