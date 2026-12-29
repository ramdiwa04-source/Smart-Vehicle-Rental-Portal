<!-- coderabbit-ai-generated:v1 -->

# Architecture and demonstration guide

## Request path

React Router supplies the location and role-specific navigation. Axios sends JSON requests to /api, obtains a CSRF token from GET /api/auth/csrf before writes, and includes the session cookie. Spring Security authorizes admin routes. The MVC session guard checks the current account role, enabled flag and version. Password reset and suspension invalidate older sessions on their next API request. Registration always selects USER; credentials are BCrypt hashes.

Spring MVC validates request records. Rentals coordinates a JPA booking repository and JDBC operations in one Spring transaction. JDBC supplies parameterized queries for fleet management, user resources, payments and aggregate reports. Flyway owns the schema; Hibernate validates the booking mapping.

## Relationships

- roles → users → bookings ← vehicles ← vehicle_categories. Each vehicle has zero or more ordered image URLs. Listings fall back to an original illustration.
- A booking has one payment and its payment can have one full refund. Booking amount and station are recorded at reservation time. A referenced vehicle cannot be deleted; switch availability off to retire it.
- Each user can save or review each vehicle once. Reviews require a completed rental. Tickets can be submitted anonymously with a contact address. Notifications and search history belong to individual accounts.
- system_settings stores the global booking switch. Analytics read current database records; monthly revenue is grouped by payment date and excludes refunded transactions. Download the report as CSV.

## Demo walkthrough

1. Use separate sessions for a customer and a promoted administrator. As admin create a category and a vehicle, with up to ten HTTPS image URLs. The station is fixed per vehicle; filter by city before selecting it.
2. Search as customer, save a favorite, open details and choose pickup and return times. Rental length is capped at 365 days. Started hours round up. Full days use the daily price; remaining hours are capped at one daily rate.
3. Reserve with CASH. A Pending booking blocks that interval. The service locks the vehicle, checks for overlap at READ COMMITTED and writes the booking, payment and alert together. Adjacent intervals are allowed.
4. As admin confirm, record cash after collection, activate, then complete. Check the receipt PDF, history, review form and analytics. Alternatively cancel before activation. Paid cancellations or rejections create pending refunds. Record physical cash return or request/refresh the gateway refund in Payments.
5. Send a support ticket, reply as admin and check customer notifications. Try a broadcast and pause new bookings in System settings.

## REST examples

For a client other than the website, keep the cookie jar and send X-CSRF-TOKEN with the returned token on every mutation. Refresh it after session changes.

- POST /api/auth/register with name, email and password. POST /api/auth/login with email and password. GET /api/auth/me returns the session user or an empty object. POST /api/auth/logout ends the session.
- GET /api/vehicles?q=Honda&location=Chennai&category=1&sort=low&page=0. Pages display six rows with one extra lookahead record. GET /api/vehicles/1 returns vehicle details, images and reservations.
- POST /api/bookings with vehicleId, pickup, dropoff (local ISO date-time), location and method (CASH or ONLINE). GET /api/bookings/my or /api/payments/my. PUT /api/bookings/{id}/cancel. GET /api/bookings/{id}/invoice.
- POST /api/payments/create-order with bookingId. POST /api/payments/verify with bookingId and the three Razorpay checkout fields. The server compares against its own order, validates the signature, and checks captured amount and currency. Card details go to hosted checkout.
- Admin routes use /api/admin. PUT /bookings/{id} under this prefix accepts a message field containing the next status. Dashboard and analytics endpoints return totals, revenue, bookings and availability.

## Integration limits

This is a single-instance college project. Sessions are in memory. Booking status changes are manual; pending reservations require cancellation or admin resolution. SMTP alerts run after commit without a retry queue. Checkout verification depends on the browser callback. For interrupted payments reconcile against the provider dashboard before retrying. Add webhook reconciliation, automated hold expiry, rate limiting and durable mail retries before a public commercial rollout.
