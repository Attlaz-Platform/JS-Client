/**
 * Which rule accepted a match without a person: an exact `barcode`, the same `manufacturer_number` under
 * the same brand, or a `score` above the auto-accept threshold. Null on a person's decision and on
 * anything not accepted, so filtering on one value finds every accept that rule made.
 */
export type MatchDecisionRule = 'barcode' | 'manufacturer_number' | 'score';
