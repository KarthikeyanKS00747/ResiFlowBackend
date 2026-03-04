# ResiFlow Backend - Class Diagram

## System Overview
ResiFlow is a Society Management System with 9 main entities managing residential societies, users, facilities, and various operations.

---

## Class Diagram

```mermaid
classDiagram
    class Society {
        +ObjectId _id
        +String name
        +Date createdAt
        +Double maintenanceRatePerSqFt
    }

    class User {
        +ObjectId _id
        +ObjectId societyId
        +String name
        +String email
        +String phone
        +String passwordHash
        +String role
        +Boolean isActive
        +ObjectId flatId
        +Date createdAt
        +Date updatedAt
    }

    class Flat {
        +ObjectId _id
        +ObjectId societyId
        +String block
        +String flatNumber
        +Double areaSqFt
        +String occupancyType
    }

    class Facility {
        +ObjectId _id
        +ObjectId societyId
        +String name
        +Double capacity
        +Boolean isActive
    }

    class Booking {
        +ObjectId _id
        +ObjectId societyId
        +ObjectId facilityId
        +ObjectId userId
        +Date date
        +String startTime
        +String endTime
        +String status
        +Date createdAt
        +Date updatedAt
    }

    class Complaint {
        +ObjectId _id
        +ObjectId societyId
        +ObjectId userId
        +ObjectId flatId
        +String category
        +String description
        +String priority
        +String status
        +Date resolvedAt
        +Date createdAt
        +Date updatedAt
    }

    class Announcement {
        +ObjectId _id
        +ObjectId societyId
        +String title
        +String message
        +Date expiryDate
        +Boolean isActive
        +Date createdAt
        +Date updatedAt
    }

    class MaintenanceBill {
        +ObjectId _id
        +ObjectId societyId
        +ObjectId flatId
        +Double month
        +Double year
        +Double amount
        +Date dueDate
        +String status
    }

    class Payment {
        +ObjectId _id
        +ObjectId societyId
        +ObjectId userId
        +ObjectId billId
        +ObjectId bookingId
        +Double amount
        +String gateway
        +String transactionId
        +String receipt
        +String status
        +Date createdAt
        +Date updatedAt
    }

    class Notification {
        +ObjectId _id
        +ObjectId societyId
        +ObjectId userId
        +String message
        +Boolean isRead
        +Date createdAt
        +Date updatedAt
    }

    %% Relationships
    Society "1" --> "*" User : has
    Society "1" --> "*" Flat : contains
    Society "1" --> "*" Facility : provides
    Society "1" --> "*" Booking : manages
    Society "1" --> "*" Complaint : receives
    Society "1" --> "*" Announcement : publishes
    Society "1" --> "*" MaintenanceBill : generates
    Society "1" --> "*" Payment : processes
    Society "1" --> "*" Notification : sends

    User "*" --> "0..1" Flat : resides in
    User "1" --> "*" Booking : makes
    User "1" --> "*" Complaint : files
    User "1" --> "*" Payment : makes
    User "1" --> "*" Notification : receives

    Flat "1" --> "*" Complaint : has
    Flat "1" --> "*" MaintenanceBill : receives

    Facility "1" --> "*" Booking : booked for

    MaintenanceBill "1" --> "0..1" Payment : paid by
    Booking "1" --> "0..1" Payment : may require
```

---

## Entity Descriptions

### 1. **Society**
- Root entity representing a residential society/complex
- Contains maintenance rate configuration
- Parent to all other entities in the system

### 2. **User**
- Represents both Admins and Residents
- **Roles**: ADMIN, RESIDENT
- Links to Society and optionally to a Flat
- Handles authentication via passwordHash

### 3. **Flat**
- Physical residential unit within a society
- Identified by block and flat number
- Used for billing calculations based on area

### 4. **Facility**
- Amenities within the society (Gym, Pool, Club House, etc.)
- Can be activated/deactivated
- Has capacity limits for booking management

