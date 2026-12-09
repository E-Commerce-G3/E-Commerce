// Brief 7: AI Rental Advisor (rent or buy?). Agent A.
// Exact cost math for both options over the customer's usage, then a short AI explanation.
import * as data from '../core/data.ts';
import { bad, int, money, text, type Feature } from '../core/feature.ts';
import { ask, MODELS } from '../core/llm.ts';
import { companyNames, productCard, RENTAL_DELIVERY_FEE, rentalQuote } from '../core/tools.ts';

const PURCHASE_DELIVERY_FEE = 3; // Ahmad's checkout: 3 JOD per seller order (AHM-03).

const feature: Feature = {
  brief: [7],
  name: 'rental-advisor',
  async handle(body) {
    const productId = text(body.productId, 'a product', { max: 64 });
    const quantity = int(body.quantity, 'quantity', { min: 1, max: 10_000 })!;
    const daysPerUse = int(body.daysPerUse, 'days per event', { min: 1, max: 365 })!;
    const usesPerYear = int(body.usesPerYear, 'events per year', { min: 1, max: 365 })!;
    const years = int(body.years ?? 1, 'years', { min: 1, max: 10 })!;
    const transportPerUse = money(body.transportPerUse ?? 0, 'own transport cost per event')!;
    const storagePerYear = money(body.storagePerYear ?? 0, 'storage and upkeep per year')!;

    const product = await data.getRecord('products', 'products', productId);
    if (!product) bad('That product was not found.');
    const canBuy = ['sale', 'both'].includes(product['offerType']) && Number(product['salePrice']) > 0;
    const canRent = ['rent', 'both'].includes(product['offerType']) && Number(product['dailyRentalPrice']) > 0;
    if (!canBuy && !canRent) bad('This product has no sale or rental price.');

    const uses = usesPerYear * years;
    const quote = canRent ? rentalQuote(product, daysPerUse, quantity) : null;
    // Rent: what each rental costs (the deposit comes back, so it isn't a cost).
    const rentPerUse = quote ? quote.totalPrice : null;
    const rentTotal = rentPerUse !== null ? round(rentPerUse * uses) : null;
    const buyTotal = canBuy
      ? round(Number(product['salePrice']) * quantity + PURCHASE_DELIVERY_FEE + transportPerUse * uses + storagePerYear * years)
      : null;
    let breakEvenUses: number | null = null;
    if (canBuy && rentPerUse && rentPerUse - transportPerUse > 0) {
      breakEvenUses = Math.ceil((Number(product['salePrice']) * quantity + PURCHASE_DELIVERY_FEE + storagePerYear * years) / (rentPerUse - transportPerUse));
    }
    const recommendation: 'rent' | 'buy' =
      rentTotal === null ? 'buy' : buyTotal === null ? 'rent' : rentTotal <= buyTotal ? 'rent' : 'buy';
    const savings = rentTotal !== null && buyTotal !== null ? round(Math.abs(rentTotal - buyTotal)) : null;

    const facts = {
      product: product['name'], quantity, daysPerUse, usesPerYear, years, totalUses: uses,
      rent: quote && { perUse: rentPerUse, total: rentTotal, refundableDepositPerUse: quote.deposit, deliveryFeePerUse: RENTAL_DELIVERY_FEE },
      buy: canBuy && { unitPrice: product['salePrice'], total: buyTotal, includes: `purchase + ${PURCHASE_DELIVERY_FEE} JOD delivery + own transport ${transportPerUse} JOD per event + storage ${storagePerYear} JOD per year` },
      breakEvenUses, recommendation, savings,
    };
    const explanation = await ask(
      [
        { role: 'system', content: 'You are a cost advisor on Eventory. Explain the recommendation in 3 short sentences of plain English, using the numbers given (JOD). Mention the break-even point if there is one, and one practical consideration (storage, maintenance, flexibility). Speak to the customer; never mention the data, the model or missing fields. No markdown.' },
        { role: 'user', content: JSON.stringify(facts) },
      ],
      { model: MODELS.fast },
    ).catch(() => '');

    const names = await companyNames();
    return {
      ...facts,
      explanation: explanation || `Over ${uses} event(s), ${recommendation === 'rent' ? 'renting' : 'buying'} costs less${savings ? ` by ${savings} JOD` : ''}.`,
      card: productCard(product, names.get(String(product['companyId']))),
    };
  },
};

const round = (n: number) => Math.round(n * 1000) / 1000;

export default feature;
