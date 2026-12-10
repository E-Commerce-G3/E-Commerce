#!/usr/bin/env node
// Event-equipment catalog seed for Saif's Products API (P4). Dry run by default.
//
//   node scripts/seed-products.mjs --backup-dir <dir>                    # show the plan, save a backup
//   node scripts/seed-products.mjs --backup-dir <dir> --apply            # create the missing catalog products
//   node scripts/seed-products.mjs --backup-dir <dir> --apply --replace  # delete every other product first
//
// Options:
//   --av-company <id>      seller for sound, lighting, screens, stages and photography (default 38)
//   --setup-company <id>   seller for furniture, decor and catering equipment (default 18)
//   --check-images         HEAD-check every image URL before writing
//
// Every run saves the full `products` resource to <backup-dir>/products-<timestamp>.json first, and
// --apply refuses to run without a backup. A product is "already there" when its company and its
// case- and space-normalized name match, so re-running --apply creates nothing twice.
// --replace deletes records in a shared resource: old orders, rentals, carts and wishlists that
// point at deleted ids then show "Product unavailable". Run it only with the team's approval.
// New products are created before old ones are deleted, so a new product never reuses an old id.
//
// Inventory needs no separate records: InventoryApi computes stock from `quantity` minus the
// units held by orders and rentals. Images are Pexels photos (Pexels license: free to use,
// no attribution required); each URL was checked to load, and each photo was looked at for brand
// logos, when the catalog was written.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const PRODUCTS = 'https://6b18257e130972d84bdd0d83.mockapi.io/products';
const COMPANIES = 'https://6b184949024dcaf4a4c13861.mockapi.io/companies';
const CATEGORIES = 'https://6b1837b4130972d84bdd260d.mockapi.io/categories';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const apply = flag('--apply');
const replace = flag('--replace');
const backupDir = option('--backup-dir', null);
const sellers = { av: option('--av-company', '38'), setup: option('--setup-company', '18') };

