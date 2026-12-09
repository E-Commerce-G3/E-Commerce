#!/usr/bin/env node
// Read-only data integrity audit of the nine MockAPI projects (sixteen resources).
// It never writes. Every finding carries a *proposed* remediation for the resource owner to review;
// apply nothing without a backup and the owner's approval (AGENTS.md, Integration Mode).
//
//   node scripts/audit-data.mjs                 # Markdown report to stdout
//   node scripts/audit-data.mjs --json out.json # also save the raw findings and a snapshot
//
// Firebase RTDB accounts are not read here (admin-only rules); Manage Users (page 52) shows them.
import { writeFileSync } from 'node:fs';

const BASE = {
  commerce: 'https://6b183053130972d84bdd1bcd.mockapi.io',
  rentals: 'https://6b18246b130972d84bdd0bb0.mockapi.io',
  auth: 'https://6b1831ff130972d84bdd1e43.mockapi.io/auth',
  products: 'https://6b18257e130972d84bdd0d83.mockapi.io',
  engagement: 'https://6b182626130972d84bdd0e1f.mockapi.io',
  services: 'https://6b184561024dcaf4a4c13399.mockapi.io/api/v1',
  venuesCatering: 'https://6b184c73024dcaf4a4c13cb2.mockapi.io/api/v1',
  companies: 'https://6b184949024dcaf4a4c13861.mockapi.io',
  admin: 'https://6b1837b4130972d84bdd260d.mockapi.io',
};
const RESOURCES = {
  carts: ['commerce', 'Ahmad'], orders: ['commerce', 'Ahmad'], rentals: ['rentals', 'Ghaith'],
  users: ['auth', 'Abdallah'], 'booking-events': ['auth', 'Abdallah'],
  products: ['products', 'Saif'], reviews: ['products', 'Saif'],
  wishlists: ['engagement', 'Saif'], comments: ['engagement', 'Saif'],
  services: ['services', 'Lujain'], packages: ['services', 'Lujain'],
  venues: ['venuesCatering', 'Lujain'], catering: ['venuesCatering', 'Lujain'],
  companies: ['companies', 'Amani'], categories: ['admin', 'Ruaa'], contactMessages: ['admin', 'Ruaa'],
};
const STATUS = {
  orders: ['pending', 'confirmed', 'shipped', 'delivered', 'cancelled'],
  rentals: ['pending', 'approved', 'rejected', 'delivered', 'returned', 'returnedEarly', 'cancelled'],
  bookings: ['pending', 'approved', 'rejected', 'completed', 'cancelled'],
  companies: ['visible', 'hidden'],
};
const DEMO = /\b(test|demo|sample)\b|^test-|^demo-|^sample-|AHM-DEMO|\[DEMO\]/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const args = process.argv.slice(2);
const jsonOut = args.includes('--json') ? args[args.indexOf('--json') + 1] : null;

async function load() {
  const data = {};
  const failures = [];
  await Promise.all(Object.entries(RESOURCES).map(async ([name, [key]]) => {
    const url = `${BASE[key]}/${name}`;
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
      // MockAPI answers 404 for an empty or missing resource; report it, never treat it as data.
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body = await response.json();
      if (!Array.isArray(body)) throw new Error('response is not an array');
      data[name] = body;
    } catch (error) {
      failures.push({ resource: name, url, error: String(error.message ?? error) });
      data[name] = null;
    }
  }));
  return { data, failures };
}

