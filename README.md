# Eventory

Eventory is a marketplace for planning events in Jordan. Customers buy or rent event equipment, book services, venues and catering, plan whole events and ask several companies for quotes in one place. Companies, service providers and delivery partners each run their part from their own dashboard, and admins approve accounts and manage the catalog.

Built with Angular 22, MockAPI and Firebase by a team of seven as a course project.

## What you can do

**Customers**
- Browse, search and compare equipment, then buy it or rent it for exact event days. Stock is checked again before payment.
- Book services, venues and catering for a date and time.
- Create an event, track its checklist and budget, and link bookings and rentals to it.
- Send a request for quotes to several companies and compare their offers.
- Pay with a test card, cash on delivery or a Stripe sandbox checkout. Track orders, rentals, returns and deliveries.
- Use the site in English, Arabic (right to left) or Russian, with prices in JOD, USD, EUR, SAR or AED.

**Companies** sell and rent equipment: products, inventory, orders, rentals, availability, delivery partners and reports.

**Service providers** offer their own service: services, packages, bookings and reports.

**Delivery providers** accept delivery requests from partner companies and move orders through shipping, drop-off and receipt.

**Admins** approve or reject business accounts, manage users, companies, categories and listings, and monitor orders, rentals and bookings.

**AI features** (optional, need the AI server): event designer, room scanner, budget planner, shopping assistant, rent-or-buy advisor, availability assistant, offer and quote comparison, seller tools for companies, and more. The full list and status is in [`docs/ai-features-status.md`](Eventory-Team-Kit/Smart-Event-Platform/docs/ai-features-status.md).

The site opens on **Eventory Studio**, an animated entrance: paint the street, enter the garage and look around the studio to pick where to go. The navbar's **Home** link (`/home`) opens the regular homepage directly.

## Tech stack

| Part | Used for |
|---|---|
| Angular 22 (standalone components, zoneless, plain CSS) | The web app |
| [MockAPI](https://mockapi.io) | All app data: products, orders, rentals, bookings, events, companies, categories and more |
| Firebase Authentication | Sign-in with email and password or Google |
| Firebase Realtime Database | Account type and approval status only |
| Node server (`server/`) | AI endpoints, Stripe sandbox checkout and passkeys, all optional |

MockAPI gives no real security and no live sync between users. Payments are test only.

## Getting started

You need Node.js **^22.22.3, ^24.15.0 or 26 and later** (Angular 22's requirement).

```powershell
cd Eventory-Team-Kit/Smart-Event-Platform
npm ci
npm start
```

Open http://localhost:4200. The app uses the live MockAPI projects and the Firebase project `eventory-jo`, so nothing else needs to be set up to browse.

### Optional servers

| Feature | Setup | Run |
|---|---|---|
| AI features | Put `NVIDIA_API_KEY` in `server/.env.local` (see `server/.env.example`) | `npm run dev` starts the AI server (port 3100) and the app together |
| Stripe sandbox checkout | Put `STRIPE_MODE=test` and a Stripe **test** secret key in `.env.local`. Details: [`docs/stripe-sandbox.md`](Eventory-Team-Kit/Smart-Event-Platform/docs/stripe-sandbox.md) | `npm run stripe:server`, then `npm run start:stripe` in a second terminal |
| Passkeys | Details: [`docs/passkeys.md`](Eventory-Team-Kit/Smart-Event-Platform/docs/passkeys.md) | `npm run passkeys:server` |

Never commit `.env.local` files or other keys. They are git-ignored.

### Scripts

| Command | What it does |
|---|---|
| `npm start` | Dev server on port 4200 (add `-- --port 4266` for another port) |
| `npm run dev` | AI server and dev server together |
| `npm run build` | Production build into `dist/eventory` |
| `npm test` | Unit tests |

## Accounts and roles

- **Customers** can use the site right after registering.
- **Companies** and **service providers** register as pending. An admin approves them before they can sign in. A service provider picks one service category at signup; the `Delivery` category makes it a delivery provider.
- After sign-in, each role goes to its own area: `/company`, `/provider`, `/delivery` or `/admin`.

## Project layout

```
Eventory-Team-Kit/Smart-Event-Platform/
├── src/app/
│   ├── pages/        one folder per area: public, marketplace, rentals, commerce, events, company, admin, ai ...
│   ├── layouts/      public navbar and footer, dashboard and auth layouts
│   ├── services/     one service per MockAPI resource, plus auth and reporting
│   ├── shared/       shared UI, styles, i18n and AI components
│   ├── guards/       route guards per role
│   └── models/       data types
├── server/           optional Node server: AI, Stripe, passkeys
├── firebase/         web config and Realtime Database rules
├── design-system/    tokens and visual rules
├── docs/             data contracts, MockAPI resources, page registry, reports
└── tasks/            one task file per team member
```

## Team

| | Member | Area |
|---|---|---|
| P1 | Ahmad | Purchase, cart and inventory |
| P2 | Ghaith | Rental management and shared UI |
| P3 | Abdallah | Booking, events and authentication |
| P4 | Saif | Products and public pages |
| P5 | Lujain | Services, venues and catering |
| P6 | Amani | Profiles and companies |
| P7 | Ruaa | Admin dashboard |

Team rules, data contracts and status values are in [`AGENTS.md`](Eventory-Team-Kit/Smart-Event-Platform/AGENTS.md). More detail is in [`docs/`](Eventory-Team-Kit/Smart-Event-Platform/docs).