const photo = (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1200`;
const TODAY = new Date().toISOString().slice(0, 10);

const RENTAL_TERMS = 'Rental days are inclusive. Return the items clean, complete and in their cases. Damage beyond normal wear is charged at repair cost.';
const DELIVERY_TERMS = 'Delivered and collected by our delivery partner inside Amman. Setup on request.';
const RETURN_TERMS = 'Purchases: unused items in original packaging can be returned within 7 days.';

// [seller, category name, name, offer, sale, daily, weekly, quantity, condition, images, description, specifications]
const CATALOG = [
  // Furniture & Venue Setup
  ['setup', 'Furniture & Venue Setup', 'White Folding Garden Chair', 'both', 18, 1.5, 7, 400, 'new', [9439453, 33893031],
    'Light white resin folding chair for ceremonies, garden parties and conferences. Stacks flat for fast setup.',
    { Material: 'Resin with steel frame', Color: 'White', 'Seat height': '45 cm', 'Max load': '150 kg' }],
  ['setup', 'Furniture & Venue Setup', 'Gold Chiavari Chair with Cushion', 'rent', 0, 3, 15, 250, 'used', [11450795],
    'Classic gold Chiavari banquet chair with an ivory seat cushion, for weddings and gala dinners.',
    { Material: 'Resin', Color: 'Gold', Cushion: 'Ivory, removable', Stackable: 'Yes' }],
  ['setup', 'Furniture & Venue Setup', 'Round Banquet Table, 10 Guests', 'both', 95, 8, 40, 60, 'new', [4181670, 2649771],
    'Round 180 cm banquet table that seats ten. Folding legs; pair it with our white linens.',
    { Diameter: '180 cm', Seats: '10', Top: 'Plywood', Legs: 'Folding steel' }],
  ['setup', 'Furniture & Venue Setup', 'Rustic Wooden Banquet Table', 'rent', 0, 15, 75, 20, 'used', [30838286],
    'Long farmhouse-style wooden table for rustic weddings and family-style dinners.',
    { Length: '240 cm', Width: '100 cm', Seats: '8–10', Finish: 'Natural oak' }],
  ['setup', 'Furniture & Venue Setup', 'White Frame Event Tent 10 × 20 m', 'rent', 0, 450, 2200, 3, 'used', [28937190, 33115768],
    'Clear-span aluminium frame tent with white PVC roof and side walls. Fits a 150-guest banquet.',
    { Size: '10 × 20 m', Capacity: '150 seated, 250 standing', Walls: 'Removable PVC', Setup: 'Included' }],
  ['setup', 'Furniture & Venue Setup', 'Lounge Sofa Set', 'rent', 0, 60, 300, 6, 'used', [7214339, 6430747],
    'Three-seat sofa, two armchairs and a coffee table for VIP corners and outdoor lounges.',
    { Pieces: '3-seat sofa, 2 armchairs, coffee table', Upholstery: 'Weatherproof fabric', Color: 'Natural and white' }],

  // Sound & Lighting
  ['av', 'Sound & Lighting', 'Line Array PA System, 2 kW', 'rent', 0, 120, 600, 4, 'used', [28643185, 2952834],
    'Two powered line-array tops with subwoofers, mixer and cables. Covers up to 400 guests.',
    { Power: '2 × 1000 W', Coverage: 'Up to 400 guests', Includes: '2 tops, 2 subs, 12-channel mixer, cables' }],
  ['av', 'Sound & Lighting', 'Wireless Handheld Microphone Kit', 'both', 260, 15, 70, 20, 'new', [64057, 2101488],
    'Dual-channel UHF receiver with two handheld microphones for speeches, MCs and panels.',
    { Channels: '2', Range: '80 m', Battery: '8 h per mic', Includes: 'Receiver, 2 mics, stands' }],
  ['av', 'Sound & Lighting', 'Speaker Microphone Stand', 'sale', 22, 0, 0, 40, 'new', [5020925],
    'Adjustable boom microphone stand with a heavy round base, for podiums and stages.',
    { Height: '90–160 cm', Boom: '75 cm', Base: 'Cast iron, round' }],
  ['av', 'Sound & Lighting', 'Stage Lighting Package', 'rent', 0, 140, 700, 3, 'used', [2177813, 2177814],
    'Eight LED wash lights, four moving heads and a DMX controller on stands. Operator on request.',
    { Fixtures: '8 LED wash, 4 moving heads', Control: 'DMX console', Power: '16 A' }],
  ['av', 'Sound & Lighting', 'LED Beam Moving Head', 'both', 680, 35, 170, 10, 'new', [9271247],
    'Sharp-beam moving head with colour wheel and gobos for concerts and dance floors.',
    { Lamp: '230 W', Control: 'DMX 16 ch', Weight: '15 kg' }],
  ['av', 'Sound & Lighting', 'Warm White String Lights, 20 m', 'both', 28, 4, 18, 80, 'new', [30505259, 30505255],
    'Festoon string with warm white bulbs for gardens, terraces and tent ceilings. Outdoor rated.',
    { Length: '20 m', Bulbs: '40 warm white LED', Rating: 'IP65' }],
  ['av', 'Sound & Lighting', 'DJ Controller Setup', 'rent', 0, 55, 260, 4, 'used', [860707, 6942388],
    'Four-channel DJ controller with booth monitors and headphones. Laptop not included.',
    { Channels: '4', Includes: 'Controller, 2 booth monitors, headphones, cables' }],

  // Screens & Display
  ['av', 'Screens & Display', 'Full HD Projector, 5000 Lumens', 'both', 950, 45, 220, 8, 'new', [8761523, 8761326],
    'Bright laser projector for conferences and outdoor cinema. HDMI and wireless input.',
    { Brightness: '5000 lumens', Resolution: '1920 × 1080', Inputs: 'HDMI, wireless' }],
  ['av', 'Screens & Display', 'Projection Screen with Stand, 3 m', 'both', 180, 18, 85, 10, 'new', [8761332],
    'Front-projection screen on a tripod frame. Sets up in five minutes.',
    { Size: '3 × 1.7 m (16:9)', Frame: 'Aluminium tripod', Surface: 'Matte white' }],

  // Stages/Platforms/Exhibition
  ['av', 'Stages/Platforms/Exhibition', 'Modular Stage Platform, 2 × 1 m', 'rent', 0, 25, 120, 30, 'used', [26285734],
    'Aluminium stage deck with anti-slip top. Combine panels for any stage size; legs from 40 to 100 cm.',
    { Panel: '2 × 1 m', Height: '40–100 cm', Load: '750 kg/m²', Includes: 'Legs, clamps, skirting' }],
  ['av', 'Stages/Platforms/Exhibition', 'Exhibition Booth, 3 × 3 m', 'rent', 0, 90, 450, 6, 'used', [40987443, 40987442],
    'Shell-scheme booth with white panels, fascia board and spotlights. Your graphics printed on request.',
    { Size: '3 × 3 m', Panels: 'White laminate', Lighting: '3 spotlights', Power: '1 socket' }],
  ['av', 'Stages/Platforms/Exhibition', 'Furnished Exhibition Stand', 'rent', 0, 160, 800, 3, 'used', [31311141],
    'Open exhibition stand with timber finish, counter, lounge chairs and display shelving.',
    { Size: '4 × 4 m', Includes: 'Counter, 4 chairs, shelving, lighting' }],

  // Decoration & Styling
  ['setup', 'Decoration & Styling', 'Floral Wedding Arch', 'rent', 0, 120, 550, 4, 'used', [30815990, 15242526],
    'Arch dressed with fresh-look silk flowers and greenery for ceremonies and photo corners.',
    { Size: '2.4 m high, 2 m wide', Flowers: 'Silk roses and greenery', Setup: 'Included' }],
  ['setup', 'Decoration & Styling', 'White Rose Arch Backdrop', 'rent', 0, 150, 700, 2, 'used', [38701673, 2788495],
    'Full white-flower arch with hanging lights for indoor ceremonies and stage backdrops.',
    { Size: '2.6 m high, 2.4 m wide', Lighting: 'Warm fairy lights', Setup: 'Included' }],
  ['setup', 'Decoration & Styling', 'Candle and Flower Centerpiece', 'both', 24, 6, 28, 60, 'new', [29040917, 29040932],
    'Low floral centerpiece with three glass candle holders. LED candles included.',
    { Height: '25 cm', Candles: '3 LED pillar candles', Flowers: 'Silk, white and blush' }],
  ['setup', 'Decoration & Styling', 'White Table Linen Set', 'both', 16, 3, 14, 120, 'new', [7651664, 28613092],
    'Round white tablecloth with ten matching cloth napkins, washed and pressed.',
    { Tablecloth: '300 cm round', Napkins: '10, 45 × 45 cm', Fabric: 'Polyester linen-look' }],
  ['setup', 'Decoration & Styling', 'Balloon Arch Kit', 'sale', 45, 0, 0, 35, 'new', [10651684],
    'DIY organic balloon arch kit with 120 balloons, strip and glue dots. Colours on request.',
    { Balloons: '120 latex', Length: 'About 4 m', Includes: 'Arch strip, glue dots, pump' }],
  ['setup', 'Decoration & Styling', 'Reception Hall Draping and Decor', 'rent', 0, 220, 1000, 2, 'used', [11282245, 31253384],
    'Ceiling and wall draping with lighting and decor pieces for a full reception hall.',
    { Coverage: 'Up to 400 m²', Fabric: 'White chiffon', Setup: 'Included, 4 hours' }],

  // Photography & Documentation
  ['av', 'Photography & Documentation', 'DSLR Camera Kit with Tripod', 'rent', 0, 40, 190, 5, 'used', [5653947, 12162521],
    'Full-frame camera with 24–70 mm lens, tripod, two batteries and memory cards.',
    { Lens: '24–70 mm f/2.8', Includes: 'Tripod, 2 batteries, 2 × 64 GB cards' }],
  ['av', 'Photography & Documentation', 'Telephoto Lens Package', 'rent', 0, 30, 140, 4, 'used', [29922309],
    '70–200 mm telephoto lens with tripod collar for stage and ceremony shots from a distance.',
    { Lens: '70–200 mm f/2.8', Includes: 'Tripod collar, hood, case' }],
  ['av', 'Photography & Documentation', 'Instant Photo Booth Kit', 'rent', 0, 65, 300, 4, 'used', [19758073],
    'Instant camera, film for 100 prints, props box and a guest album for weddings and birthdays.',
    { Prints: '100 instant prints', Includes: 'Camera, props, guest album' }],

  // Other (catering equipment)
  ['setup', 'Other', 'Stainless Steel Chafing Dish', 'both', 55, 6, 28, 50, 'new', [2291367],
    'Full-size chafing dish with water pan, food pan and fuel holders. Keeps buffet food hot.',
    { Capacity: '9 L', Material: 'Stainless steel', Includes: 'Water pan, food pan, 2 fuel holders' }],
  ['setup', 'Other', 'Gold Buffet Chafing Set', 'rent', 0, 14, 65, 24, 'used', [39621982],
    'Gold-finish chafing dishes with roll-top lids for formal buffets.',
    { Capacity: '8 L', Finish: 'Gold', Lid: 'Roll-top' }],
  ['setup', 'Other', 'Glass Beverage Dispenser, 8 L', 'both', 32, 4, 18, 40, 'new', [14048837, 5804024],
    'Clear glass drink dispenser with tap and stand for lemonade, juice and infused water.',
    { Capacity: '8 L', Material: 'Glass with steel tap', Includes: 'Stand, ice core' }],
];

if (apply && !backupDir) fail('--apply needs --backup-dir <dir>. Nothing was changed.');
if (replace && !apply) fail('--replace works only with --apply. Nothing was changed.');

const [existing, companies, categories] = await Promise.all([read(PRODUCTS), read(COMPANIES), read(CATEGORIES)]);

if (backupDir) {
  mkdirSync(backupDir, { recursive: true });
  const file = join(backupDir, `products-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
  writeFileSync(file, JSON.stringify(existing, null, 2));
  console.log(`Backup: ${existing.length} products saved to ${file}`);
}

