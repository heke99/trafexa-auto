import type { OfferAvailability } from './types';

export function parseOfferAvailability(value: unknown): {availability?:OfferAvailability} {
  // Receipts issued before availability was added remain replayable.
  if (value === undefined) return {};
  if (!value || typeof value !== 'object') throw Error('Invalid availability');
  const data = value as Record<string, unknown>;
  const stock = data.stock;
  if (stock !== 'available' && stock !== 'reserved' && stock !== 'sold' && stock !== 'archived') throw Error('Invalid stock');
  const expiresAt = data.expiresAt;
  if (expiresAt !== null && (stock !== 'reserved' || typeof expiresAt !== 'string' || !Number.isFinite(Date.parse(expiresAt)))) throw Error('Invalid expiry');
  if (typeof data.protected !== 'boolean' || (data.protected && !expiresAt)) throw Error('Invalid protection');
  return {availability:{stock, expiresAt, protected:data.protected}};
}
