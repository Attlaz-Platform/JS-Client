import {path} from '../../Http/Data/Path.js';
import {QueryString} from '../../Http/Data/QueryString.js';
import {CursorPagination} from '../../Model/Pagination/CursorPagination.js';
import {CompetingVendorProduct} from '../Model/CompetingVendorProduct.js';
import {VendorProduct} from '../Model/VendorProduct.js';
import {VendorProductPriceHistoryEntry} from '../Model/VendorProductPriceHistoryEntry.js';
import {CollectionResult} from '../../Model/Result/CollectionResult.js';
import {ObjectResult} from '../../Model/Result/ObjectResult.js';
import {Endpoint} from '../../Service/Endpoint.js';
import {Changes} from '../../Model/Changes.js';

/** The updatable properties of VendorProduct, and their names in the API. */
const UPDATABLE_FIELDS = {
    name: 'name',
    price: 'price',
    originalPrice: 'original_price',
    brand: 'brand',
    shippingCost: 'shipping_cost',
    stockStatus: 'stock_status',
    url: 'url',
    gtin: 'gtin',
    image: 'image',
    sku: 'sku',
    manufacturerPartNumber: 'manufacturer_part_number',
    variantGroup: 'variant_group',
    variantAxes: 'variant_axes',
    currency: 'currency',
    properties: 'properties',
} as const satisfies Partial<Record<keyof VendorProduct, string>>;

export type VendorProductChanges = Changes<VendorProduct, keyof typeof UPDATABLE_FIELDS>;

/**
 * Market Pulse competitor products — `/pulse/vendors/:vendorId/products`. Mirrors the PHP client's
 * MarketPulse\VendorProductEndpoint so the (Node) scraper can upsert competitor products.
 */
export class VendorProductEndpoint extends Endpoint {

    /** The product with this identifier for the vendor, or null. */
    public async getByIdentifier(vendorId: string, identifier: string): Promise<VendorProduct | null> {
        const result: CollectionResult<VendorProduct> = await this.requestCollection(
            path('/pulse/vendors/:vendorId/products', {vendorId}) + '?identifier=' + encodeURIComponent(identifier),
            VendorProduct.parse,
        );
        const products: VendorProduct[] = result.getData();
        return products.length > 0 ? products[0]! : null;
    }

    /**
     * The products of one of a catalog's competitors — `/pulse/competing-vendors/:competitorId/products`.
     * Same products as {@link getByVendor}, read through the competitor, so `competitorId` is set.
     */
    public async getByCompetitor(competitorId: string, pagination: CursorPagination | null = null): Promise<CollectionResult<CompetingVendorProduct>> {
        const queryString: QueryString = new QueryString(path('/pulse/competing-vendors/:competitorId/products', {competitorId}));
        queryString.addPagination(pagination);

        return await this.requestCollection(queryString, CompetingVendorProduct.parse);
    }

    /** A single competitor product — `/pulse/competing-vendors/products/:id`. */
    public async getCompetitorProductById(competingVendorProductId: string): Promise<CompetingVendorProduct | null> {
        const result: ObjectResult<CompetingVendorProduct> = await this.requestObject(
            path('/pulse/competing-vendors/products/:competingVendorProductId', {competingVendorProductId}),
            null,
            CompetingVendorProduct.parse,
            'GET',
        );

        return result.getData();
    }

    /** A vendor's products. */
    public async getByVendor(vendorId: string, pagination: CursorPagination | null = null): Promise<CollectionResult<VendorProduct>> {
        const queryString: QueryString = new QueryString(path('/pulse/vendors/:vendorId/products', {vendorId}));
        queryString.addPagination(pagination);

        return await this.requestCollection(queryString, VendorProduct.parse);
    }

    /**
     * Recorded price changes for a competitor product, newest first. `limit` caps the number of
     * entries (the API defaults to 365).
     */
    public async getPriceHistory(vendorProductId: string, limit: number | null = null): Promise<VendorProductPriceHistoryEntry[]> {
        const queryString: QueryString = new QueryString(path('/pulse/vendor-products/:vendorProductId/price-history', {vendorProductId}));
        if (limit !== null) {
            queryString.set('limit', limit.toString());
        }
        const result: CollectionResult<VendorProductPriceHistoryEntry> = await this.requestCollection(
            queryString,
            VendorProductPriceHistoryEntry.parse,
        );

        return result.getData();
    }

    /** Create a new vendor product. */
    public async save(product: VendorProduct): Promise<VendorProduct> {
        // Sent verbatim: the formatter recurses into `properties` and `variant_axes`, and its
        // snake_caser treats every capital as a word boundary (`EAN` -> `_e_a_n`).
        const body = {
            _formatted: true,
            name: product.name,
            image: product.image,
            identifier: product.identifier,
            gtin: product.gtin,
            sku: product.sku,
            manufacturer_part_number: product.manufacturerPartNumber,
            variant_group: product.variantGroup,
            variant_axes: product.variantAxes,
            brand: product.brand,
            url: product.url,
            currency: product.currency,
            price: product.price,
            original_price: product.originalPrice,
            shipping_cost: product.shippingCost,
            stock_status: product.stockStatus,
            properties: product.properties,
        };
        const result: ObjectResult<VendorProduct> = await this.requestObject(
            path('/pulse/vendors/:vendorId/products', {vendorId: product.vendorId}),
            body,
            VendorProduct.parse,
            'POST',
        );
        return result.getData() ?? product;
    }

    /**
     * Sends every mutable field of the product, so one that is not set clears what is stored. To
     * change a few, use `updateFields`.
     */
    public async update(product: VendorProduct): Promise<void> {
        if (product.id === null) {
            throw new Error('Unable to update vendor product: the product has no id. Save it first.');
        }
        const {
            name, price, originalPrice, brand, shippingCost,
            stockStatus, url, gtin, image, sku,
            manufacturerPartNumber, variantGroup, variantAxes, currency, properties,
        } = product;
        await this.updateFields(product.vendorId, product.id, {
            name, price, originalPrice, brand, shippingCost,
            stockStatus, url, gtin, image, sku,
            manufacturerPartNumber, variantGroup, variantAxes, currency, properties,
        });
    }

    /** Changes only the given fields (JSON-patch style, per the API). Throws when the product does not exist. */
    public async updateFields(vendorId: string, productId: string, changes: VendorProductChanges): Promise<void> {
        const operations: object[] = Object.entries(this.withoutUndefined(changes)).map(([field, value]) => {
            const name: string | undefined = UPDATABLE_FIELDS[field as keyof typeof UPDATABLE_FIELDS];
            if (name === undefined) {
                throw new Error('Unable to update vendor product: `' + field + '` is not a field that can be updated');
            }
            return {op: 'add', path: name, value};
        });
        // Already in wire shape; see the note in save().
        (operations as {_formatted?: boolean})._formatted = true;
        await this.requestObject(
            path('/pulse/vendors/:vendorId/products/:id', {vendorId, id: productId}),
            operations,
            (raw: unknown): unknown => raw,
            'PATCH',
            true,
            true,
        );
    }
}