function audit(data) {
  const findings = [];
  const add = (resource, id, issue, proposal, severity = 'warning') =>
    findings.push({ resource, owner: RESOURCES[resource][1], id: id ?? '(none)', severity, issue, proposal });
  const list = (name) => data[name] ?? [];
  const ids = (name) => new Set(list(name).map((r) => String(r.id)));
  const valid = (value) => typeof value === 'string' && value.trim() !== '';
  const money = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0;
  const count = (value) => Number.isSafeInteger(value) && value > 0;

  // Every resource: ids present and unique.
  for (const name of Object.keys(RESOURCES)) {
    const seen = new Set();
    for (const record of list(name)) {
      if (!valid(String(record.id ?? ''))) add(name, null, 'Record has no id.', 'Owner reviews the record in the MockAPI console.', 'error');
      else if (seen.has(String(record.id))) add(name, record.id, 'Duplicate id.', 'Owner reviews the duplicates in the MockAPI console.', 'error');
      seen.add(String(record.id));
    }
  }

  const categories = new Map(list('categories').map((c) => [String(c.id), c]));
  const companyIds = ids('companies');
  const productIds = ids('products');
  const profileUids = new Set(list('users').map((u) => u.firebaseUid).filter(valid));
  const demo = (...values) => values.some((v) => typeof v === 'string' && DEMO.test(v));

  // users: profile links to Firebase by uid, one profile per uid.
  const uidCounts = new Map();
  for (const user of list('users')) {
    if (!valid(user.firebaseUid)) add('users', user.id, 'Profile has no firebaseUid.', 'Link it to the Firebase account or remove it after review.', 'error');
    else uidCounts.set(user.firebaseUid, (uidCounts.get(user.firebaseUid) ?? 0) + 1);
    if (user.email !== undefined && !EMAIL.test(String(user.email))) add('users', user.id, `Invalid email "${user.email}".`, 'Owner corrects the email from My Profile.');
    if (user.addresses !== undefined && !Array.isArray(user.addresses)) add('users', user.id, 'addresses is not an array.', 'Rewrite as [] or a valid UserAddress list.', 'error');
    for (const field of ['password', 'role', 'status']) {
      if (field in user) add('users', user.id, `Has forbidden field "${field}" (AGENTS.md change 1).`, `Remove "${field}" from the profile.`, 'error');
    }
  }
  for (const [uid, n] of uidCounts) if (n > 1) add('users', uid, `${n} profiles share firebaseUid ${uid}.`, 'Keep one profile and merge addresses; UsersApi rejects duplicates.', 'error');

  // companies: owner uid, one listing per owner, visibility only.
  const ownerCounts = new Map();
  for (const company of list('companies')) {
    if (!valid(company.userId)) add('companies', company.id, 'Listing has no owner userId.', 'Link it to the owner Firebase uid or hide it.', 'error');
    else {
      ownerCounts.set(company.userId, (ownerCounts.get(company.userId) ?? 0) + 1);
      if (!profileUids.has(company.userId)) add('companies', company.id, `Owner ${company.userId} has no Auth API profile.`, 'Owner signs up again with the same email to finish the profile, or mark as demo.');
    }
    if (!STATUS.companies.includes(company.status)) add('companies', company.id, `Invalid visibility "${company.status}".`, 'Set to "hidden" until an admin shows it.', 'error');
    if (demo(company.name, company.userId)) add('companies', company.id, `Demo/test listing "${company.name}".`, 'Keep for the demo dataset; exclude from production data.', 'info');
  }
  for (const [uid, n] of ownerCounts) if (n > 1) add('companies', uid, `${n} listings share owner ${uid}.`, 'Keep one listing; CurrentCompany refuses to choose.', 'error');

  const checkCategory = (resource, record, type) => {
    const category = categories.get(String(record.categoryId));
    if (!valid(String(record.categoryId ?? ''))) add(resource, record.id, 'No categoryId.', `Choose a ${type} category in the form.`, 'error');
    else if (!category) {
      const byName = [...categories.values()].find((c) => c.type === type && c.name.trim().toLowerCase() === String(record.categoryId).trim().toLowerCase());
      add(resource, record.id, `categoryId "${record.categoryId}" is not a category id${byName ? ' (it is a category name)' : ''}.`,
        byName ? `Set categoryId to "${byName.id}" (${byName.name}).` : `Owner picks a ${type} category; no automatic fallback.`, 'error');
    } else if (category.type !== type) add(resource, record.id, `Category ${category.id} "${category.name}" is a ${category.type} category.`, `Owner picks a ${type} category.`, 'error');
  };
  const checkCompany = (resource, record, field = 'companyId') => {
    if (!companyIds.has(String(record[field]))) add(resource, record.id, `${field} "${record[field]}" is not a companies id.`, 'Owner links the listing to its company record; never an arbitrary company.', 'error');
  };

  for (const product of list('products')) {
    checkCategory('products', product, 'product');
    checkCompany('products', product);
    if (!['sale', 'rent', 'both'].includes(product.offerType)) add('products', product.id, `Invalid offerType "${product.offerType}".`, 'Set sale, rent or both.', 'error');
    if (!Number.isSafeInteger(product.quantity) || product.quantity < 0) add('products', product.id, `Invalid quantity ${product.quantity}.`, 'Set a non-negative whole baseline.', 'error');
    for (const field of ['salePrice', 'dailyRentalPrice', 'weeklyRentalPrice']) {
      if (product[field] !== undefined && !money(product[field])) add('products', product.id, `Invalid ${field} ${product[field]}.`, 'Set a non-negative JOD amount.', 'error');
    }
    if (demo(product.name, product.categoryId, product.companyId)) add('products', product.id, `Demo/test product "${product.name}".`, 'Keep for the demo dataset; exclude from production data.', 'info');
  }

  for (const service of list('services')) {
    checkCategory('services', service, 'service');
    checkCompany('services', service);
    if (!money(service.price)) add('services', service.id, `Invalid price ${service.price}.`, 'Set a non-negative JOD amount.', 'error');
  }
  for (const name of ['packages', 'venues', 'catering']) {
    for (const record of list(name)) {
      checkCompany(name, record);
      const price = name === 'catering' ? record.pricePerPerson : record.price;
      if (!money(price)) add(name, record.id, `Invalid price ${price}.`, 'Set a non-negative JOD amount.', 'error');
      if (name !== 'packages' && Array.isArray(record.availableDates) && !record.availableDates.every((d) => DATE.test(d))) add(name, record.id, 'availableDates has a value that is not YYYY-MM-DD.', 'Rewrite the dates.', 'error');
    }
  }
  for (const record of [...list('services'), ...list('packages'), ...list('venues'), ...list('catering')]) {
    if (record.companyId === 'eventory-demo-provider') {
      // Reported once per record, under the resource that holds it.
      const resource = ['services', 'packages', 'venues', 'catering'].find((n) => list(n).includes(record));
      add(resource, record.id, 'Uses the local demo provider id.', 'Keep as demo data or assign to a real provider company by the owner.', 'info');
    }
  }

  for (const order of list('orders')) {
    if (!profileUids.has(order.customerId)) add('orders', order.id, `customerId "${order.customerId}" has no Auth API profile.`, 'Historical record: keep. Mark as test data if it is one.');
    if (!STATUS.orders.includes(order.status)) add('orders', order.id, `Invalid status "${order.status}".`, 'Owner sets a valid status through Manage Orders.', 'error');
    if (!Array.isArray(order.items) || order.items.length === 0) add('orders', order.id, 'Order has no items.', 'Cancel through status if it is live; it cannot be fulfilled.', 'error');
    for (const item of order.items ?? []) {
      if (!companyIds.has(String(item.companyId))) add('orders', order.id, `Line company "${item.companyId}" is not a companies id.`, 'Historical snapshot: keep; it is hidden from every company page.');
      if (!productIds.has(String(item.productId))) add('orders', order.id, `Line product "${item.productId}" no longer exists.`, 'Historical snapshot keeps the name and price; no change.', 'info');
      if (!count(item.quantity)) add('orders', order.id, `Line quantity ${item.quantity} is not a positive whole number.`, 'Cancel through status after review.', 'error');
    }
    if (!money(order.totalPrice) || order.totalPrice === 0) add('orders', order.id, `totalPrice ${order.totalPrice} is not positive.`, 'Review; checkout never writes a zero total.', 'error');
    if (demo(order.customerId, order.checkoutRef)) add('orders', order.id, 'Demo/test order.', 'Keep for the demo dataset.', 'info');
  }

  for (const cart of list('carts')) {
    if (!profileUids.has(cart.customerId)) add('carts', cart.id, `customerId "${cart.customerId}" has no Auth API profile.`, 'Delete after owner review (carts hold no history).');
    if (!['sale', 'rent'].includes(cart.type)) add('carts', cart.id, `Invalid type "${cart.type}".`, 'Delete after owner review.', 'error');
    for (const item of cart.items ?? []) if (!productIds.has(String(item.productId))) add('carts', cart.id, `Product "${item.productId}" no longer exists.`, 'Cart page asks the customer to remove it; no data change.', 'info');
  }

  for (const rental of list('rentals')) {
    if (!profileUids.has(rental.customerId)) add('rentals', rental.id, `customerId "${rental.customerId}" has no Auth API profile.`, 'Historical record: keep; mark as test data if it is one.');
    if (!productIds.has(String(rental.productId))) add('rentals', rental.id, `productId "${rental.productId}" does not exist.`, 'Owner reviews; inventory ignores it.', 'error');
    checkCompany('rentals', rental);
    if (!STATUS.rentals.includes(rental.status)) add('rentals', rental.id, `Invalid status "${rental.status}".`, 'Owner sets a valid status through Manage Rentals.', 'error');
    if (!DATE.test(rental.startDate) || !DATE.test(rental.endDate) || rental.endDate <= rental.startDate) add('rentals', rental.id, `Invalid dates ${rental.startDate} → ${rental.endDate}.`, 'Owner corrects the dates.', 'error');
    if (!count(rental.quantity)) add('rentals', rental.id, `Invalid quantity ${rental.quantity}.`, 'Owner corrects the quantity.', 'error');
    if (demo(rental.customerId, rental.companyId)) add('rentals', rental.id, 'Demo/test rental.', 'Keep for the demo dataset.', 'info');
  }

  const listings = { service: ids('services'), venue: ids('venues'), catering: ids('catering') };
  for (const record of list('booking-events')) {
    if (record.recordType === 'booking') {
      if (!STATUS.bookings.includes(record.status)) add('booking-events', record.id, `Invalid booking status "${record.status}".`, 'Provider sets a valid status through Manage Bookings.', 'error');
      if (!listings[record.bookingType]) add('booking-events', record.id, `Invalid bookingType "${record.bookingType}".`, 'Owner reviews.', 'error');
      else if (!listings[record.bookingType].has(String(record.itemId))) add('booking-events', record.id, `itemId "${record.itemId}" is not a ${record.bookingType} id.`, 'Historical record: keep; owner reviews.', 'error');
      if (!companyIds.has(String(record.providerId))) add('booking-events', record.id, `providerId "${record.providerId}" is not a companies id.`, 'Owner reviews; no provider can manage it.', 'error');
      if (!DATE.test(record.date)) add('booking-events', record.id, `Invalid date "${record.date}".`, 'Owner corrects the date.', 'error');
    } else if (record.recordType !== 'event') {
      add('booking-events', record.id, `Unknown recordType "${record.recordType}".`, 'Owner sets booking or event.', 'error');
    }
    if (!profileUids.has(record.customerId)) add('booking-events', record.id, `customerId "${record.customerId}" has no Auth API profile.`, 'Keep as demo data or remove after owner review.');
    if (record.recordType === 'event' && record.status !== undefined && !STATUS.bookings.includes(record.status) && /\d$/.test(String(record.status))) {
      add('booking-events', record.id, 'Event carries MockAPI placeholder booking fields (e.g. status "status 1").', 'Owner clears the booking-only fields on events.', 'info');
    }
  }

  for (const review of list('reviews')) {
    if (!(Number.isInteger(review.rating) && review.rating >= 1 && review.rating <= 5)) add('reviews', review.id, `Invalid rating ${review.rating}.`, 'Owner reviews.', 'error');
  }
  for (const item of list('wishlists')) if (!profileUids.has(item.userId ?? item.customerId)) add('wishlists', item.id, 'Owner uid has no Auth API profile.', 'Owner reviews.');
  for (const message of list('contactMessages')) if (!EMAIL.test(String(message.email ?? ''))) add('contactMessages', message.id, 'Invalid email.', 'Keep; reply is not possible.', 'info');

  // Category taxonomy: only product/service, unique names per type.
  const names = new Map();
  for (const category of list('categories')) {
    if (!['product', 'service'].includes(category.type)) add('categories', category.id, `Unrecognized type "${category.type}" (legacy sample).`, 'Keep unchanged; the admin catalog excludes it (AGENTS.md).', 'info');
    const key = category.type + '|' + String(category.name).trim().toLowerCase();
    if (names.has(key)) add('categories', category.id, `Duplicate name "${category.name}" (also id ${names.get(key)}).`, 'Reassign references, then delete the duplicate after approval.', 'error');
    names.set(key, category.id);
  }
  return findings;
}