### 5. **Booking**
- Reservation of facilities by users
- **Status**: PENDING, APPROVED, REJECTED, CANCELLED
- Time-slot based with date, startTime, endTime

### 6. **Complaint**
- Issue tracking system for residents
- **Categories**: Maintenance, Security, Cleanliness, etc.
- **Priority**: HIGH, MEDIUM, LOW
- **Status**: OPEN, IN_PROGRESS, RESOLVED, CLOSED

### 7. **Announcement**
- Society-wide notifications from admin
- Has expiry date for automatic archival
- Can be activated/deactivated

### 8. **MaintenanceBill**
- Monthly maintenance charges for each flat
- Auto-generated based on flat area × maintenance rate
- **Status**: UNPAID, PAID, OVERDUE

### 9. **Payment**
- Payment records for bills (and optionally bookings)
- Supports multiple gateways (Razorpay, Paytm, etc.)
- Links to both User and Bill
- Stores transaction details and receipt

### 10. **Notification**
- System notifications to users
- Tracks read/unread status
- Used for alerts, updates, and reminders

---

## Relationships Summary

| Parent Entity | Child Entity | Relationship Type | Description |
|---------------|--------------|-------------------|-------------|
| Society | User | One-to-Many | Society has multiple users (admins & residents) |
| Society | Flat | One-to-Many | Society contains multiple flats |
| Society | Facility | One-to-Many | Society provides multiple facilities |
| Society | Booking | One-to-Many | Society manages all bookings |
| Society | Complaint | One-to-Many | Society receives all complaints |
| Society | Announcement | One-to-Many | Society publishes announcements |
| Society | MaintenanceBill | One-to-Many | Society generates bills for all flats |
| Society | Payment | One-to-Many | Society processes all payments |
| Society | Notification | One-to-Many | Society sends notifications to users |
| User | Flat | Many-to-One | User resides in a flat (optional) |
| User | Booking | One-to-Many | User makes multiple bookings |
| User | Complaint | One-to-Many | User files multiple complaints |
| User | Payment | One-to-Many | User makes multiple payments |
| User | Notification | One-to-Many | User receives multiple notifications |
| Flat | Complaint | One-to-Many | Flat can have multiple complaints |
| Flat | MaintenanceBill | One-to-Many | Flat receives monthly bills |
| Facility | Booking | One-to-Many | Facility has multiple bookings |
| MaintenanceBill | Payment | One-to-One | Bill is paid via payment |
| Booking | Payment | One-to-One (optional) | Booking may require payment |

---

## Key Features

### Authentication & Authorization
- JWT-based authentication
- Role-based access control (ADMIN/RESIDENT)
- Society-wide data isolation

### Financial Management
- Auto-generation of maintenance bills
- Payment gateway integration
- Payment tracking and receipt generation

### Facility Management
- Booking system with approval workflow
- Capacity management
- Time-slot conflict prevention

### Communication
- Announcement system for society-wide broadcasts
- Notification system for individual alerts
- Complaint tracking with status updates

### Reporting
- Dashboard analytics
- Financial reports
- Complaint resolution tracking

---

## Technology Stack
- **Database**: MongoDB (NoSQL)
- **Backend**: Node.js + Express.js
- **ODM**: Mongoose
- **Authentication**: JWT + bcrypt
- **Hosting**: MongoDB Atlas (Cloud Database)

---

## API Structure
```
/resiflow/auth          - Authentication (register, login)
/resiflow/profile       - User profile management
/resiflow/dashboard     - Analytics and stats
/resiflow/flats         - Flat CRUD operations
/resiflow/billing       - Bill generation and management
/resiflow/payments      - Payment processing
/resiflow/complaints    - Complaint management
/resiflow/facilities    - Facility management
/resiflow/bookings      - Booking CRUD and approval
/resiflow/announcements - Announcement management
/resiflow/reports       - Reporting endpoints
```

---

*Generated on: February 19, 2026*
*Project: ResiFlow - Society Management System*
