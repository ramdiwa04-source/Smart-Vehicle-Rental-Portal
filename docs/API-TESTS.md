# API smoke tests

Use the VS Code REST Client extension or Postman.

## Register
POST http://localhost:8081/api/auth/register
Content-Type: application/json

{"fullName":"Demo Customer","email":"demo@example.com","password":"demo123","phone":"9876543210"}

## Login
POST http://localhost:8081/api/auth/login
Content-Type: application/json

{"email":"demo@example.com","password":"demo123"}

## Browse vehicles
GET http://localhost:8081/api/vehicles

## Create booking
POST http://localhost:8081/api/bookings
Content-Type: application/json

{"customerId":1,"vehicleId":1,"pickupDate":"2027-01-10","returnDate":"2027-01-12","pickupLocation":"Chennai"}
