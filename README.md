# Lumos Store — Web Commerce Platform

A full-stack e-commerce application for the Lumos Store brand. The project combines a customer storefront, a protected admin dashboard, and a REST API that also serves the companion Flutter mobile app.

<p>
  <img alt="Next.js 16" src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=next.js&logoColor=white" />
  <img alt="React 19" src="https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img alt="TypeScript 5" src="https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white" />
  <img alt="MongoDB Atlas" src="https://img.shields.io/badge/MongoDB-Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white" />
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white" />
  <img alt="Deployed on Vercel" src="https://img.shields.io/badge/Deploy-Vercel-000000?style=flat-square&logo=vercel&logoColor=white" />
</p>

---

## Table of Contents

- [Project Overview](#project-overview)
- [Features](#features)
  - [Customer Storefront](#customer-storefront)
  - [Authentication](#authentication)
  - [Admin Dashboard](#admin-dashboard)
  - [Other Features](#other-features)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Installation and Setup](#installation-and-setup)
- [Environment Variables](#environment-variables)
- [API Documentation](#api-documentation)
- [Database](#database)
- [Deployment](#deployment)
- [Security](#security)
- [Scripts and Operations](#scripts-and-operations)
- [Further Documentation](#further-documentation)

---

## Project Overview

Lumos Store is built with the Next.js App Router. Storefront pages fetch data through Mongoose in server components, while interactive views run as client components and mutations/integrations are exposed as Route Handlers under `/api`. The same API is consumed by the Flutter client, so web and mobile share one catalog, one cart model, and one order pipeline.

Core capabilities:

- Product discovery with categories, brands, variants, discounts, flash offers, best sellers, and new arrivals.
- Guest and authenticated checkout with server-side price, stock, coupon, and delivery-fee validation.
- Customer accounts with email/password and Google sign-in, plus a code-based password recovery flow.
- A separate admin application area for catalog, orders, marketing, engagement, and mobile-release management.
- Transactional email for order invoices and password-reset codes.
- Android APK distribution and in-app update checks served by the app-update API (chunked uploads or GitHub Releases).

```mermaid
flowchart LR
  Web[Next.js storefront] --> API[Next.js Route Handlers]
  Mobile[Flutter app] --> API
  Admin[Admin dashboard] --> API
  API --> DB[(MongoDB Atlas)]
  API --> Cloudinary[Cloudinary media]
  API --> GitHub[GitHub Releases]
  API --> Mail[Gmail SMTP / Resend]
```

> The companion Flutter application is maintained separately and is not covered by the setup instructions in this document.

---

## Features

### Customer Storefront

| Area | What is implemented |
|---|---|
| Homepage | Dynamic hero banner slider, active categories, featured brands, flash offers, best sellers, new arrivals, customer testimonials from reviews rated 4+, and the footer newsletter form. |
| Product browsing & details | Catalog at `/products` with category, brand, search, availability, price, gift, and flash-deal filters; price, name, newest, and best-selling sorting. Detail pages (`/products/[slug]`) include image gallery, size/color variants, variant-specific pricing/stock, quantity selector, wishlist toggle, related products, and description/specifications/shipping/reviews tabs. |
| Categories & Brands | Category and brand carousels on the homepage linking into filtered `/products` views. |
| Product search & filtering | Live search overlay (`/api/products/search`) plus responsive filter bar and sidebar. |
| Flash Offers, Best Sellers & New Arrivals | Dedicated homepage sections and `/products` query filters/sorts (`?filter=flash-deals`, `?sort=best-selling`, `?sort=newest`). |
| Shopping Cart | Slide-out cart drawer and `/cart` page with quantity controls, free-delivery progress indicator, local persistence for guests, and server-synced cart for signed-in customers. |
| Guest & Authenticated Checkout | Three-step checkout (`/checkout`) with saved-address autofill, `localStorage` draft persistence, Cash on Delivery, Bank Transfer with slip upload (see [Known limitations](#known-limitations)), and order confirmation (`/checkout/success`). |
| Promo Code System | Coupon validation via `/api/coupons/validate` supporting percentage and fixed discounts with minimum order thresholds. |
| Delivery Information & Order Placement | Server-validated delivery fee and free-delivery threshold from site settings, atomic stock decrement, and HTML invoice email on placement. |
| Order History & Details | Authenticated order history (`/account/orders`, `/my-orders` redirect) and public/guest order tracking (`/track-order`) by order number + phone number. |
| Order Cancellation via WhatsApp | Self-service cancellation for eligible Cash on Delivery or unpaid Bank Transfer orders, approval requests for paid bank transfers, and a WhatsApp cancellation assistant that generates a pre-filled seller message. |
| Customer Profile & Account | Account area (`/account`) with profile editing, saved delivery addresses, order history, order tracking, wishlist, support, and password settings. |
| Gift Builder & Wishlist | Custom gift box builder (`/gift-builder`) for `isGiftItem` products and curated `Box` items; persistent wishlist (`/wishlist`, `/account/wishlist`) for signed-in customers. |
| Support, Policies, Newsletter & App Download | Contact form (`/contact`), support page (`/support`), privacy/refund/terms pages, newsletter subscribe/unsubscribe (`/unsubscribe`), and public Android APK download page (`/download`). |

### Authentication

- Email/password registration (`/signup`) and login (`/login`) with bcrypt password hashing.
- Google OAuth 2.0 sign-in (`/api/auth/google` → `/api/auth/google/callback`).
- Stateless JWT sessions valid for 30 days, delivered as an `httpOnly` cookie on web (`customer_token`) and as a Bearer token for mobile clients.
- Session revocation after a password change through the `passwordChangedAt` timestamp.
- Password recovery with a 6-digit email OTP:

  1. `POST /api/auth/forgot-password` creates a bcrypt-hashed OTP and emails it.
  2. `POST /api/auth/verify-reset-otp` verifies the code and returns a high-entropy reset token.
  3. `POST /api/auth/reset-password` consumes the token and updates the password.

- OTP expires after 5 minutes, resend cooldown is 60 seconds, and reset tokens expire after 10 minutes. Records are stored with a TTL index.
- Guest checkout remains available without an account; guest orders can be tracked, verified, and cancelled with the phone number used at checkout.

### Admin Dashboard

The admin area (`/admin`) is guarded by `src/middleware.ts` and organized into the following modules:

| Module | Route(s) | Capabilities |
|---|---|---|
| Dashboard Overview | `/admin` | Store summary metrics, order status counts, non-cancelled revenue, 7-day trend, recent orders, low-stock and out-of-stock alerts, and top products. |
| Product & Inventory Management | `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit` | Create, edit, delete, search, and filter products; manage images, pricing, discounts, stock, low-stock thresholds, barcodes, variants, and gift-item flags. |
| Category Management | `/admin/categories` | CRUD with imagery, slugs, and active state. |
| Brand Management | `/admin/brands` | CRUD with brand imagery and slugs. |
| Gift Box Management | `/admin/boxes` | CRUD for curated gift boxes shown in the gift builder. |
| Banner Management | `/admin/banners` | CRUD for homepage hero banners with links and active state. |
| Order & Invoice Management | `/admin/orders`, `/admin/orders/[id]` | Filter and inspect orders; update order status and payment status; approve or reject cancellation requests; mark refunds; view bank slips; print order invoices. |
| Coupon Management | `/admin/coupons` | CRUD for percentage or fixed discounts with minimum order amounts and activation state. |
| Review & Contact Moderation | `/admin/reviews`, `/admin/contact` | Review moderation and contact-form inbox management. |
| Newsletter Management | `/admin/newsletter` | Subscriber list, manual add, broadcast, and delete. |
| App Updates & GitHub Releases | `/admin/app-updates` | Upload Android APKs in chunks or import GitHub Releases, configure version/build thresholds, force-update policy, release notes, SHA-256 checksum, and activation. |
| Site Settings | `/admin/settings` | Store identity, contact details, WhatsApp number, bank transfer details, delivery charge, free-delivery threshold, logo, and favicon. |
| Media Upload | `/api/admin/upload`, `/admin/upload` | Cloudinary image upload with automatic WebP conversion. |

> **Note:** There are no separate `/admin/customers` or `/admin/inventory` routes; inventory fields are managed per product with low-stock/out-of-stock alerts on `/admin`.

Admin access uses a separate `admin_token` cookie. An optional `ADMIN_SECRET_KEY` gate adds a secret access pass before `/admin/login` can be reached.

### Other Features

- **WhatsApp Integration:** Floating WhatsApp button, support page link, and pre-filled WhatsApp order cancellation assistant backed by `Setting.whatsappNumber`.
- **Cloudinary Image Management:** Product, banner, brand, box, logo, and bank-slip images are uploaded to Cloudinary and converted to WebP (`next.config.ts` allow-lists `res.cloudinary.com`).
- **MongoDB Database Integration:** Mongoose connection cached per process with 5-second health pings and public/OS DNS fallback for `mongodb+srv://` connections.
- **Responsive Design:** Mobile-first Tailwind CSS v4 layouts, slide-out drawers, and Framer Motion transitions.
- **SEO Features:** Dynamic `sitemap.ts` for products, categories, and brands; `robots.ts` disallowing private/admin routes; dynamic Open Graph and Twitter metadata.
- **Security Features:** `httpOnly` JWT cookies, bcrypt hashing, edge middleware route guards, secret-gated admin login, and rate limiting.
- **Order & Password-Reset Email:** HTML invoices via Gmail SMTP (`EMAIL_USER` / `EMAIL_PASS`) and password-reset OTPs via Resend (`RESEND_API_KEY`) when configured or Gmail SMTP fallback.
- **Mobile Releases:** Active Android releases served through `/api/mobile/app-update`, with APK downloads proxied through `/api/mobile/app-update/download`.

---

## Technology Stack

### Runtime and framework

| Package | Version | Purpose |
|---|---|---|
| Next.js | `^16.2.10` | App Router, server components, Route Handlers |
| React / React DOM | `19.2.4` | UI runtime |
| TypeScript | `^5` | Type checking |
| Node.js | 20.9+ | Required by Next.js 16 |
| Tailwind CSS | `^4` | Utility-first styling via `@tailwindcss/postcss` |

### Data and services

| Package | Version | Purpose |
|---|---|---|
| Mongoose | `^9.8.0` | MongoDB models and queries |
| bcrypt | `^6.0.0` | Password and OTP hashing |
| jsonwebtoken | `^9.0.3` | Customer and admin JWT sessions |
| nodemailer | `^9.0.3` | Order invoice email over Gmail SMTP |
| cloudinary | `^2.10.0` | Image and media storage |
| Resend HTTP API | — | Password-reset email delivery (used when configured) |

### UI and utilities

| Package | Version | Purpose |
|---|---|---|
| lucide-react | `^1.25.0` | Icons throughout the storefront and admin |
| framer-motion | `^12.42.2` | Header, hero slider, and cart-drawer animation |
| radix-ui | `^1.6.4` | Slot primitive used by the shared Button |
| class-variance-authority | `^0.7.1` | Button variants |
| clsx / tailwind-merge | `^2.1.1` / `^3.6.0` | Conditional class composition |
| tw-animate-css | `^1.4.0` | Tailwind animation utilities |
| shadcn (CLI metadata) | `^4.13.1` | Component registry configuration |

### Tooling

| Package | Version | Purpose |
|---|---|---|
| ESLint | `^9` | Linting with `eslint-config-next` |
| @types/node | `^20` | Node typings |
| @types/react / @types/react-dom | `^19` | React typings |
| @types/bcrypt / @types/jsonwebtoken / @types/nodemailer | latest matching majors | Type definitions |

> `zod`, `react-hook-form`, `@hookform/resolvers`, and `@hugeicons/*` are declared in `package.json` but are not imported by the current application source.

---

## Project Structure

```text
E-commerce-Web/
├── docs/
│   └── email-delivery.md          # Email provider, DNS, and deliverability notes
├── scripts/
│   └── check-email-auth.mjs       # SPF/DKIM/DMARC diagnostic helper
├── public/
│   └── auth/
│       └── lumos-lifestyle.jpg    # Authentication page artwork
├── src/
│   ├── app/
│   │   ├── (store)/               # Customer-facing route group
│   │   │   ├── page.tsx           # Homepage
│   │   │   ├── products/          # Catalog and product detail ([slug])
│   │   │   ├── cart/              # Cart page
│   │   │   ├── checkout/          # Checkout and success page
│   │   │   ├── gift-builder/      # Gift box builder
│   │   │   ├── wishlist/          # Wishlist page
│   │   │   ├── my-orders/         # Signed-in order history
│   │   │   ├── track-order/       # Public order tracking
│   │   │   ├── account/           # Profile, addresses, orders, settings, support, track
│   │   │   ├── contact/           # Contact form
│   │   │   ├── support/           # Support and cancellation assistant
│   │   │   ├── download/          # Android app download page
│   │   │   └── *-policy/          # Privacy, refund, and terms pages
│   │   ├── (auth)/                # Login, signup, forgot-password flows
│   │   ├── admin/                 # Admin dashboard modules
│   │   ├── api/                   # Route Handlers (storefront, auth, mobile, admin)
│   │   ├── layout.tsx             # Root metadata and providers
│   │   ├── robots.ts              # robots.txt
│   │   └── sitemap.ts             # Dynamic sitemap
│   ├── components/                # Storefront, account, auth, and UI components
│   ├── context/                   # Auth, Cart, and Wishlist providers
│   ├── lib/                       # DB, JWT, email, rate limits, order helpers, Cloudinary
│   ├── models/                    # Mongoose schemas
│   ├── types/                     # Shared TypeScript types
│   └── middleware.ts              # Admin and account route protection
├── next.config.ts                 # Cloudinary remote image pattern
├── components.json                # shadcn configuration
├── SECURITY.md                    # Security policy
├── vercel.json                    # Deployment ignore rule
├── .vercelignore
├── package.json
└── tsconfig.json
```

---

## Installation and Setup

### Prerequisites

- Node.js 20.9 or newer and npm (the repository uses `package-lock.json`).
- A MongoDB Atlas cluster and connection string.
- Cloudinary credentials for image uploads.
- Gmail account with an app password for order invoices; optional Resend API key for password-reset mail.
- Optional: Google OAuth client, GitHub token and repository for mobile release management.

### 1. Clone the repository

```bash
git clone <repository-url>
cd E-commerce-Web
```

### 2. Install dependencies

```bash
npm install
```

### 3. Create the environment file

Create `.env.local` in the project root. No example env file is committed, and `.env*` is ignored by Git. Populate the variables described in [Environment Variables](#environment-variables). At minimum:

```dotenv
MONGODB_URI=...
JWT_SECRET=...
ADMIN_SECRET_KEY=...
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

### 4. Run the development server

```bash
npm run dev
```

The storefront runs at `http://localhost:3000`, the admin area at `http://localhost:3000/admin`, and the API at `http://localhost:3000/api`.

### 5. Bootstrap the first admin account

The first admin is created by `GET /api/admin/setup`, but that route is intentionally locked behind `ADMIN_SECRET_KEY`:

1. Set `ADMIN_SECRET_KEY` in `.env.local` and restart the server.
2. Open `/admin/login?key=<your-admin-secret-key>` in a browser. The middleware validates the key, sets a short-lived `admin_access_pass` cookie, and redirects to a clean login URL.
3. While that cookie is valid, open `/api/admin/setup` in the same browser. It creates the initial admin only if no admin exists.
4. Review the seed credentials in `src/app/api/admin/setup/route.ts` and change the password immediately after signing in.

If `ADMIN_SECRET_KEY` is not set, the setup route is unavailable; create the initial admin record directly in MongoDB instead.

### 6. Configure the store

Sign in to `/admin` and configure:

- **Site settings:** store name, contact email, phone, WhatsApp number, bank transfer details, delivery charge, and free-delivery threshold.
- **Catalog:** categories, brands, products, gift boxes, and banners.
- **App updates:** only if you publish the Android client from this deployment.

### 7. Production build and start server

```bash
npm run build
npm start
```

### 8. Lint

```bash
npm run lint
```

---

## Environment Variables

All values are read on the server unless prefixed with `NEXT_PUBLIC_`. Never commit real credentials.

| Variable | Required | Purpose |
|---|---|---|
| `MONGODB_URI` | Yes | MongoDB Atlas connection string used by `src/lib/db.ts`. |
| `JWT_SECRET` | Yes | Signs and verifies customer and admin JWTs. |
| `ADMIN_SECRET_KEY` | Strongly recommended | Enables the secret gate for `/admin/login` and is required by `/api/admin/setup`. |
| `NEXT_PUBLIC_BASE_URL` | Yes | Canonical site origin used for Google OAuth redirects and sitemap URLs. |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Public origin used by the `robots.txt` route. |
| `GOOGLE_CLIENT_ID` | Optional | Enables Google sign-in on the storefront. |
| `GOOGLE_CLIENT_SECRET` | Optional | Exchanges the Google authorization code during OAuth callback. |
| `EMAIL_USER` | Yes for order email | Gmail address used as the SMTP sender and store copy recipient. |
| `EMAIL_PASS` | Yes for order email | Gmail app password for SMTP. |
| `EMAIL_REPLY_TO` | Optional | Adds a Reply-To header to password-reset emails. |
| `RESEND_API_KEY` | Optional | Switches password-reset email delivery to Resend. |
| `RESEND_FROM_EMAIL` | Required with Resend | Verified sender address for Resend. |
| `STORE_TIME_ZONE` | Optional | IANA time zone used to render OTP expiry times. Defaults to `Asia/Colombo`. |
| `CLOUDINARY_CLOUD_NAME` | Yes for uploads | Cloudinary cloud identifier. |
| `CLOUDINARY_API_KEY` | Yes for uploads | Cloudinary API key. |
| `CLOUDINARY_API_SECRET` | Yes for uploads | Cloudinary API secret. |
| `GITHUB_OWNER` | Optional | GitHub account or organization that owns the release repository. |
| `GITHUB_REPO` | Optional | Release repository name. |
| `GITHUB_REPOSITORY` | Optional alternative | `owner/repo` shorthand; used when `GITHUB_OWNER` / `GITHUB_REPO` are absent. |
| `GITHUB_TOKEN` | Optional | Token with release access for importing and proxying APK assets. |
| `NODE_ENV` | Framework-managed | Controls secure cookies and production behavior. |

Notes:

- `NEXT_PUBLIC_*` values are embedded in the browser bundle. Do not put secrets in them.
- Order invoice emails use the Gmail SMTP transport directly, so `EMAIL_USER` and `EMAIL_PASS` are required even when Resend is configured for password-reset mail.
- The Google OAuth redirect URI must exactly match `<NEXT_PUBLIC_BASE_URL>/api/auth/google/callback` in the Google Cloud console.

---

## API Documentation

### Conventions

- Base path: `/api`.
- Request and response bodies are JSON unless noted; errors use `{ "error": "message" }`.
- Customer authentication: `customer_token` `httpOnly` cookie (web) **or** `Authorization: Bearer <token>` (mobile and programmatic clients).
- Admin authentication: `admin_token` `httpOnly` cookie. All `/api/admin/*` routes require it except login, logout, coupon validation, and the secret-gated setup route.
- Common status codes: `400` validation, `401` unauthenticated, `403` forbidden, `404` not found, `409` state conflict, `429` rate limited, `500` server error.
- Checkout recomputes prices, stock, shipping, and discounts from the database. Client-supplied totals are not trusted.

### Public storefront

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/settings` | Public | Store identity, contact, bank, delivery, and branding settings. |
| `GET` | `/api/boxes` | Public | Gift boxes for the gift builder. |
| `GET` | `/api/products` | Public | Gift-eligible products (`isGiftItem: true`) only. |
| `GET` | `/api/products/search?q=` | Public | Lightweight product and category search (max 6 products, 5 categories). |
| `GET` | `/api/reviews?productId=` | Public | Reviews for one product, newest first. |
| `POST` | `/api/reviews` | Public | Submit a review (`productId`, `name`, `rating`, `comment`). |
| `POST` | `/api/coupons/validate` | Public | Validate a coupon and calculate its discount for a given amount. |
| `POST` | `/api/contact` | Public | Store a contact-form inquiry. |
| `POST` | `/api/newsletter` | Public | Subscribe an email address. |
| `POST` | `/api/newsletter/unsubscribe` | Public | Remove a subscriber by email. |
| `POST` | `/api/checkout` | Optional customer | Create an order; guests are supported. |
| `POST` | `/api/orders/track` | Optional customer | Track an order by number; guests must also provide the checkout phone. |
| `POST` | `/api/orders/verify` | Optional customer | Verify order ownership and return cancellation eligibility. |
| `POST` | `/api/orders/cancel` | Customer or guest + phone | Cancel an eligible order or submit a paid-transfer cancellation request. |
| `POST` | `/api/orders/whatsapp-cancel-request` | Customer or guest + phone | Build a pre-filled WhatsApp cancellation message; this does not cancel the order. |

### Customer accounts and data

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Create an account, set the session cookie, and return a token. |
| `POST` | `/api/auth/login` | Public | Email/password login; sets `customer_token`. |
| `POST` | `/api/auth/logout` | Customer | Clear the session cookie. |
| `GET` | `/api/auth/me` | Optional customer | Return the current user or `{ user: null }`. |
| `PUT` | `/api/auth/profile` | Customer | Update name, phone, address, city, and postal code. |
| `PUT` | `/api/auth/password` | Customer | Change the password with the current password. |
| `POST` | `/api/auth/forgot-password` | Public | Request a reset code; always responds generically. |
| `POST` | `/api/auth/verify-reset-otp` | Public | Verify the emailed code and issue a reset token. |
| `POST` | `/api/auth/reset-password` | Public | Consume the reset token and set a new password. |
| `GET` | `/api/auth/google` | Public | Start Google OAuth. |
| `GET` | `/api/auth/google/callback` | Public | Complete OAuth, create or link the user, set the session. |
| `GET` | `/api/user/cart` | Customer | Load the persisted cart. |
| `PUT` | `/api/user/cart` | Customer | Replace the cart with server-validated items. |
| `POST` | `/api/user/cart` | Customer | Merge items into the cart. |
| `DELETE` | `/api/user/cart` | Customer | Clear the cart. |
| `GET` | `/api/user/orders` | Customer | List orders linked to the user or account email. |
| `GET` | `/api/user/wishlist` | Customer | Load the wishlist. |
| `POST` | `/api/user/wishlist` | Customer | Toggle a product in the wishlist. |

### Mobile app API

| Method | Endpoint | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/mobile/home` | Public | Home payload: categories, banners, brands, flash offers, best sellers, new arrivals. |
| `GET` | `/api/mobile/catalog` | Public | Full product catalog with populated category and brand names. |
| `POST` | `/api/mobile/auth/login` | Public | Email/password login returning a Bearer token and profile. |
| `POST` | `/api/mobile/auth/social` | Public | Google ID-token or Facebook access-token exchange. |
| `GET` | `/api/mobile/app-update?platform=android` | Public | Latest active Android release and update policy. |
| `GET` | `/api/mobile/app-update/download?build=` | Public | Proxy or redirect to the APK for a published build. |

The mobile client also calls `/api/settings`, `/api/coupons/validate`, `/api/checkout`, `/api/products/search`, the order endpoints, the account endpoints, and `/api/user/*` with a Bearer token.

### Admin API

All routes below require the admin cookie, except `/api/admin/login`, `/api/admin/logout`, `/api/admin/coupons/validate`, and the secret-gated `/api/admin/setup`.

| Method | Endpoint | Purpose |
|---|---|---|
| `POST` | `/api/admin/login` | Admin login; rate limited to 5 attempts per IP per 15 minutes. |
| `POST` | `/api/admin/logout` | Clear the admin session. |
| `GET` | `/api/admin/setup` | Create the first admin; additionally requires the `ADMIN_SECRET_KEY` access pass. |
| `GET/POST/PUT/DELETE` | `/api/admin/products` | List/create/update/delete products. |
| `GET` | `/api/admin/products/[id]` | Load one product for editing. |
| `GET/POST/PUT/DELETE` | `/api/admin/categories` | Category management. |
| `GET/POST/PUT/DELETE` | `/api/admin/brands` | Brand management. |
| `GET/POST/PUT/DELETE` | `/api/admin/boxes` | Gift box management. |
| `GET/POST/PUT/DELETE` | `/api/admin/banners` | Hero banner management. |
| `GET/PUT` | `/api/admin/orders` | List orders and update status, payment status, or cancellation actions. |
| `GET/POST/PUT/DELETE` | `/api/admin/coupons` | Coupon management. |
| `POST` | `/api/admin/coupons/validate` | Admin-side coupon validation (public in middleware). |
| `GET/DELETE` | `/api/admin/reviews` | List or delete reviews. |
| `GET/DELETE` | `/api/admin/contact` | Contact inbox. |
| `GET/POST/DELETE` | `/api/admin/newsletter` | Subscriber list, manual add, and delete. |
| `GET/POST` | `/api/admin/settings` | Read or update site settings. |
| `POST` | `/api/admin/upload` | Upload and convert an image to Cloudinary. |
| `GET/POST` | `/api/admin/app-releases` | List or create Android releases. |
| `PUT/PATCH/DELETE` | `/api/admin/app-releases/[id]` | Update policy/activation or delete a release. |
| `GET/POST` | `/api/admin/app-releases/github` | List GitHub releases or import an asset as a release. |
| `POST` | `/api/admin/app-releases/upload-session` | Start a chunked APK upload session. |
| `GET/DELETE` | `/api/admin/app-releases/upload-session/[id]` | Inspect or discard an upload session. |
| `PUT` | `/api/admin/app-releases/upload-session/[id]/[index]` | Upload one APK chunk. |

### Examples

Validate a coupon:

```bash
curl -X POST http://localhost:3000/api/coupons/validate \
  -H "Content-Type: application/json" \
  -d '{"code":"WELCOME10","totalAmount":15000,"email":"customer@example.com"}'
```

Place a guest order with Cash on Delivery:

```bash
curl -X POST http://localhost:3000/api/checkout \
  -H "Content-Type: application/json" \
  -d '{
    "customer": {
      "name": "Nimal Perera",
      "email": "nimal@example.com",
      "phone": "0771234567",
      "address": "12 Galle Road",
      "city": "Colombo",
      "postalCode": "00300",
      "deliveryNotes": "Leave with the concierge"
    },
    "items": [
      { "_id": "PRODUCT_OBJECT_ID", "name": "Amber Oud", "price": 18500, "quantity": 1 }
    ],
    "paymentMethod": "COD",
    "couponCode": "WELCOME10"
  }'
```

Authenticated request:

```bash
curl http://localhost:3000/api/user/orders \
  -H "Authorization: Bearer <customer-token>"
```

Bank Transfer orders must include a `bankSlip` URL produced by the upload flow; the request is rejected without it. The current upload path requires an admin session — see [Known limitations](#known-limitations).

---

## Database

Lumos Store targets **MongoDB Atlas** through Mongoose. The connection is initialized once per server process and reused across Route Handlers.

### Connection behavior (`src/lib/db.ts`)

- Reads `MONGODB_URI` and fails fast if it is missing.
- For `mongodb+srv://` URIs, sets public DNS resolvers (`8.8.8.8`, `1.1.1.1`) for SRV lookups, resets Mongoose, and falls back to the initial OS DNS servers if a network/DNS error occurs (including `ENOTFOUND`, `ETIMEOUT`, `ESERVFAIL`, `ECONNREFUSED`, `EREFUSED`, `EAI_AGAIN`).
- Caches the connection, reconnect promise, and last ping timestamp on the Node global to survive development reloads.
- Uses a 10-second server-selection and connect timeout, 45-second socket timeout, and 10-second heartbeat.
- Pings the database at most once every 5 seconds (2.5-second timeout) and resets stale sockets after network changes.
- Invalidates the cached connection on `disconnected`, `close`, and `error` events.

### Models

| Model | Collection purpose |
|---|---|
| `Admin` | Admin credentials and identity. |
| `User` | Customers, social providers, saved address, and embedded wishlist IDs. |
| `Product` | Catalog items, images, variants, stock, discounts, sales count, gift flag. |
| `Category` | Product categories with slugs, imagery, and active state. |
| `Brand` | Product brands with slugs and imagery. |
| `Box` | Curated gift boxes. |
| `Banner` | Homepage hero banners. |
| `Cart` | Persisted cart per customer. |
| `Wishlist` | Persisted wishlist per customer. |
| `Order` | Order snapshot, totals, payment state, status, cancellation state, stock-restoration flag. |
| `Coupon` | Discount code, type, value, minimum order, activation. |
| `Review` | Product rating and comment. |
| `Contact` | Contact-form messages. |
| `Newsletter` | Newsletter subscribers. |
| `Setting` | Single store settings document. |
| `PasswordReset` | Hashed OTP, reset token digest, attempt counters, TTL expiry. |
| `AppVersion` | Active Android release, version/build thresholds, checksum, GitHub asset metadata. |
| `AppReleaseUpload` | Chunked upload session metadata with TTL expiry. |
| `AppReleaseUploadChunk` | Temporary APK chunk data with a unique `(sessionId, index)` index and TTL expiry. |
| `Counter` | Reserved sequence helper; not imported by current features. |

### Relationships and integrity

- `Product.category` and `Product.brand` reference their collections.
- Orders store item snapshots (name, price, discount, quantity, image) so historical invoices do not change when a product is edited.
- `Review.product` references a product; testimonials on the homepage are reviews with `rating >= 4`.
- `Cart` and `Wishlist` are keyed by user, and both are cleared or toggled through the authenticated API.
- Unique indexes protect user emails, product slugs, the active release per platform, and `(platform, latestBuildNumber)`.
- Checkout decrements stock and increments `salesCount`; cancellation restores stock exactly once using `stockRestored`.

---

## Deployment

The application is designed for **Vercel** with **MongoDB Atlas** and **Cloudinary**.

### Steps

1. Push the web project to its Git repository.
2. Import the project into Vercel. The default build command is `next build`; no custom output directory is required.
3. Add every required environment variable to the Vercel project for Production, Preview, and Development as appropriate.
4. Allow Vercel egress in the MongoDB Atlas IP access list, and verify the Atlas cluster is reachable from the deployment region.
5. Deploy, then open the production URL and confirm the storefront, `/api/settings`, and the admin login page load.
6. Bootstrap the first admin using the secret-key flow described in [Installation and Setup](#installation-and-setup), then change the seed password.
7. Configure site settings, catalog data, and (if applicable) the Android release.
8. If Google sign-in is enabled, add `https://<your-domain>/api/auth/google/callback` to the authorized redirect URIs and set `NEXT_PUBLIC_BASE_URL` to the same origin.
9. Verify email authentication with `npm run email:check-dns` and review [docs/email-delivery.md](docs/email-delivery.md).

### Deployment configuration

- `vercel.json` sets an `ignoreCommand` that skips a deployment when only the `mobile/` directory changed.
- `next.config.ts` allow-lists `res.cloudinary.com` for optimized images.
- APK upload and download handlers declare `runtime = "nodejs"` and `maxDuration = 300` because large release files may take longer than a standard function invocation.
- `sitemap.ts` is revalidated hourly and falls back to static routes if the database is unavailable.
- No Dockerfile, CI workflow, or infrastructure-as-code file is committed; deployments rely on Vercel's Git integration.

### Operational checklist

- Keep the MongoDB Atlas connection string, JWT secret, Cloudinary secret, Gmail app password, Resend key, and GitHub token server-side only.
- Use a dedicated Gmail app password rather than the account password.
- Verify the Resend sending domain before switching password-reset mail away from Gmail SMTP.
- Confirm the deployed commit actually includes the latest admin app build before publishing an update.
- Rotate the admin seed password and any credentials used during bootstrap.

---

## Security

### Authentication and sessions

- Passwords are hashed with bcrypt (cost factor 10).
- Customer JWTs are valid for 30 days and stored in `httpOnly`, `SameSite=Lax` cookies that are `Secure` in production.
- Mobile clients receive the same JWT as a Bearer token.
- Password changes set `passwordChangedAt`; tokens issued earlier are rejected by `/api/auth/me` and the shared verification helper.
- Social login verifies Google ID tokens or Facebook access tokens before creating a local session.

### Admin protection

- Admin pages and APIs are protected by `src/middleware.ts`.
- Admin JWTs are verified with Web Crypto (HS256) before a request reaches an admin route.
- With `ADMIN_SECRET_KEY` set, `/admin/login` requires a `?key=` visit that sets a 4-hour `admin_access_pass` cookie; unauthorized visits are disguised as 404 responses.
- `/api/admin/setup` is blocked unless the access pass matches the configured secret.
- Login attempts are limited to 5 per IP per 15 minutes, and successful logins reset the counter.

### Checkout and order integrity

- Product existence, variant selection, stock, and current prices are re-read from MongoDB.
- Delivery fees and free-delivery thresholds come from site settings.
- Coupons are validated for active state and minimum order amount, and percentage/fixed discounts are recalculated on the server.
- Bank Transfer orders require a bank-slip URL. The storefront and mobile clients upload the slip through `/api/admin/upload`, which is admin-protected (see [Known limitations](#known-limitations)).
- Stock is decremented atomically; cancellation restores stock once, guarded by `stockRestored`.
- Paid bank-transfer cancellations become admin-reviewed requests instead of immediate cancellations.

### Password recovery

- 6-digit codes are generated with a cryptographically secure RNG and stored only as bcrypt hashes.
- Codes expire after 5 minutes, allow 5 attempts, and enforce a 60-second resend cooldown.
- Requests are limited to 5 per email per hour and 10 per IP per 15 minutes.
- Reset tokens are 32 random bytes; only their SHA-256 digest is stored, and they expire after 10 minutes.
- The forgot-password endpoint returns the same message whether or not an account exists.

### Release integrity

- APK uploads are validated as ZIP archives containing an `AndroidManifest.xml`, with bounded size and SHA-256 verification.
- The mobile client re-verifies the downloaded APK hash and signing certificate before invoking the installer.
- GitHub asset downloads are proxied only from `*.githubusercontent.com`.

### Known limitations

- **Bank Transfer slip upload:** both the storefront checkout and the mobile app post slips to `/api/admin/upload`, and `src/middleware.ts` requires an admin session for every `/api/admin/*` route. Until a public upload route is added or that path is exempted, Bank Transfer checkout cannot complete without an admin session. Cash on Delivery is unaffected.
- Rate-limit counters are held in process memory. On serverless deployments they apply per instance; the password-reset flow adds a database-backed cooldown for cross-instance consistency. Use a shared store (for example Redis) if strict global limits are required.
- The admin bootstrap route defines a default seed account. Rotate its password immediately after first login.
- No Content-Security-Policy or HSTS headers are configured in the repository; add them at the hosting or proxy layer if required.
- Public review submission does not require authentication, so reviews should be moderated from the admin dashboard.

---

## Scripts and Operations

| Command | Description |
|---|---|
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Create a production build. |
| `npm start` | Serve the production build. |
| `npm run lint` | Run ESLint. |
| `npm run email:check-dns` | Check SPF, DKIM, and DMARC records for the configured sending domain. |

### Mobile release operations

1. Build and sign the Flutter APK.
2. In **Admin → App updates**, start a chunked upload or import a GitHub Release asset.
3. Enter the version, build number, minimum supported build, force-update policy, release notes, and SHA-256.
4. Activate the release. Only one Android release can be active at a time.
5. The mobile app checks `/api/mobile/app-update?platform=android` on launch and on resume (at most once every six hours unless the user retries).

---

## Further Documentation

- [Email delivery and DNS checks](docs/email-delivery.md)
- [Email authentication diagnostic script](scripts/check-email-auth.mjs)
- [Next.js App Router documentation](https://nextjs.org/docs/app)
- [MongoDB Atlas documentation](https://www.mongodb.com/docs/atlas/)
- [Cloudinary Node.js SDK](https://cloudinary.com/documentation/node_integration)
- [Vercel deployment documentation](https://vercel.com/docs)
- [Resend documentation](https://resend.com/docs)
- [Google OAuth 2.0 for web server applications](https://developers.google.com/identity/protocols/oauth2/web-server)
