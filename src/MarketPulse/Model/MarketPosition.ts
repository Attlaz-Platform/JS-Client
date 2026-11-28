import {ApiRecord} from '../../Model/ApiRecord.js';
import {PositionBucket} from './PositionBucket.js';

const nullableNumber = (value: unknown): number | null => value === null || value === undefined ? null : Number(value);

/**
 * One product against the market, as stored by the last recompute (`computedAt`) — not live. The
 * competitor figures cover the counted competitors only: accepted, in stock, priced, one per shop.
 */
export class MarketPosition {
    public catalogProductId: string;
    public computedAt: Date;
    public cheapestCompetitorPrice: number | null = null;
    public averageCompetitorPrice: number | null = null;
    /** The reference price `positionBucket` is derived from. */
    public medianCompetitorPrice: number | null = null;
    public mostExpensiveCompetitorPrice: number | null = null;
    public priceVsCheapestPct: number | null = null;
    public priceVsAveragePct: number | null = null;
    /** Null means the gap was too wide to represent, never zero. Do not render it as a number. */
    public priceVsMedianPct: number | null = null;
    /** 1 is the cheapest of us and the counted competitors. */
    public rank: number | null = null;
    public competitorCount: number = 0;
    public positionBucket: PositionBucket | null = null;
    public marginPct: number | null = null;
    public hasActivePromotion: boolean = false;

    public static parse(raw: ApiRecord): MarketPosition {
        const position: MarketPosition = new MarketPosition();
        position.catalogProductId = raw.catalog_product as string;
        position.computedAt = new Date(raw.computed_at as string);
        position.cheapestCompetitorPrice = nullableNumber(raw.cheapest_competitor_price);
        position.averageCompetitorPrice = nullableNumber(raw.average_competitor_price);
        position.medianCompetitorPrice = nullableNumber(raw.median_competitor_price);
        position.mostExpensiveCompetitorPrice = nullableNumber(raw.most_expensive_competitor_price);
        position.priceVsCheapestPct = nullableNumber(raw.price_vs_cheapest_pct);
        position.priceVsAveragePct = nullableNumber(raw.price_vs_average_pct);
        position.priceVsMedianPct = nullableNumber(raw.price_vs_median_pct);
        position.rank = nullableNumber(raw.rank);
        position.competitorCount = Number(raw.competitor_count ?? 0);
        position.positionBucket = (raw.position_bucket as PositionBucket | null | undefined) ?? null;
        position.marginPct = nullableNumber(raw.margin_pct);
        position.hasActivePromotion = raw.has_active_promotion === true;

        return position;
    }
}
