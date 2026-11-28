import {ApiRecord} from '../../Model/ApiRecord.js';
import {CatalogProductWithMatches} from './CatalogProductWithMatches.js';
import {MarketPosition} from './MarketPosition.js';

/**
 * One own product — `/pulse/catalogs/:catalogId/products/:catalogProductId`: the same product a
 * Products list row carries, plus its market position (null before the first recompute).
 */
export class CatalogProductDetail {
    public constructor(
        public readonly product: CatalogProductWithMatches,
        public readonly marketPosition: MarketPosition | null,
    ) {
    }

    public static parse(raw: ApiRecord): CatalogProductDetail {
        const position: ApiRecord | null = (raw.market_position as ApiRecord | null | undefined) ?? null;

        return new CatalogProductDetail(
            CatalogProductWithMatches.parse(raw),
            position === null ? null : MarketPosition.parse(position),
        );
    }
}