const categoryId = new Map(categories.filter((c) => c.type === 'product').map((c) => [normalize(c.name), String(c.id)]));
const deliveryFor = new Map();
for (const [key, id] of Object.entries(sellers)) {
  const company = companies.find((c) => String(c.id) === id);
  if (!company) fail(`Company ${id} (${key}) not found. Nothing was changed.`);
  const approved = partnerships(company).find((p) => p.status === 'approved');
  deliveryFor.set(key, approved?.providerId ?? null);
  console.log(`Seller ${key}: ${company.name} (id ${id}), delivery partner ${approved?.providerId ?? 'none approved'}`);
}
// A seller with no approved partner gets the other seller's provider, so the product is complete;
// checkout blocks it until that company approves the partnership.
const fallbackProvider = [...deliveryFor.values()].find(Boolean) ?? null;
for (const [key, provider] of deliveryFor) {
  if (!provider) {
    console.log(`WARNING: ${key} seller has no approved delivery partner. Its products use provider ${fallbackProvider} and can't be checked out until that partnership is approved.`);
    deliveryFor.set(key, fallbackProvider);
  }
}

const planned = CATALOG.map(([seller, category, name, offerType, salePrice, dailyRentalPrice, weeklyRentalPrice, quantity,
  condition, images, description, specifications]) => {
  const catId = categoryId.get(normalize(category));
  if (!catId) fail(`Product category "${category}" not found. Nothing was changed.`);
  return {
    companyId: sellers[seller],
    deliveryProviderId: deliveryFor.get(seller) ?? undefined,
    name, images: images.map(photo), categoryId: catId, description, offerType,
    salePrice, dailyRentalPrice, weeklyRentalPrice, quantity, specifications, condition,
    rentalTerms: offerType === 'sale' ? '' : RENTAL_TERMS,
    deliveryTerms: DELIVERY_TERMS,
    returnTerms: offerType === 'rent' ? '' : RETURN_TERMS,
    additionalFees: offerType === 'sale' ? '' : 'Setup outside Amman: 15 JOD.',
    availability: { available: true, availableFrom: TODAY, availableUntil: null },
  };
});

