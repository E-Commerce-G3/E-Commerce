// Development navigation only: lists every placeholder page with a demo link.
// Detail routes use the literal id "demo-id"; nothing is loaded.
export interface DirectoryPage {
  number: string;
  title: string;
  owner: string;
  link: string;
}

export interface DirectorySection {
  id: string;
  label: string;
  pages: readonly DirectoryPage[];
}

export const PAGE_DIRECTORY: readonly DirectorySection[] = [
  {
    id: 'public',
    label: 'Public Pages (01–05)',
    pages: [
      { number: '01', title: 'Home Page', owner: 'P4 Saif', link: '/' },
      { number: '02', title: 'About Us', owner: 'P4 Saif', link: '/about' },
      { number: '03', title: 'Contact Us', owner: 'P4 Saif', link: '/contact' },
      { number: '04', title: 'Companies Listing', owner: 'P6 Amani', link: '/companies' },
      { number: '05', title: 'Company Profile', owner: 'P6 Amani', link: '/companies/demo-id' },
    ],
  },
  {
    id: 'marketplace',
    label: 'Equipment Marketplace (06–10)',
    pages: [
      { number: '06', title: 'Products Listing', owner: 'P4 Saif', link: '/products' },
      { number: '07', title: 'Product Details', owner: 'P4 Saif', link: '/products/demo-id' },
      { number: '08', title: 'Compare Products', owner: 'P4 Saif', link: '/products/compare' },
      { number: '09', title: 'Wishlist', owner: 'P4 Saif', link: '/wishlist' },
      { number: '10', title: 'Advanced Search', owner: 'P4 Saif', link: '/search' },
    ],
  },
  {
    id: 'rentals',
    label: 'Rental Management (11–15)',
    pages: [
      { number: '11', title: 'Rental Details', owner: 'P2 Ghaith', link: '/rentals/details/demo-id' },
      { number: '12', title: 'Rental Checkout', owner: 'P2 Ghaith', link: '/rentals/checkout' },
      { number: '13', title: 'Rental Confirmation', owner: 'P2 Ghaith', link: '/rentals/confirmation/demo-id' },
      { number: '14', title: 'My Rentals', owner: 'P2 Ghaith', link: '/account/rentals' },
      { number: '15', title: 'Rental Order Details', owner: 'P2 Ghaith', link: '/account/rentals/demo-id' },
    ],
  },
  {
    id: 'services',
    label: 'Services Marketplace (16–19)',
    pages: [
      { number: '16', title: 'Services Listing', owner: 'P5 Lujain', link: '/services' },
      { number: '17', title: 'Service Details', owner: 'P5 Lujain', link: '/services/demo-id' },
      { number: '18', title: 'Service Booking', owner: 'P3 Abdallah', link: '/services/demo-id/book' },
      { number: '19', title: 'My Bookings', owner: 'P3 Abdallah', link: '/account/bookings' },
    ],
  },
  {
    id: 'venues',
    label: 'Venues Marketplace (20–22)',
    pages: [
      { number: '20', title: 'Venues Listing', owner: 'P5 Lujain', link: '/venues' },
      { number: '21', title: 'Venue Details', owner: 'P5 Lujain', link: '/venues/demo-id' },
      { number: '22', title: 'Venue Booking', owner: 'P3 Abdallah', link: '/venues/demo-id/book' },
    ],
  },
  {
    id: 'catering',
    label: 'Catering (23–25)',
    pages: [
      { number: '23', title: 'Catering Listing', owner: 'P5 Lujain', link: '/catering' },
      { number: '24', title: 'Catering Details', owner: 'P5 Lujain', link: '/catering/demo-id' },
      { number: '25', title: 'Catering Booking', owner: 'P3 Abdallah', link: '/catering/demo-id/book' },
    ],
  },
  {
    id: 'events',
    label: 'Event Planning (26–29)',
    pages: [
      { number: '26', title: 'Create Event', owner: 'P3 Abdallah', link: '/events/create' },
      { number: '27', title: 'My Events', owner: 'P3 Abdallah', link: '/events' },
      { number: '28', title: 'Event Details', owner: 'P3 Abdallah', link: '/events/demo-id' },
      { number: '29', title: 'Event Requirements', owner: 'P3 Abdallah', link: '/events/demo-id/requirements' },
    ],
  },
  {
    id: 'commerce',
    label: 'E-Commerce (30–35)',
    pages: [
      { number: '30', title: 'Shopping Cart', owner: 'P1 Ahmad', link: '/cart' },
      { number: '31', title: 'Checkout', owner: 'P1 Ahmad', link: '/checkout' },
      { number: '32', title: 'Payment', owner: 'P1 Ahmad', link: '/payment' },
      { number: '33', title: 'Order Confirmation', owner: 'P1 Ahmad', link: '/orders/confirmation/demo-id' },
      { number: '34', title: 'My Orders', owner: 'P1 Ahmad', link: '/account/orders' },
      { number: '35', title: 'Order Details', owner: 'P1 Ahmad', link: '/account/orders/demo-id' },
    ],
  },
  {
    id: 'auth',
    label: 'Authentication (36–37)',
    pages: [
      { number: '36', title: 'Login', owner: 'P3 Abdallah', link: '/login' },
      { number: '37', title: 'Register', owner: 'P3 Abdallah', link: '/register' },
    ],
  },
  {
    id: 'account',
    label: 'Customer Account (38–40)',
    pages: [
      { number: '38', title: 'My Profile', owner: 'P6 Amani', link: '/account/profile' },
      { number: '39', title: 'My Addresses', owner: 'P6 Amani', link: '/account/addresses' },
      { number: '40', title: 'My Reviews', owner: 'P6 Amani', link: '/account/reviews' },
    ],
  },
  {
    id: 'company',
    label: 'Company / Seller Dashboard (41–50)',
    pages: [
      { number: '41', title: 'Dashboard Home (Company)', owner: 'P6 Amani', link: '/company/dashboard' },
      { number: '42', title: 'Manage Products', owner: 'P4 Saif', link: '/company/products' },
      { number: '43', title: 'Manage Rentals', owner: 'P2 Ghaith', link: '/company/rentals' },
      { number: '44', title: 'Inventory Management', owner: 'P1 Ahmad', link: '/company/inventory' },
      { number: '45', title: 'Manage Services (provider)', owner: 'P5 Lujain', link: '/provider/services' },
      { number: '46', title: 'Manage Bookings (provider)', owner: 'P3 Abdallah', link: '/provider/bookings' },
      { number: '47', title: 'Availability Calendar', owner: 'P2 Ghaith', link: '/company/availability' },
      { number: '48', title: 'Manage Orders', owner: 'P1 Ahmad', link: '/company/orders' },
      { number: '49', title: 'Financial Reports', owner: 'P6 Amani', link: '/company/reports' },
      { number: '50', title: 'Company Profile Management', owner: 'P6 Amani', link: '/company/profile' },
      { number: 'D1', title: 'Delivery Partner (company)', owner: 'P1 Ahmad', link: '/company/delivery-partner' },
      { number: 'D2', title: 'Delivery Dashboard', owner: 'P1 Ahmad', link: '/delivery/dashboard' },
      { number: 'D3', title: 'Partner Requests', owner: 'P1 Ahmad', link: '/delivery/requests' },
      { number: 'D4', title: 'Partner Companies', owner: 'P1 Ahmad', link: '/delivery/partners' },
      { number: 'D5', title: 'Deliveries', owner: 'P1 Ahmad', link: '/delivery/deliveries' },
      { number: 'D6', title: 'Delivery Earnings', owner: 'P1 Ahmad', link: '/delivery/earnings' },
    ],
  },
  {
    id: 'admin',
    label: 'Admin Dashboard (51–59)',
    pages: [
      { number: '51', title: 'Admin Dashboard Home', owner: 'P7 Ruaa', link: '/admin/dashboard' },
      { number: '52', title: 'Manage Users', owner: 'P7 Ruaa', link: '/admin/users' },
      { number: '53', title: 'Manage Companies', owner: 'P7 Ruaa', link: '/admin/companies' },
      { number: '54', title: 'Manage Products', owner: 'P7 Ruaa', link: '/admin/products' },
      { number: '55', title: 'Manage Services & Venues', owner: 'P7 Ruaa', link: '/admin/services-venues' },
      { number: '56', title: 'Manage Categories', owner: 'P7 Ruaa', link: '/admin/categories' },
      { number: '57', title: 'Manage Orders & Rentals', owner: 'P7 Ruaa', link: '/admin/orders-rentals' },
      { number: '58', title: 'Manage Bookings', owner: 'P7 Ruaa', link: '/admin/bookings' },
      { number: '59', title: 'Reports & Analytics', owner: 'P7 Ruaa', link: '/admin/reports' },
    ],
  },
];
