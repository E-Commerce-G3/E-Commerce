# Page registry

All 59 required pages, numbered as in `Smart_Event_Planning_Ecommerce_Project_Brief-v2.docx` and assigned as in `Event_Planning_Team_Distribution.pdf`. Each page is assigned exactly once.

- Every page has its own component (`.ts`, `.html`, `.css`) and route. Until its task is done, the page shows a placeholder listing its TODOs.
- "Task(s)" are the page tasks in the owner's task file. Task **status** lives only in that file.
- "Demo URL" is what the development page directory links to. `demo-id` is a literal placeholder; no data is loaded.
- Layout: `public` = `src/app/layouts/public-layout`, `company` = `company-layout`, `admin` = `admin-layout`.
- `/company` redirects to `/company/dashboard`, `/admin` to `/admin/dashboard`, and unknown URLs to `/`.

| # | Page | Owner | Route | Demo URL | Component | Layout | Task(s) |
|---:|---|---|---|---|---|---|---|
| 01 | Home Page | P4 Saif | `/` | `/` | `src/app/pages/public/home/home.ts` | public | [SAI-09](../tasks/saif.md) |
| 02 | About Us | P4 Saif | `/about` | `/about` | `src/app/pages/public/about/about.ts` | public | [SAI-10](../tasks/saif.md) |
| 03 | Contact Us | P4 Saif | `/contact` | `/contact` | `src/app/pages/public/contact/contact.ts` | public | [SAI-11](../tasks/saif.md) |
| 04 | Companies Listing | P6 Amani | `/companies` | `/companies` | `src/app/pages/public/companies-listing/companies-listing.ts` | public | [AMA-03](../tasks/amani.md) |
| 05 | Company Profile | P6 Amani | `/companies/:id` | `/companies/demo-id` | `src/app/pages/public/company-profile/company-profile.ts` | public | [AMA-04](../tasks/amani.md) |
| 06 | Products Listing | P4 Saif | `/products` | `/products` | `src/app/pages/marketplace/products-listing/products-listing.ts` | public | [SAI-03](../tasks/saif.md) |
| 07 | Product Details | P4 Saif | `/products/:id` | `/products/demo-id` | `src/app/pages/marketplace/product-details/product-details.ts` | public | [SAI-04](../tasks/saif.md), [SAI-05](../tasks/saif.md) |
| 08 | Compare Products | P4 Saif | `/products/compare` | `/products/compare` | `src/app/pages/marketplace/compare-products/compare-products.ts` | public | [SAI-06](../tasks/saif.md) |
| 09 | Wishlist | P4 Saif | `/wishlist` | `/wishlist` | `src/app/pages/marketplace/wishlist/wishlist.ts` | public | [SAI-07](../tasks/saif.md) |
| 10 | Advanced Search | P4 Saif | `/search` | `/search` | `src/app/pages/marketplace/advanced-search/advanced-search.ts` | public | [SAI-08](../tasks/saif.md) |
| 11 | Rental Details | P2 Ghaith | `/rentals/details/:productId` | `/rentals/details/demo-id` | `src/app/pages/rentals/rental-details/rental-details.ts` | public | [GHA-03](../tasks/ghaith.md) |
| 12 | Rental Checkout | P2 Ghaith | `/rentals/checkout` | `/rentals/checkout` | `src/app/pages/rentals/rental-checkout/rental-checkout.ts` | public | [GHA-04](../tasks/ghaith.md) |
| 13 | Rental Confirmation | P2 Ghaith | `/rentals/confirmation/:id` | `/rentals/confirmation/demo-id` | `src/app/pages/rentals/rental-confirmation/rental-confirmation.ts` | public | [GHA-05](../tasks/ghaith.md) |
| 14 | My Rentals | P2 Ghaith | `/account/rentals` | `/account/rentals` | `src/app/pages/rentals/my-rentals/my-rentals.ts` | public | [GHA-06](../tasks/ghaith.md) |
| 15 | Rental Order Details | P2 Ghaith | `/account/rentals/:id` | `/account/rentals/demo-id` | `src/app/pages/rentals/rental-order-details/rental-order-details.ts` | public | [GHA-07](../tasks/ghaith.md) |
| 16 | Services Listing | P5 Lujain | `/services` | `/services` | `src/app/pages/services/services-listing/services-listing.ts` | public | [LUJ-03](../tasks/lujain.md) |
| 17 | Service Details | P5 Lujain | `/services/:id` | `/services/demo-id` | `src/app/pages/services/service-details/service-details.ts` | public | [LUJ-04](../tasks/lujain.md) |
| 18 | Service Booking | P3 Abdallah | `/services/:id/book` | `/services/demo-id/book` | `src/app/pages/services/service-booking/service-booking.ts` | public | [ABD-08](../tasks/abdallah.md) |
| 19 | My Bookings | P3 Abdallah | `/account/bookings` | `/account/bookings` | `src/app/pages/services/my-bookings/my-bookings.ts` | public | [ABD-11](../tasks/abdallah.md) |
| 20 | Venues Listing | P5 Lujain | `/venues` | `/venues` | `src/app/pages/venues/venues-listing/venues-listing.ts` | public | [LUJ-05](../tasks/lujain.md) |
| 21 | Venue Details | P5 Lujain | `/venues/:id` | `/venues/demo-id` | `src/app/pages/venues/venue-details/venue-details.ts` | public | [LUJ-06](../tasks/lujain.md) |
| 22 | Venue Booking | P3 Abdallah | `/venues/:id/book` | `/venues/demo-id/book` | `src/app/pages/venues/venue-booking/venue-booking.ts` | public | [ABD-09](../tasks/abdallah.md) |
| 23 | Catering Listing | P5 Lujain | `/catering` | `/catering` | `src/app/pages/catering/catering-listing/catering-listing.ts` | public | [LUJ-07](../tasks/lujain.md) |
| 24 | Catering Details | P5 Lujain | `/catering/:id` | `/catering/demo-id` | `src/app/pages/catering/catering-details/catering-details.ts` | public | [LUJ-08](../tasks/lujain.md) |
| 25 | Catering Booking | P3 Abdallah | `/catering/:id/book` | `/catering/demo-id/book` | `src/app/pages/catering/catering-booking/catering-booking.ts` | public | [ABD-10](../tasks/abdallah.md) |
| 26 | Create Event | P3 Abdallah | `/events/create` | `/events/create` | `src/app/pages/events/create-event/create-event.ts` | public | [ABD-13](../tasks/abdallah.md) |
| 27 | My Events | P3 Abdallah | `/events` | `/events` | `src/app/pages/events/my-events/my-events.ts` | public | [ABD-14](../tasks/abdallah.md) |
| 28 | Event Details | P3 Abdallah | `/events/:id` | `/events/demo-id` | `src/app/pages/events/event-details/event-details.ts` | public | [ABD-15](../tasks/abdallah.md) |
| 29 | Event Requirements | P3 Abdallah | `/events/:id/requirements` | `/events/demo-id/requirements` | `src/app/pages/events/event-requirements/event-requirements.ts` | public | [ABD-16](../tasks/abdallah.md) |
| 30 | Shopping Cart | P1 Ahmad | `/cart` | `/cart` | `src/app/pages/commerce/shopping-cart/shopping-cart.ts` | public | [AHM-02](../tasks/ahmad.md) |
| 31 | Checkout | P1 Ahmad | `/checkout` | `/checkout` | `src/app/pages/commerce/checkout/checkout.ts` | public | [AHM-03](../tasks/ahmad.md) |
| 32 | Payment | P1 Ahmad | `/payment` | `/payment` | `src/app/pages/commerce/payment/payment.ts` | public | [AHM-04](../tasks/ahmad.md) |
| 33 | Order Confirmation | P1 Ahmad | `/orders/confirmation/:id` | `/orders/confirmation/demo-id` | `src/app/pages/commerce/order-confirmation/order-confirmation.ts` | public | [AHM-05](../tasks/ahmad.md) |
| 34 | My Orders | P1 Ahmad | `/account/orders` | `/account/orders` | `src/app/pages/commerce/my-orders/my-orders.ts` | public | [AHM-06](../tasks/ahmad.md) |
| 35 | Order Details | P1 Ahmad | `/account/orders/:id` | `/account/orders/demo-id` | `src/app/pages/commerce/order-details/order-details.ts` | public | [AHM-07](../tasks/ahmad.md) |
| 36 | Login | P3 Abdallah | `/login` | `/login` | `src/app/pages/auth/login/login.ts` | public | [ABD-04](../tasks/abdallah.md), [ABD-06](../tasks/abdallah.md) |
| 37 | Register | P3 Abdallah | `/register` | `/register` | `src/app/pages/auth/register/register.ts` | public | [ABD-03](../tasks/abdallah.md) |
| 38 | My Profile | P6 Amani | `/account/profile` | `/account/profile` | `src/app/pages/account/my-profile/my-profile.ts` | public | [AMA-05](../tasks/amani.md) |
| 39 | My Addresses | P6 Amani | `/account/addresses` | `/account/addresses` | `src/app/pages/account/my-addresses/my-addresses.ts` | public | [AMA-06](../tasks/amani.md) |
| 40 | My Reviews | P6 Amani | `/account/reviews` | `/account/reviews` | `src/app/pages/account/my-reviews/my-reviews.ts` | public | [AMA-07](../tasks/amani.md) |
| 41 | Dashboard Home (Company) | P6 Amani | `/company/dashboard` | `/company/dashboard` | `src/app/pages/company/company-dashboard-home/company-dashboard-home.ts` | company | [AMA-08](../tasks/amani.md) |
| 42 | Manage Products | P4 Saif | `/company/products` | `/company/products` | `src/app/pages/company/company-manage-products/company-manage-products.ts` | company | [SAI-02](../tasks/saif.md) |
| 43 | Manage Rentals | P2 Ghaith | `/company/rentals` | `/company/rentals` | `src/app/pages/company/company-manage-rentals/company-manage-rentals.ts` | company | [GHA-08](../tasks/ghaith.md) |
| 44 | Inventory Management | P1 Ahmad | `/company/inventory` | `/company/inventory` | `src/app/pages/company/company-inventory-management/company-inventory-management.ts` | company | [AHM-08](../tasks/ahmad.md) |
| 45 | Manage Services | P5 Lujain | `/company/services` | `/company/services` | `src/app/pages/company/company-manage-services/company-manage-services.ts` | company | [LUJ-02](../tasks/lujain.md) |
| 46 | Manage Bookings | P3 Abdallah | `/company/bookings` | `/company/bookings` | `src/app/pages/company/company-manage-bookings/company-manage-bookings.ts` | company | [ABD-12](../tasks/abdallah.md) |
| 47 | Availability Calendar | P2 Ghaith | `/company/availability` | `/company/availability` | `src/app/pages/company/company-availability-calendar/company-availability-calendar.ts` | company | [GHA-09](../tasks/ghaith.md) |
| 48 | Manage Orders | P1 Ahmad | `/company/orders` | `/company/orders` | `src/app/pages/company/company-manage-orders/company-manage-orders.ts` | company | [AHM-09](../tasks/ahmad.md) |
| 49 | Financial Reports | P6 Amani | `/company/reports` | `/company/reports` | `src/app/pages/company/company-financial-reports/company-financial-reports.ts` | company | [AMA-09](../tasks/amani.md) |
| 50 | Company Profile Management | P6 Amani | `/company/profile` | `/company/profile` | `src/app/pages/company/company-profile-management/company-profile-management.ts` | company | [AMA-02](../tasks/amani.md) |
| 51 | Admin Dashboard Home | P7 Ruaa | `/admin/dashboard` | `/admin/dashboard` | `src/app/pages/admin/admin-dashboard-home/admin-dashboard-home.ts` | admin | [RUA-03](../tasks/ruaa.md) |
| 52 | Manage Users | P7 Ruaa | `/admin/users` | `/admin/users` | `src/app/pages/admin/admin-manage-users/admin-manage-users.ts` | admin | [RUA-04](../tasks/ruaa.md) |
| 53 | Manage Companies | P7 Ruaa | `/admin/companies` | `/admin/companies` | `src/app/pages/admin/admin-manage-companies/admin-manage-companies.ts` | admin | [RUA-05](../tasks/ruaa.md) |
| 54 | Manage Products | P7 Ruaa | `/admin/products` | `/admin/products` | `src/app/pages/admin/admin-manage-products/admin-manage-products.ts` | admin | [RUA-06](../tasks/ruaa.md) |
| 55 | Manage Services & Venues | P7 Ruaa | `/admin/services-venues` | `/admin/services-venues` | `src/app/pages/admin/admin-manage-services-venues/admin-manage-services-venues.ts` | admin | [RUA-07](../tasks/ruaa.md) |
| 56 | Manage Categories | P7 Ruaa | `/admin/categories` | `/admin/categories` | `src/app/pages/admin/admin-manage-categories/admin-manage-categories.ts` | admin | [RUA-02](../tasks/ruaa.md) |
| 57 | Manage Orders & Rentals | P7 Ruaa | `/admin/orders-rentals` | `/admin/orders-rentals` | `src/app/pages/admin/admin-manage-orders-rentals/admin-manage-orders-rentals.ts` | admin | [RUA-08](../tasks/ruaa.md) |
| 58 | Manage Bookings | P7 Ruaa | `/admin/bookings` | `/admin/bookings` | `src/app/pages/admin/admin-manage-bookings/admin-manage-bookings.ts` | admin | [RUA-09](../tasks/ruaa.md) |
| 59 | Reports & Analytics | P7 Ruaa | `/admin/reports` | `/admin/reports` | `src/app/pages/admin/admin-reports-analytics/admin-reports-analytics.ts` | admin | [RUA-10](../tasks/ruaa.md) |

## Additional dashboard views

| Page | Owner | Route | Entry point | Access |
|---|---|---|---|---|
| Portfolio & reviews | P6 Amani | `/provider/portfolio` | `src/app/pages/provider/provider-portfolio/provider-portfolio.ts` | Service provider |
| Portfolio & reviews | P6 Amani | `/company/portfolio` | `src/app/pages/provider/provider-portfolio/provider-portfolio.ts` | Equipment company |

## Counts

| Owner | Pages | Task file |
|---|---:|---|
| P1 Ahmad | 8 | [`tasks/ahmad.md`](../tasks/ahmad.md) |
| P2 Ghaith | 7 | [`tasks/ghaith.md`](../tasks/ghaith.md) |
| P3 Abdallah | 11 | [`tasks/abdallah.md`](../tasks/abdallah.md) |
| P4 Saif | 9 | [`tasks/saif.md`](../tasks/saif.md) |
| P5 Lujain | 7 | [`tasks/lujain.md`](../tasks/lujain.md) |
| P6 Amani | 8 | [`tasks/amani.md`](../tasks/amani.md) |
| P7 Ruaa | 9 | [`tasks/ruaa.md`](../tasks/ruaa.md) |
| **Total** | **59** | |