if (flag('--check-images')) {
  const urls = [...new Set(planned.flatMap((p) => p.images))];
  const broken = [];
  for (const url of urls) {
    const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(15000) }).catch(() => null);
    if (!r?.ok || !String(r.headers.get('content-type')).startsWith('image/')) broken.push(url);
  }
  console.log(`Images: ${urls.length - broken.length} of ${urls.length} load.`);
  if (broken.length) fail(`Broken images:\n${broken.join('\n')}\nNothing was changed.`);
}

const key = (p) => `${p.companyId}|${normalize(p.name)}`;
const plannedKeys = new Set(planned.map(key));
const existingKeys = new Set(existing.map(key));
const toDelete = replace ? existing.filter((p) => !plannedKeys.has(key(p))) : [];
const toCreate = planned.filter((p) => !existingKeys.has(key(p)));

console.log(`\nExisting products: ${existing.length}. Catalog: ${planned.length}.`);
for (const p of toDelete) console.log(`delete  #${p.id} ${p.name}`);
for (const p of planned) console.log(`${existingKeys.has(key(p)) ? 'keep   ' : 'create '} ${p.name} (company ${p.companyId})`);

if (!apply) {
  console.log('\nDry run. Add --apply to create (and --replace to delete the others).');
  process.exit(0);
}

// Create first, then delete: MockAPI hands out max(id) + 1, so creating into an emptied resource
// would reuse old ids, and old orders, rentals, carts, reviews and wishlists would then point at the
// new products. Creating while the old records still exist keeps every new id above the old ones.
for (const p of toCreate) {
  const r = await fetch(PRODUCTS, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(p),
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) fail(`Create "${p.name}" failed (HTTP ${r.status}). Stopped; re-run to create the rest.`);
  console.log(`created #${(await r.json()).id} ${p.name}`);
}
for (const p of toDelete) {
  const r = await fetch(`${PRODUCTS}/${encodeURIComponent(p.id)}`, { method: 'DELETE', signal: AbortSignal.timeout(15000) });
  if (!r.ok && r.status !== 404) fail(`Delete #${p.id} failed (HTTP ${r.status}). Stopped; the backup has every record.`);
  console.log(`deleted #${p.id}`);
}
console.log(`\nDone: ${toDelete.length} deleted, ${toCreate.length} created.`);

async function read(url) {
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (r.status === 404) return [];
  if (!r.ok) fail(`Could not read ${url} (HTTP ${r.status}). Nothing was changed.`);
  return r.json();
}

function partnerships(company) {
  try {
    const value = typeof company.deliveryPartner === 'string' ? JSON.parse(company.deliveryPartner) : company.deliveryPartner;
    return (Array.isArray(value) ? value : value ? [value] : []).filter((p) => p && typeof p === 'object');
  } catch {
    return [];
  }
}

function normalize(value) {
  return String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function fail(message) {
  console.error(message);
  process.exit(1);
}
