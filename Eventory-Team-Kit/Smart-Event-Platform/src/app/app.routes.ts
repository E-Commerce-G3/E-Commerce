import { Routes } from '@angular/router';
import {
  adminGuard,
  companyGuard,
  customerGuard, guestOrCustomerGuard,
  deliveryGuard,
  providerGuard,
  signedInGuard,
} from './guards/account-access';
import { AdminLayout } from './layouts/admin-layout/admin-layout';
import { CompanyLayout } from './layouts/company-layout/company-layout';
import { DeliveryLayout } from './layouts/delivery-layout/delivery-layout';
import { ProviderLayout } from './layouts/provider-layout/provider-layout';
import { checkoutRequired } from './pages/commerce/checkout-required';
import { commerceCustomerId } from './pages/commerce/cart-identity';
import { commerceCompanyId } from './pages/commerce/company-identity';
import { PublicLayout } from './layouts/public-layout/public-layout';
import { aiAAdminRoutes, aiACompanyRoutes, aiAPublicRoutes } from './pages/ai/ai-a.routes';
import { aiBAdminRoutes, aiBCompanyRoutes, aiBProviderRoutes, aiBPublicRoutes } from './pages/ai/ai-b.routes';

// All 59 Eventory pages (see docs/page-registry.md). Every page is lazy-loaded.
// Keep static paths (e.g. products/compare) above parameterised ones (products/:id).
export const routes: Routes = [
  {
    path: 'company',
    canActivateChild: [companyGuard],
    component: CompanyLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      // 41 · Dashboard Home (Company) · P6 Amani
      {
        path: 'dashboard',
        title: 'Dashboard Home (Company) · Eventory',
        loadComponent: () =>
          import('./pages/company/company-dashboard-home/company-dashboard-home').then((m) => m.CompanyDashboardHome),
      },
      // 42 · Manage Products · P4 Saif
      {
        path: 'products',
        title: 'Manage Products · Eventory',
        loadComponent: () =>
          import('./pages/company/company-manage-products/company-manage-products').then((m) => m.CompanyManageProducts),
      },
      // 43 · Manage Rentals · P2 Ghaith
      {
        path: 'rentals',
        title: 'Manage Rentals · Eventory',
        loadComponent: () =>
          import('./pages/company/company-manage-rentals/company-manage-rentals').then((m) => m.CompanyManageRentals),
      },
      // 44 · Inventory Management · P1 Ahmad
      {
        path: 'inventory',
        resolve: { companyId: commerceCompanyId },
        title: 'Inventory Management · Eventory',
        loadComponent: () =>
          import('./pages/company/company-inventory-management/company-inventory-management').then((m) => m.CompanyInventoryManagement),
      },
      // 47 · Availability Calendar · P2 Ghaith
      {
        path: 'availability',
        title: 'Availability Calendar · Eventory',
        loadComponent: () =>
          import('./pages/company/company-availability-calendar/company-availability-calendar').then((m) => m.CompanyAvailabilityCalendar),
      },
      // 48 · Manage Orders · P1 Ahmad
      {
        path: 'orders',
        resolve: { companyId: commerceCompanyId },
        title: 'Manage Orders · Eventory',
        loadComponent: () =>
          import('./pages/company/company-manage-orders/company-manage-orders').then((m) => m.CompanyManageOrders),
      },
      // 49 · Financial Reports · P6 Amani
      {
        path: 'reports',
        title: 'Financial Reports · Eventory',
        loadComponent: () =>
          import('./pages/company/company-financial-reports/company-financial-reports').then((m) => m.CompanyFinancialReports),
      },
      // 50 · Company Profile Management · P6 Amani
      {
        path: 'profile',
        title: 'Company Profile Management · Eventory',
        loadComponent: () =>
          import('./pages/company/company-profile-management/company-profile-management').then((m) => m.CompanyProfileManagement),
      },
      {
        path: 'portfolio',
        title: 'Portfolio & Reviews · Eventory',
        data: { equipmentPortfolio: true },
        loadComponent: () =>
          import('./pages/provider/provider-portfolio/provider-portfolio').then((m) => m.ProviderPortfolio),
      },
      // Delivery partner (integration 2026-12-09) · P1 Ahmad
      {
        path: 'delivery-partner',
        title: 'Delivery Partner · Eventory',
        loadComponent: () =>
          import('./pages/company/company-delivery-partner/company-delivery-partner').then((m) => m.CompanyDeliveryPartner),
      },
      // Service pages moved to /provider (integration 2026-12-09).
      { path: 'services', redirectTo: '/provider/services' },
      { path: 'bookings', redirectTo: '/provider/bookings' },
      { path: 'ai/package-builder', redirectTo: '/provider/ai/package-builder' },
      // AI and advanced features (brief section 8).
      ...aiACompanyRoutes,
      ...aiBCompanyRoutes,
    ],
  },
  // Service providers (integration 2026-12-09): their own service and its bookings only.
  {
    path: 'provider',
    canActivateChild: [providerGuard],
    component: ProviderLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      // 41 · Dashboard Home · P6 Amani
      {
        path: 'dashboard',
        title: 'Dashboard Home (Service Provider) · Eventory',
        loadComponent: () =>
          import('./pages/company/company-dashboard-home/company-dashboard-home').then((m) => m.CompanyDashboardHome),
      },
      // 45 · Manage Services · P5 Lujain
      {
        path: 'services',
        title: 'Manage Services · Eventory',
        loadComponent: () =>
          import('./pages/company/company-manage-services/company-manage-services').then((m) => m.CompanyManageServices),
      },
      // 46 · Manage Bookings · P3 Abdallah
      {
        path: 'bookings',
        title: 'Manage Bookings · Eventory',
        loadComponent: () =>
          import('./pages/company/company-manage-bookings/company-manage-bookings').then((m) => m.CompanyManageBookings),
      },
      {
        path: 'portfolio',
        title: 'Portfolio & Reviews · Eventory',
        loadComponent: () =>
          import('./pages/provider/provider-portfolio/provider-portfolio').then((m) => m.ProviderPortfolio),
      },
      // 49 · Financial Reports · P6 Amani
      {
        path: 'reports',
        title: 'Financial Reports · Eventory',
        loadComponent: () =>
          import('./pages/company/company-financial-reports/company-financial-reports').then((m) => m.CompanyFinancialReports),
      },
      // 50 · Profile Management · P6 Amani
      {
        path: 'profile',
        title: 'Provider Profile Management · Eventory',
        loadComponent: () =>
          import('./pages/company/company-profile-management/company-profile-management').then((m) => m.CompanyProfileManagement),
      },
      // AI package builder (brief 12): packages are built from the provider's services.
      ...aiBProviderRoutes,
    ],
  },
  // Delivery providers (integration 2026-12-09) · P1 Ahmad: partner requests, deliveries, earnings.
  {
    path: 'delivery',
    canActivateChild: [deliveryGuard],
    component: DeliveryLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        title: 'Delivery Dashboard · Eventory',
        loadComponent: () =>
          import('./pages/delivery/delivery-dashboard/delivery-dashboard').then((m) => m.DeliveryDashboard),
      },
      {
        path: 'requests',
        title: 'Partner Requests · Eventory',
        loadComponent: () =>
          import('./pages/delivery/delivery-requests/delivery-requests').then((m) => m.DeliveryRequests),
      },
      {
        path: 'partners',
        title: 'Partner Companies · Eventory',
        loadComponent: () =>
          import('./pages/delivery/delivery-partner-companies/delivery-partner-companies').then((m) => m.DeliveryPartnerCompanies),
      },
      {
        path: 'deliveries',
        title: 'Deliveries · Eventory',
        loadComponent: () =>
          import('./pages/delivery/delivery-deliveries/delivery-deliveries').then((m) => m.DeliveryDeliveries),
      },
      {
        path: 'earnings',
        title: 'Delivery Earnings · Eventory',
        loadComponent: () =>
          import('./pages/delivery/delivery-earnings/delivery-earnings').then((m) => m.DeliveryEarnings),
      },
      // 50 · Profile Management · P6 Amani
      {
        path: 'profile',
        title: 'Delivery Profile Management · Eventory',
        loadComponent: () =>
          import('./pages/company/company-profile-management/company-profile-management').then((m) => m.CompanyProfileManagement),
      },
    ],
  },
  {
    path: 'admin',
    canActivateChild: [adminGuard],
    component: AdminLayout,
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      // 51 · Admin Dashboard Home · P7 Ruaa
      {
        path: 'dashboard',
        title: 'Admin Dashboard Home · Eventory',
        loadComponent: () =>
          import('./pages/admin/admin-dashboard-home/admin-dashboard-home').then((m) => m.AdminDashboardHome),
      },
      // 52 · Manage Users · P7 Ruaa
      {
        path: 'users',
        title: 'Manage Users · Eventory',
        loadComponent: () =>
          import('./pages/admin/admin-manage-users/admin-manage-users').then((m) => m.AdminManageUsers),
      },
      // 53 · Manage Companies · P7 Ruaa
      {
        path: 'companies',
        title: 'Manage Companies · Eventory',
        loadComponent: () =>
          import('./pages/admin/admin-manage-companies/admin-manage-companies').then((m) => m.AdminManageCompanies),
      },
      // 54 · Manage Products · P7 Ruaa
      {
        path: 'products',
        title: 'Manage Products · Eventory',
        loadComponent: () =>
          import('./pages/admin/admin-manage-products/admin-manage-products').then((m) => m.AdminManageProducts),
      },
      // 55 · Manage Services & Venues · P7 Ruaa
      {
        path: 'services-venues',
        title: 'Manage Services & Venues · Eventory',
        loadComponent: () =>
          import('./pages/admin/admin-manage-services-venues/admin-manage-services-venues').then((m) => m.AdminManageServicesVenues),
      },
      // 56 · Manage Categories · P7 Ruaa
      {
        path: 'categories',
        title: 'Manage Categories · Eventory',
        loadComponent: () =>
          import('./pages/admin/admin-manage-categories/admin-manage-categories').then((m) => m.AdminManageCategories),
      },
      // 57 · Manage Orders & Rentals · P7 Ruaa
      {
        path: 'orders-rentals',
        title: 'Manage Orders & Rentals · Eventory',
        loadComponent: () =>
          import('./pages/admin/admin-manage-orders-rentals/admin-manage-orders-rentals').then((m) => m.AdminManageOrdersRentals),
      },
      // 58 · Manage Bookings · P7 Ruaa
      {
        path: 'bookings',
        title: 'Manage Bookings · Eventory',
        loadComponent: () =>
          import('./pages/admin/admin-manage-bookings/admin-manage-bookings').then((m) => m.AdminManageBookings),
      },
      // 59 · Reports & Analytics · P7 Ruaa
      {
        path: 'reports',
        title: 'Reports & Analytics · Eventory',
        loadComponent: () =>
          import('./pages/admin/admin-reports-analytics/admin-reports-analytics').then((m) => m.AdminReportsAnalytics),
      },
      // AI and advanced features (brief section 8).
      ...aiAAdminRoutes,
      ...aiBAdminRoutes,
    ],
  },
  {
    path: '',
    component: PublicLayout,
    children: [
      // 01 · Home Page · P4 Saif
      {
        path: '',
        pathMatch: 'full',
        title: 'Home Page · Eventory',
        loadComponent: () =>
          import('./pages/public/home/home').then((m) => m.Home),
      },
      // The same Home page without the Studio entrance opening over it (navbar "Home" link).
      {
        path: 'home',
        title: 'Home Page · Eventory',
        data: { entrance: false },
        loadComponent: () =>
          import('./pages/public/home/home').then((m) => m.Home),
      },
      // 02 · About Us · P4 Saif
      {
        path: 'about',
        title: 'About Us · Eventory',
        loadComponent: () =>
          import('./pages/public/about/about').then((m) => m.About),
      },
      // 03 · Contact Us · P4 Saif
      {
        path: 'contact',
        title: 'Contact Us · Eventory',
        loadComponent: () =>
          import('./pages/public/contact/contact').then((m) => m.Contact),
      },
      // 04 · Companies Listing · P6 Amani
      {
        path: 'companies',
        title: 'Companies Listing · Eventory',
        loadComponent: () =>
          import('./pages/public/companies-listing/companies-listing').then((m) => m.CompaniesListing),
      },
      // 05 · Company Profile · P6 Amani
      {
        path: 'companies/:id',
        title: 'Company Profile · Eventory',
        loadComponent: () =>
          import('./pages/public/company-profile/company-profile').then((m) => m.CompanyProfile),
      },
      // 06 · Products Listing · P4 Saif
      {
        path: 'products',
        title: 'Products Listing · Eventory',
        loadComponent: () =>
          import('./pages/marketplace/products-listing/products-listing').then((m) => m.ProductsListing),
      },
      // 08 · Compare Products · P4 Saif
      {
        path: 'products/compare',
        title: 'Compare Products · Eventory',
        loadComponent: () =>
          import('./pages/marketplace/compare-products/compare-products').then((m) => m.CompareProducts),
      },
      // 07 · Product Details · P4 Saif
      {
        path: 'products/:id',
        title: 'Product Details · Eventory',
        loadComponent: () =>
          import('./pages/marketplace/product-details/product-details').then((m) => m.ProductDetails),
      },
      // 09 · Wishlist · P4 Saif
      {
        path: 'wishlist',
        canActivate: [customerGuard],
        title: 'Wishlist · Eventory',
        loadComponent: () =>
          import('./pages/marketplace/wishlist/wishlist').then((m) => m.Wishlist),
      },
      // 10 · Advanced Search · P4 Saif
      {
        path: 'search',
        title: 'Advanced Search · Eventory',
        loadComponent: () =>
          import('./pages/marketplace/advanced-search/advanced-search').then((m) => m.AdvancedSearch),
      },
      // 11 · Rental Details · P2 Ghaith
      {
        path: 'rentals/details/:productId',
        title: 'Rental Details · Eventory',
        loadComponent: () =>
          import('./pages/rentals/rental-details/rental-details').then((m) => m.RentalDetails),
      },
      // 12 · Rental Checkout · P2 Ghaith
      {
        path: 'rentals/checkout',
        canActivate: [customerGuard],
        title: 'Rental Checkout · Eventory',
        loadComponent: () =>
          import('./pages/rentals/rental-checkout/rental-checkout').then((m) => m.RentalCheckout),
      },
      // 13 · Rental Confirmation · P2 Ghaith
      {
        path: 'rentals/confirmation/:id',
        title: 'Rental Confirmation · Eventory',
        loadComponent: () =>
          import('./pages/rentals/rental-confirmation/rental-confirmation').then((m) => m.RentalConfirmation),
      },
      // 14 · My Rentals · P2 Ghaith
      {
        path: 'account/rentals',
        canActivate: [customerGuard],
        title: 'My Rentals · Eventory',
        loadComponent: () =>
          import('./pages/rentals/my-rentals/my-rentals').then((m) => m.MyRentals),
      },
      // 15 · Rental Order Details · P2 Ghaith
      {
        path: 'account/rentals/:id',
        canActivate: [customerGuard],
        title: 'Rental Order Details · Eventory',
        loadComponent: () =>
          import('./pages/rentals/rental-order-details/rental-order-details').then((m) => m.RentalOrderDetails),
      },
      // 16 · Services Listing · P5 Lujain
      {
        path: 'services',
        title: 'Services Listing · Eventory',
        loadComponent: () =>
          import('./pages/services/services-listing/services-listing').then((m) => m.ServicesListing),
      },
      // 17 · Service Details · P5 Lujain
      {
        path: 'services/:id',
        title: 'Service Details · Eventory',
        loadComponent: () =>
          import('./pages/services/service-details/service-details').then((m) => m.ServiceDetails),
      },
      // 18 · Service Booking · P3 Abdallah
      {
        path: 'services/:id/book',
        canActivate: [customerGuard],
        title: 'Service Booking · Eventory',
        loadComponent: () =>
          import('./pages/services/service-booking/service-booking').then((m) => m.ServiceBooking),
      },
      // 19 · My Bookings · P3 Abdallah
      {
        path: 'account/bookings',
        canActivate: [customerGuard],
        title: 'My Bookings · Eventory',
        loadComponent: () =>
          import('./pages/services/my-bookings/my-bookings').then((m) => m.MyBookings),
      },
      // 20 · Venues Listing · P5 Lujain
      {
        path: 'venues',
        title: 'Venues Listing · Eventory',
        loadComponent: () =>
          import('./pages/venues/venues-listing/venues-listing').then((m) => m.VenuesListing),
      },
      // 21 · Venue Details · P5 Lujain
      {
        path: 'venues/:id',
        title: 'Venue Details · Eventory',
        loadComponent: () =>
          import('./pages/venues/venue-details/venue-details').then((m) => m.VenueDetails),
      },
      // 22 · Venue Booking · P3 Abdallah
      {
        path: 'venues/:id/book',
        canActivate: [customerGuard],
        title: 'Venue Booking · Eventory',
        loadComponent: () =>
          import('./pages/venues/venue-booking/venue-booking').then((m) => m.VenueBooking),
      },
      // 23 · Catering Listing · P5 Lujain
      {
        path: 'catering',
        title: 'Catering Listing · Eventory',
        loadComponent: () =>
          import('./pages/catering/catering-listing/catering-listing').then((m) => m.CateringListing),
      },
      // 24 · Catering Details · P5 Lujain
      {
        path: 'catering/:id',
        title: 'Catering Details · Eventory',
        loadComponent: () =>
          import('./pages/catering/catering-details/catering-details').then((m) => m.CateringDetails),
      },
      // 25 · Catering Booking · P3 Abdallah
      {
        path: 'catering/:id/book',
        canActivate: [customerGuard],
        title: 'Catering Booking · Eventory',
        loadComponent: () =>
          import('./pages/catering/catering-booking/catering-booking').then((m) => m.CateringBooking),
      },
      // 26 · Create Event · P3 Abdallah
      {
        path: 'events/create',
        canActivate: [customerGuard],
        title: 'Create Event · Eventory',
        loadComponent: () =>
          import('./pages/events/create-event/create-event').then((m) => m.CreateEvent),
      },
      // 27 · My Events · P3 Abdallah
      {
        path: 'events',
        canActivate: [customerGuard],
        title: 'My Events · Eventory',
        loadComponent: () =>
          import('./pages/events/my-events/my-events').then((m) => m.MyEvents),
      },
      // 28 · Event Details · P3 Abdallah
      {
        path: 'events/:id',
        canActivate: [customerGuard],
        title: 'Event Details · Eventory',
        loadComponent: () =>
          import('./pages/events/event-details/event-details').then((m) => m.EventDetails),
      },
      // 29 · Event Requirements · P3 Abdallah
      {
        path: 'events/:id/requirements',
        canActivate: [customerGuard],
        title: 'Event Requirements · Eventory',
        loadComponent: () =>
          import('./pages/events/event-requirements/event-requirements').then((m) => m.EventRequirements),
      },
      // 30 · Shopping Cart · P1 Ahmad
      {
        path: 'cart',
        resolve: { customerId: commerceCustomerId },
        canActivate: [guestOrCustomerGuard],
        title: 'Shopping Cart · Eventory',
        loadComponent: () =>
          import('./pages/commerce/shopping-cart/shopping-cart').then((m) => m.ShoppingCart),
      },
      // 31 · Checkout · P1 Ahmad
      {
        path: 'checkout',
        resolve: { customerId: commerceCustomerId },
        canActivate: [guestOrCustomerGuard],
        title: 'Checkout · Eventory',
        loadComponent: () =>
          import('./pages/commerce/checkout/checkout').then((m) => m.Checkout),
      },
      // 32 · Payment · P1 Ahmad
      {
        path: 'payment',
        resolve: { customerId: commerceCustomerId },
        canActivate: [guestOrCustomerGuard, checkoutRequired],
        title: 'Payment · Eventory',
        loadComponent: () =>
          import('./pages/commerce/payment/payment').then((m) => m.Payment),
      },
      // 33 · Order Confirmation · P1 Ahmad
      {
        path: 'orders/confirmation/:id',
        resolve: { customerId: commerceCustomerId },
        canActivate: [customerGuard],
        title: 'Order Confirmation · Eventory',
        loadComponent: () =>
          import('./pages/commerce/order-confirmation/order-confirmation').then((m) => m.OrderConfirmation),
      },
      {
        path: 'orders/confirmation',
        pathMatch: 'full',
        title: 'Order Confirmation · Eventory',
        loadComponent: () =>
          import('./pages/commerce/order-confirmation/order-confirmation').then((m) => m.OrderConfirmation),
      },
      // 34 · My Orders · P1 Ahmad
      {
        path: 'account/orders',
        resolve: { customerId: commerceCustomerId },
        canActivate: [customerGuard],
        title: 'My Orders · Eventory',
        loadComponent: () =>
          import('./pages/commerce/my-orders/my-orders').then((m) => m.MyOrders),
      },
      // 35 · Order Details · P1 Ahmad
      {
        path: 'account/orders/:id',
        resolve: { customerId: commerceCustomerId },
        canActivate: [customerGuard],
        title: 'Order Details · Eventory',
        loadComponent: () =>
          import('./pages/commerce/order-details/order-details').then((m) => m.OrderDetails),
      },
      // 38 · My Profile · P6 Amani
      {
        path: 'account/profile',
        canActivate: [signedInGuard],
        title: 'My Profile · Eventory',
        loadComponent: () =>
          import('./pages/account/my-profile/my-profile').then((m) => m.MyProfile),
      },
      // 39 · My Addresses · P6 Amani
      {
        path: 'account/addresses',
        canActivate: [signedInGuard],
        title: 'My Addresses · Eventory',
        loadComponent: () =>
          import('./pages/account/my-addresses/my-addresses').then((m) => m.MyAddresses),
      },
      // 40 · My Reviews · P6 Amani
      {
        path: 'account/reviews',
        canActivate: [signedInGuard],
        title: 'My Reviews · Eventory',
        loadComponent: () =>
          import('./pages/account/my-reviews/my-reviews').then((m) => m.MyReviews),
      },
      // AI customer agent (Agent B, 2026-12-10): acts for the customer after they confirm.
      {
        path: 'ai/agent',
        title: 'Eventory Agent · Eventory',
        data: { ai: { brief: [6, 14], title: 'Eventory agent', summary: 'Book, rent, add to cart, create an event or cancel a booking in plain words; it asks for anything missing and acts only after you confirm.', audience: 'customer' } },
        loadComponent: () =>
          import('./pages/ai/a/customer-agent/customer-agent').then((m) => m.CustomerAgentPage),
      },
      // AI and advanced features (brief section 8): Agent A and Agent B route files.
      ...aiAPublicRoutes,
      ...aiBPublicRoutes,
    ],
  },
  // Login and Register (Abdallah) come after PublicLayout: an empty-path parent placed first
  // would also match '/' and show an empty AuthLayout instead of the Home page.
  {
    path: '',
    data: { hideDevelopmentDirectory: true },
    loadComponent: () => import('./layouts/auth-layout/auth-layout').then((m) => m.AuthLayout),
    children: [
      // 36 · Login · P3 Abdallah
      {
        path: 'login',
        title: 'Login · Eventory',
        loadComponent: () =>
          import('./pages/auth/login/login').then((m) => m.Login),
      },
      // 37 · Register · P3 Abdallah
      {
        path: 'register',
        title: 'Register · Eventory',
        loadComponent: () =>
          import('./pages/auth/register/register').then((m) => m.Register),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
