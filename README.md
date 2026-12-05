# ResiFlow Backend

A multi-tenant REST API for running residential housing societies: onboarding, flats and residents, monthly maintenance billing, Razorpay payments, facility bookings, complaints and announcements.

Each society signs up as its own tenant with its own Razorpay account. Every request carries a JWT that holds the caller's `societyId` and role, and route handlers scope their queries to that society.

> **Frontend:** the React client lives in [society-management-system](https://github.com/KarthikeyanKS00747/society-management-system), built as a team project. This repository is the backend.

---

## Highlights

- **Multi-tenant by design.** Societies, users, flats, bills, payments, bookings and complaints all carry a `societyId`, taken from the signed token and never from the request body.
- **Per-tenant payment credentials.** Each society registers its own Razorpay key pair. The key secret is encrypted at rest with **AES-256-GCM** (random 96-bit IV, auth tag checked on decrypt) and decrypted only for the moment it is used.
- **Server-side payment flow.** The server creates Razorpay orders from the bill amount stored in the database, never from a client-supplied amount, and checks the payment with an **HMAC-SHA256** signature before marking a bill paid.
- **Duplicate-payment protection.** A partial unique index allows at most one `SUCCESS` payment per bill. An open `CREATED` order is reused on retry instead of a new one being created, and re-verifying an already-verified payment is a no-op.
- **Duplicate billing protection.** A unique index on `(flatId, month, year)` stops a flat being billed twice for the same month. Bill generation is safe to re-run and reports what it skipped and why.
- **Approval-based onboarding.** Residents apply to a society, admins accept or reject, and accounts stay inactive until a flat is assigned. Pending applications **expire automatically after 14 days** through a MongoDB TTL index.
- **Real logout.** Logged-out JWTs are added to a blacklist whose TTL matches each token's own `exp`, so the collection cleans itself up.
- **Role-based access control.** Separate `ADMIN` and `RESIDENT` roles, enforced through middleware on every protected route.
- **Input validation.** Emails, password strength, phone numbers, ObjectIds, `HH:MM` time slots, enums and date ranges are checked before anything reaches the database.
- **Tenant isolation is tested.** Of the **109 integration tests** (Jest and Supertest), a dedicated suite stands up two societies and checks that neither can read, change, pay for or book the other's data. It also checks that secrets never appear in responses, that forged payment signatures are rejected, and that the society-name lookup is safe against regex injection.
- **Hardened auth.** Each JWT carries a unique `jti`, so logging out one session never ends another. Signature checks are constant-time (`crypto.timingSafeEqual`).

## Tech stack

| Layer    | Choice                                               |
| -------- | ---------------------------------------------------- |
| Runtime  | Node.js, Express 5                                   |
| Database | MongoDB with Mongoose 8                              |
| Auth     | JWT (`jsonwebtoken`), `bcryptjs`, token blacklist    |
| Payments | Razorpay Orders API + HMAC-SHA256 signature checks   |
| Crypto   | Node `crypto`, AES-256-GCM                           |
| Testing  | Jest, Supertest                                      |

## Architecture

```
            ┌──────────────┐  Bearer JWT {id, role, societyId}
  Client ──▶│   Express    │──────────────────────────────────┐
            │   app.js     │                                  ▼
            └──────┬───────┘                      authMiddleware
                   │                     (verify → blacklist check → user active?)
                   ▼                                          │
            routes/*.routes.js  ◀─────────── roleMiddleware("ADMIN") where needed
                   │
     ┌─────────────┼──────────────┐
     ▼             ▼              ▼
  models/*     utils/encrypt   utils/verifyRazorpay
 (Mongoose)    (AES-256-GCM)   (HMAC-SHA256)
     │                              │
     ▼                              ▼
  MongoDB                    Razorpay (per-society keys)
```

```
├── app.js              # Express app and route mounting (exported for tests)
├── server.js           # Connects to MongoDB, then starts listening
├── db.js               # Mongoose connection
├── middleware/
│   ├── authMiddleware.js   # JWT verify, blacklist, active-account check
│   ├── roleMiddleware.js   # ADMIN / RESIDENT guard
│   └── validate.js         # Shared validators and enums
├── models/             # 12 Mongoose schemas
├── routes/             # 11 route modules
├── utils/
│   ├── encrypt.js          # AES-256-GCM encrypt/decrypt
│   └── verifyRazorpay.js   # Payment signature check
└── tests/api.test.js   # 109 integration tests
```

## Payment flow

```
Resident            ResiFlow API                        Razorpay
   │  POST /payments/create-order/:billId │                   │
   │─────────────────────────────────────▶│ load bill (amount │
   │                                      │ from DB), reuse   │
   │                                      │ open order if any │
   │                                      │── orders.create ─▶│
   │◀──────── orderId, amount, key ───────│◀──── order ───────│
   │                                                          │
   │────────────── Razorpay Checkout (client side) ──────────▶│
   │◀──────── order_id, payment_id, signature ────────────────│
   │                                      │                   │
   │  POST /payments/verify               │                   │
   │─────────────────────────────────────▶│ HMAC-SHA256(order|payment,
   │                                      │   decrypted society secret)
   │                                      │ match → payment SUCCESS,
   │                                      │         bill PAID
   │◀──────────── success ────────────────│ mismatch → payment FAILED
```

## API reference

All routes are prefixed with `/resiflow`. 🔒 = needs a bearer token; 🛡️ = admin only.

### Auth: `/auth`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/register-society` | public | Create a society and its first admin, with Razorpay keys |
| POST | `/login` | public | Returns a JWT valid for 7 days (optional `societyName` if one email belongs to several societies) |
| POST | `/logout` | 🔒 | Blacklists the current token |
| POST | `/resident-apply` | public | Resident applies to join a society (expires in 14 days) |
| GET | `/applications` | 🛡️ | List pending applications |
| POST | `/applications/:id/accept` | 🛡️ | Create an inactive resident account |
| POST | `/applications/:id/reject` | 🛡️ | Reject; record kept for audit |

### Flats and residents: `/flats`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | 🔒 | Flats with current occupant |
| POST | `/` | 🛡️ | Create a flat (block + number unique per society) |
| PUT | `/:flatId` | 🛡️ | Update a flat |
| DELETE | `/:flatId` | 🛡️ | Delete a flat (blocked while occupied) |
| GET | `/residents` | 🛡️ | Residents, filter by `status` and `search` |
| GET | `/unassigned-residents` | 🛡️ | Residents without a flat |
| PATCH | `/:flatId/assign` | 🛡️ | Assign a resident and activate their account |
| PATCH | `/:flatId/unassign` | 🛡️ | Unassign and deactivate |

### Billing: `/billing`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/generate` | 🛡️ | Generate monthly bills (`areaSqFt × rate`); safe to re-run |
| GET | `/my` | 🔒 | The resident's bills |
| GET | `/all` | 🛡️ | All bills in the society |

### Payments: `/payments`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/` | 🔒 | Admins see all payments; residents see their own |
| GET | `/key` | 🔒 | The society's public Razorpay key ID |
| POST | `/create-order/:billId` | 🔒 | Create or reuse a Razorpay order |
| POST | `/verify` | 🔒 | Check the signature, then mark the bill paid |

### Facilities and bookings: `/facilities`, `/bookings`
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| GET | `/facilities` | 🔒 | List facilities |
| POST | `/facilities` | 🛡️ | Create a facility with a capacity |
| PUT | `/facilities/:id` | 🛡️ | Update a facility |
| DELETE | `/facilities/:id` | 🛡️ | Delete a facility |
| GET | `/bookings` | 🔒 | Admins see all bookings; residents see their own |
| POST | `/bookings` | 🔒 | Request a slot (no past dates; capacity checked) |
| PATCH | `/bookings/:id/approve` | 🛡️ | Approve (capacity re-checked) |
| PATCH | `/bookings/:id/reject` | 🛡️ | Reject |

### Complaints, announcements, dashboard, profile, reports
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| POST | `/complaints` | 🔒 | Raise a complaint (category and priority enums) |
| GET | `/complaints` | 🔒 | List complaints |
| PATCH | `/complaints/:id/status` | 🛡️ | `OPEN` → `IN_PROGRESS` → `RESOLVED` |
| POST | `/announcements` | 🛡️ | Post an announcement with an optional expiry |
| GET | `/announcements` | 🔒 | List announcements |
| GET | `/dashboard` | 🔒 | Residents, dues, open complaints, today's bookings |
| GET | `/profile` | 🔒 | The current user's profile |
| PUT | `/profile` | 🔒 | Update the current user's profile |
| GET | `/reports/finance` | 🛡️ | Payment totals |
| GET | `/reports/complaints` | 🛡️ | Complaint counts by status |

A ready-made request collection is in [`test-all-collections.http`](test-all-collections.http) (VS Code REST Client).

## Getting started

**Prerequisites:** Node.js 18 or later, a MongoDB instance (Atlas or local), and Razorpay **test mode** keys.

```bash
git clone https://github.com/KarthikeyanKS00747/ResiFlowBackend.git
cd ResiFlowBackend
npm install
```

Create a `.env` file in the project root:

```env
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<db>
JWT_SECRET=<long random string>
ENCRYPTION_KEY=<64 hex chars>          # node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
PORT=3000                              # optional
CORS_ORIGINS=https://app.example.com   # optional, comma-separated; allows all if unset

# Only needed for the integration tests
RAZORPAY_KEY_ID=rzp_test_xxxxxxxx
RAZORPAY_KEY_SECRET=xxxxxxxx
TEST_URL=http://localhost:3000
```

Run the server:

```bash
npm run dev     # nodemon
npm start       # node
```

The API listens on `http://localhost:3000/resiflow`.

## Testing

The suite is made of **end-to-end integration tests**: it sends real HTTP requests to a running server, which writes to a real MongoDB database. Each run creates a new society with a timestamped name, so runs don't collide.

```bash
npm run dev            # terminal 1
npm test               # terminal 2: runs against TEST_URL (default http://localhost:3000)
npm run test-verbose
```

The tests are skipped unless `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` are set. Use a separate test database, not production.

Areas covered: auth and onboarding, input validation, role enforcement, flats, facilities, booking capacity rules, complaints, announcements, bill generation and de-duplication, payment orders and signature checks, reports, and **cross-tenant isolation**.

The tests that create real Razorpay orders run only when Razorpay accepts the test keys. Otherwise they are skipped with a warning, and a test checks that a rejected gateway returns `502`.

## Roadmap

- Razorpay **webhooks** (`payment.captured`, `payment.failed`) so a payment is confirmed even if the client never calls `/verify`
- Rate limiting and security headers (`helmet`, `express-rate-limit`)
- Docker image and a GitHub Actions CI workflow running tests against an in-memory MongoDB
- Unit tests alongside the integration suite
- OpenAPI spec

## License

[MIT](LICENSE)
