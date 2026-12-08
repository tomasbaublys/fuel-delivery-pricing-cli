import type { PricingConfig } from '../config.js';
import { Dec, round2 } from '../money.js';
import { compareDates } from './calendar.js';
import type { PriceBreakdown, Shipment } from './types.js';

function discountRate(volume: Dec, config: PricingConfig): Dec {
  for (const tier of config.discountTiers) {
    if (volume.gt(tier.volumeOver)) return tier.rate;
  }
  return new Dec(0);
}

function vatRate(shipment: Shipment, config: PricingConfig): Dec {
  if (shipment.client === 'EXEMPT') return config.vat.exempt;
  if (compareDates(shipment.date, config.vat.changeDate) < 0) return config.vat.privateBefore;
  return config.vat.privateFrom;
}

/**
 * Prices one delivery. Pure: no I/O. Each step is rounded half up to 2 decimals
 * before it is used in the next step. The net price is computed in one expression
 * and rounded once, so the discount amount is never rounded on its own.
 */
export function calculateDelivery(shipment: Shipment, config: PricingConfig): PriceBreakdown {
  const discount = discountRate(shipment.volume, config);
  const netFuelPrice = round2(shipment.volume.mul(shipment.basePrice).mul(new Dec(1).minus(discount)));

  let logisticsCost = round2(shipment.distance.mul(config.deliveryPricePerKm));
  if (shipment.volume.lt(config.smallLoad.volumeUnder)) {
    logisticsCost = logisticsCost.plus(config.smallLoad.fee);
  }

  const excise = round2(shipment.volume.mul(config.excisePerLitre[shipment.type]));
  const vat = round2(netFuelPrice.plus(logisticsCost).plus(excise).mul(vatRate(shipment, config)));
  const totalTax = excise.plus(vat);
  const grandTotal = netFuelPrice.plus(logisticsCost).plus(totalTax);

  return { netFuelPrice, logisticsCost, excise, vat, totalTax, grandTotal };
}