function report({ data, failures }, findings) {
  const lines = ['# Data integrity audit', '', `Run: ${new Date().toISOString()} · read-only · no records were changed.`, '', '## Resources', '', '| Resource | Owner | Records |', '|---|---|---:|'];
  for (const [name, [, owner]] of Object.entries(RESOURCES)) lines.push(`| ${name} | ${owner} | ${data[name] === null ? '**request failed**' : data[name].length} |`);
  if (failures.length) {
    lines.push('', '## Failed requests', '', ...failures.map((f) => `- ${f.resource}: ${f.error} (${f.url})`));
  }
  for (const severity of ['error', 'warning', 'info']) {
    const group = findings.filter((f) => f.severity === severity);
    lines.push('', `## ${severity === 'error' ? 'Errors' : severity === 'warning' ? 'Warnings' : 'Information'} (${group.length})`, '');
    if (!group.length) { lines.push('None.'); continue; }
    lines.push('| Resource | Owner | ID | Issue | Proposed remediation (dry run) |', '|---|---|---|---|---|');
    for (const f of group) lines.push(`| ${f.resource} | ${f.owner} | ${f.id} | ${f.issue.replaceAll('|', '\\|')} | ${f.proposal.replaceAll('|', '\\|')} |`);
  }
  return lines.join('\n') + '\n';
}

const loaded = await load();
const findings = audit(loaded.data);
process.stdout.write(report(loaded, findings));
if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ runAt: new Date().toISOString(), failures: loaded.failures, findings, snapshot: loaded.data }, null, 2));
process.exitCode = loaded.failures.length ? 2 : 0;
