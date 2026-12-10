// Shared MockAPI configuration. Auth and Booking & Events use the same project.
// Each owner pastes only their own base URL (e.g. https://<project-id>.mockapi.io/<prefix>)
// once the project exists, updates the table in AGENTS.md, and tells the team.
// Resources and fields: docs/mockapi-resources.md. Empty values are expected until then.
//
// Firebase (login and registration only) uses the public web config in
// firebase/web-config.json (project eventory-jo). Abdallah (P3) wires it in when he builds
// Login/Register; it is intentionally not initialised here.
export const environment = {
  production: false,
  api: {
    commerce: 'https://6b183053130972d84bdd1bcd.mockapi.io', // P1 Ahmad — Commerce API: carts, orders
    rentals: 'https://6b18246b130972d84bdd0bb0.mockapi.io', // P2 Ghaith — Rental API: rentals
    events: 'https://6b1831ff130972d84bdd1e43.mockapi.io/auth', // P3 Abdallah — booking-events
    auth: 'https://6b1831ff130972d84bdd1e43.mockapi.io/auth', // P3 Abdallah — Auth API (profiles only): users
    products: 'https://6b18257e130972d84bdd0d83.mockapi.io', // P4 Saif — Products API: products, reviews
    engagement: 'https://6b182626130972d84bdd0e1f.mockapi.io', // P4 Saif — Engagement API: wishlists, comments
    services: 'https://6b184561024dcaf4a4c13399.mockapi.io/api/v1', // P5 Lujain — Services API: services, packages
    venuesCatering: 'https://6b184c73024dcaf4a4c13cb2.mockapi.io/api/v1', // P5 Lujain — Venues & Catering API: venues, catering
    companies: 'https://6b184949024dcaf4a4c13861.mockapi.io', // P6 Amani — Companies API: companies
    admin: 'https://6b1837b4130972d84bdd260d.mockapi.io', // P7 Ruaa — Administration API: categories, contactMessages
    advanced: 'https://6b15e41e4dc1db2e1e16ff52.mockapi.io/api/v1', // Ghaith — Advanced API: advanced (recordType rfq | contract | equipment-unit)
  },
};
