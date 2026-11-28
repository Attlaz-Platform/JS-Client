import {ApiRecord} from '../../Model/ApiRecord.js';
import {MatchedVendorProduct} from './MatchedVendorProduct.js';

/** What a pricing strategy proposes for a product, and which rule proposed it. */
export type PriceProposal = {
    price: number;
    strategyName: string;
    strategyDetails: string;
};

/**
 * One of the catalog's products with the competitor products matched to it — the
 * `/pulse/catalogs/:catalogId/products` resource.
 *
 * `costPrice` is only present when the catalog carries cost data; margin and profit are left to
 * the caller, since what counts as margin differs per client.
 */
export class CatalogProductWithMatches {
    /** The own vendor product's id. */
    public id: string;
    /** This product in this catalog; null when the vendor product was never added to the catalog. */
    public catalogProductId: string | null = null;
    public name: string = '';
    public sku: string | null = null;
    public image: string | null = null;
    public gtin: string | null = null;
    public brand: string | null = null;
    public url: string | null = null;
    public price: number = 0;
    /** The price before a promotion; null when not on promotion. */
    public originalPrice: number | null = null;
    public currency: string | null = null;
    public costPrice: number | null = null;
    /** Market median from the last recompute, the figure every other view uses; null before one. */
    public medianCompetitorPrice: number | null = null;
    public priceProposal: PriceProposal | null = null;
    public matches: MatchedVendorProduct[] = [];

    public constructor(id: string) {
        this.id = id;
    }

    /** The matches a comparison rests on — every match except the unconfirmed suggestions. */
    public get countedMatches(): MatchedVendorProduct[] {
        return this.matches.filter((match: MatchedVendorProduct) => !match.isUnconfirmed);
    }

    /**
     * Mean price of the counted competitor products; null when none is counted.
     * @deprecated Ignores stock, zero prices and one-per-shop; use `medianCompetitorPrice`.
     */
    public get matchesAveragePrice(): number | null {
        const counted: MatchedVendorProduct[] = this.countedMatches;
        if (counted.length === 0) {
            return null;
        }
        const total: number = counted.reduce((sum: number, match: MatchedVendorProduct) => sum + match.price, 0);

        return total / counted.length;
    }

    public static parse(raw: ApiRecord): CatalogProductWithMatches {
        const product: CatalogProductWithMatches = new CatalogProductWithMatches(raw.id as string);
        product.catalogProductId = (raw.catalog_product as string | null | undefined) ?? null;
        product.name = (raw.name as string | undefined) ?? '';
        product.sku = (raw.sku as string | null | undefined) ?? null;
        product.originalPrice = raw.original_price === null || raw.original_price === undefined ? null : Number(raw.original_price);
        product.currency = (raw.currency as string | null | undefined) ?? null;
        product.image = (raw.image as string | undefined) ?? null;
        product.gtin = (raw.gtin as string | undefined) ?? null;
        product.brand = (raw.brand as string | undefined) ?? null;
        product.url = (raw.url as string | undefined) ?? null;
        product.price = parseFloat(raw.price as string) || 0;
        product.costPrice = (raw.cost_price as number | undefined) ?? null;
        product.medianCompetitorPrice = raw.median_competitor_price === null || raw.median_competitor_price === undefined ? null : Number(raw.median_competitor_price);

        const proposal: Record<string, unknown> | null = (raw.price_proposal as Record<string, unknown> | undefined) ?? null;
        product.priceProposal = proposal === null ? null : {
            price: proposal.price as number,
            strategyName: proposal.strategy_name as string,
            strategyDetails: proposal.strategy_details as string,
        };

        const matches: Record<string, unknown>[] = (raw.matches as Record<string, unknown>[] | undefined) ?? [];
        product.matches = matches.map((match: Record<string, unknown>) => MatchedVendorProduct.parse(match as ApiRecord));

        return product;
    }
}
