# 🛍️ The Store — Luxury E-Commerce Platform

A full-stack e-commerce web application built with **Next.js 16**, **MongoDB**, and **Tailwind CSS**. Features a premium white-themed storefront and a complete admin panel for managing the entire business.

---

## ✨ Features

### 🏪 Storefront (Customer-Facing)

| Feature | Description |
|---|---|
| **Homepage** | Dynamic hero banners/slider, featured categories, product grids, newsletter signup |
| **Product Listing** | Filter by category/brand, search, sort by price/name, responsive card grid |
| **Shopping Cart** | Live quantity controls, delivery charge calculator, free-shipping progress bar |
| **Wishlist** | Save favourite products, persisted via localStorage |
| **Checkout** | Shipping form, Cash on Delivery & Bank Transfer payment methods, bank slip upload |
| **Order Tracking** | Track order status by Order ID or email, with 1-click auto-tracking links from emails |
| **Automated Emails** | Beautifully styled HTML invoice & order confirmation emails sent via Nodemailer |
| **Gift Builder** | Build custom gift boxes by picking products and a box style |
| **Contact Page** | Contact form that saves inquiries to the database, displays store info |
| **Coupon / Promo Codes** | Apply discount codes at checkout (percentage or fixed amount) |
| **Newsletter** | Email subscription captured and stored in the database |
| **Free Shipping Banner** | Dynamic threshold fetched from admin settings |
| **Legal Pages** | Auto-generated Privacy Policy, Terms of Service, and Refund Policy |

### 🔐 Admin Panel (`/admin`)

| Section | Description |
|---|---|
| **Dashboard** | Live stats — total products, categories, orders, pending orders, recent activity |
| **Products** | Add / edit / delete products with images (Cloudinary), variants (size, price, stock, SKU), dynamic stock warning badges, category & brand linking |
| **Categories** | Create and manage product categories with images |
| **Brands** | Manage brand list with logos |
| **Boxes** | Manage gift box styles used in the Gift Builder |
| **Coupons** | Create percentage or fixed discount coupons with expiry dates and minimum order values |
| **Banners** | Upload and manage homepage hero/slider banners |
| **Orders** | Inbox-style order viewer, update order status, view bank transfer slips |
| **Reviews** | Moderate customer product reviews — approve or delete |
| **Contact Inquiries** | View and delete customer contact form messages |
| **Newsletter** | View and manage email subscribers |
| **Settings** | Configure store name, logo, contact details, bank account info, delivery charges, free-shipping threshold |
| **Secure Login** | JWT-based admin authentication with bcrypt password hashing |

---

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | [Next.js 16](https://nextjs.org/) (App Router) |
| **Language** | TypeScript |
| **Database** | MongoDB via [Mongoose](https://mongoosejs.com/) |
| **Styling** | [Tailwind CSS v4](https://tailwindcss.com/) |
| **Image Hosting** | [Cloudinary](https://cloudinary.com/) |
| **Authentication** | JSON Web Tokens (JWT) + bcrypt |
| **UI Components** | Shadcn/UI, Radix UI, Lucide React, HugeIcons |
| **Animations** | Framer Motion |
| **Forms** | React Hook Form + Zod validation |

---

## 🚀 Getting Started

### Prerequisites

- **Node.js** v18 or higher
- **npm** or **yarn**
- A **MongoDB** database (local or [MongoDB Atlas](https://www.mongodb.com/atlas))
- A **Cloudinary** account (free tier is sufficient)

---

### 1. Clone the Repository

```bash
git clone https://github.com/hathisathissara/ecommerce.git
cd ecommerce
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the project root:

```env
# MongoDB Connection
MONGODB_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/ecommerce?retryWrites=true&w=majority

# JWT Secret (use a long, random string)
JWT_SECRET=your_super_secret_jwt_key_here

# Cloudinary (from your Cloudinary dashboard)
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret

# GitHub Releases for Android app updates
GITHUB_OWNER=your_github_username
GITHUB_REPO=ecommerce-app-releases
GITHUB_TOKEN=github_fine_grained_token

# Email Configuration (from your Gmail)
EMAIL_USER="[EMAIL_ADDRESS]"
EMAIL_PASS="[APP PASSWORD]"

# Password reset email delivery (Resend is preferred when configured;
# otherwise the Gmail SMTP credentials above are used).
# RESEND_FROM_EMAIL must be a verified sender/domain in Resend.
RESEND_API_KEY=re_your_resend_api_key
RESEND_FROM_EMAIL="Lumos Store <security@yourdomain.com>"

# Optional email settings
EMAIL_REPLY_TO="support@yourdomain.com"
# Timezone used to print the OTP expiry time in password reset emails
STORE_TIME_ZONE="Asia/Colombo"

# App URL (used for internal API calls)
NEXT_PUBLIC_BASE_URL=http://localhost:3000

# Admin Secret Key (Protects admin portal from bots; acts as hidden key)
ADMIN_SECRET_KEY=your_secret_admin_key_here
```

### 4. Seed the Admin User

To automatically create your first admin account, start the development server (step 5) and navigate to the following URL in your browser:

`http://localhost:3000/api/admin/setup`

Before opening this URL, unlock the admin portal in the same browser with:

`http://localhost:3000/admin/login?key=your_secret_admin_key_here`

The setup endpoint is available only when `ADMIN_SECRET_KEY` is configured and the browser has the matching short-lived access cookie.

This will create the default admin account:
- **Email:** `admin@store.com`
- **Password:** `admin123`

> [!CAUTION]
> **IMPORTANT SECURITY STEP:** Once the admin account is successfully created, you **must delete** the `src/app/api/admin/setup` folder immediately to prevent unauthorized users from exploiting this route in production.

### 5. Run the Development Server

```bash
npm run dev
```

- **Storefront:** [http://localhost:3000](http://localhost:3000)
- **Admin Portal:** Accessing `/admin` or `/admin/login` directly will return **404 Not Found** (anti-bot stealth protection).  
  To unlock and access the login portal, visit:  
  `http://localhost:3000/admin/login?key=your_secret_admin_key_here`  
  *(Replace with your `ADMIN_SECRET_KEY` from `.env.local`)*
- **Sitemap:** [http://localhost:3000/sitemap.xml](http://localhost:3000/sitemap.xml)
- **Robots.txt:** [http://localhost:3000/robots.txt](http://localhost:3000/robots.txt)

---

## 📁 Project Structure

```
ecommerce/
├── public/                     # Static assets
├── src/
│   ├── app/
│   │   ├── (store)/            # Storefront routes (grouped layout)
│   │   │   ├── page.tsx        # Homepage
│   │   │   ├── products/       # Product listing & detail
│   │   │   ├── cart/           # Shopping cart
│   │   │   ├── checkout/       # Checkout + payment
│   │   │   ├── wishlist/       # Saved items
│   │   │   ├── track-order/    # Order tracking
│   │   │   ├── gift-builder/   # Custom gift builder
│   │   │   └── contact/        # Contact form
│   │   ├── admin/              # Admin panel routes
│   │   │   ├── page.tsx        # Dashboard
│   │   │   ├── login/          # Admin login
│   │   │   ├── products/       # Product management
│   │   │   ├── categories/     # Category management
│   │   │   ├── brands/         # Brand management
│   │   │   ├── boxes/          # Gift box management
│   │   │   ├── coupons/        # Coupon management
│   │   │   ├── banners/        # Banner management
│   │   │   ├── orders/         # Order management
│   │   │   ├── reviews/        # Review moderation
│   │   │   ├── contact/        # Inquiry inbox
│   │   │   ├── newsletter/     # Subscriber list
│   │   │   └── settings/       # Site settings
│   │   ├── api/                # API routes (Next.js Route Handlers)
│   │   │   ├── admin/          # Admin CRUD endpoints
│   │   │   ├── checkout/       # Order placement
│   │   │   ├── coupons/        # Coupon validation
│   │   │   ├── contact/        # Contact form submission
│   │   │   ├── newsletter/     # Newsletter subscription
│   │   │   ├── orders/         # Order tracking
│   │   │   ├── reviews/        # Review submission
│   │   │   └── settings/       # Public settings endpoint
│   │   ├── layout.tsx          # Root layout & SEO metadata
│   │   ├── not-found.tsx       # Custom 404 page
│   │   ├── robots.ts           # Dynamic robots.txt generation
│   │   └── sitemap.ts          # Dynamic sitemap.xml generation
│   ├── components/             # Shared UI components
│   ├── context/                # React Context (Cart, Wishlist)
│   ├── lib/                    # Utilities (DB connection, rate limiter, email)
│   ├── models/                 # Mongoose data models
│   └── middleware.ts           # Route protection & stealth 404 middleware
├── .env.local                  # Environment variables (not committed)
├── next.config.ts
├── tailwind.config.ts
└── package.json
```

---

## Android app updates (GitHub Releases)

The existing Admin → App updates page publishes APKs as GitHub Releases and
stores active version/update policy metadata in MongoDB. Configure
`GITHUB_OWNER`, `GITHUB_REPO`, and `GITHUB_TOKEN` as server-only
fine-grained token with **Contents: read and write** permission for that
repository. Do not use a `NEXT_PUBLIC_` prefix for the token. Public and private
repositories are supported; mobile clients never receive the GitHub token or
repository path.

The admin can upload an APK from the page (the backend creates a draft, streams
the file, verifies its SHA-256, publishes the release, then activates it) or
synchronize a published stable GitHub release containing an APK. APKs are
staged as 4 MiB chunks in MongoDB and expire after 24 hours if publishing does
not complete; allow temporary MongoDB storage for the APK size being uploaded.
Each APK is limited to GitHub's 2 GiB release-asset limit.

The mobile app checks its build number against the active release on startup
and, while it remains open, at most every six hours when resumed. Optional
update dismissals are saved on-device for that build; mandatory updates cannot
be dismissed. The app downloads through the mobile endpoint, verifies the
server-computed SHA-256 and Android package/signing certificate, and then opens
Android's package installer.

### App update API

| Method and path | Access | Purpose |
|---|---|---|
| `GET /api/admin/app-releases` | Admin | List release history and active release |
| `POST /api/admin/app-releases/upload-session` | Admin | Create a temporary APK upload session |
| `PUT /api/admin/app-releases/upload-session/:id/:index` | Admin | Upload one 4 MiB APK chunk |
| `POST /api/admin/app-releases` | Admin | Publish an uploaded APK; body contains `uploadId` and release `metadata` |
| `GET /api/admin/app-releases/github` | Admin | List published, non-prerelease GitHub releases with APK assets |
| `POST /api/admin/app-releases/github` | Admin | Synchronize and activate a selected release/asset |
| `PUT /api/admin/app-releases/:id` | Admin | Update release policy, minimum build, force-update and notification settings |
| `PATCH /api/admin/app-releases/:id` | Admin | Activate or deactivate a stored release |
| `DELETE /api/admin/app-releases/:id` | Admin | Delete an inactive release (also deletes its GitHub release) |
| `GET /api/mobile/app-update?platform=android` | Public | Return only active release data required by the app |
| `GET /api/mobile/app-update/download?build=:buildNumber` | Public | Download the active APK via a short-lived GitHub asset redirect |

Admin endpoints use the existing admin JWT middleware. The public mobile API
returns `available: false` when notifications are disabled or there is no
active release. `minimumBuildNumber` makes older builds mandatory to update;
`forceUpdate` makes every build older than the active build mandatory.

`POST /api/admin/app-releases` accepts JSON containing `uploadId` and
`metadata` (`platform`, `latestVersion`, `latestBuildNumber`, `minimumVersion`,
`minimumBuildNumber`, `forceUpdate`, `updateNotificationsEnabled`,
`updateMessage`, and `releaseNotes`). The GitHub sync POST accepts `releaseId`,
`assetId`, and the same metadata. Upload chunk requests carry raw bytes and
return a JSON success/error response. The public update response contains only
the active version/build, minimum version/build, update flags/message, notes,
publication date, APK size/checksum, and a backend download path.

MongoDB `AppVersion` retains legacy Cloudinary history and adds GitHub release
and asset IDs, tag/file names, and the notification-enabled setting. Temporary
`AppReleaseUpload` and `AppReleaseUploadChunk` collections hold staged APK
chunks with 24-hour TTL indexes; successful publishing removes them.

### Testing optional and mandatory updates

1. Build a signed APK with a higher Android build number than every stored
   release. In Admin → App updates, set a version/tag, build number, minimum
   supported build, release notes, and upload the APK. Confirm it appears as an
   active GitHub Release and in release history.
2. With `forceUpdate` off and the minimum build at or below the installed
   build, launch the Android app. It should show **Update available** with
   **Update now** and **Later**. Dismiss and relaunch; the same optional build
   should stay dismissed. A higher build should be announced.
3. Set the minimum build above the installed build, or enable `forceUpdate`,
   then launch the app. It should show **Update required**, hide **Later**, and
   block dismissal/back navigation.
4. Install the latest build and launch again; the app should not show an update.
   Verify notification-off behavior by editing the active release and disabling
   update notifications.
5. To test GitHub synchronization, publish a stable release with an APK on
   GitHub, check it from the admin page, and synchronize the selected asset.

The Flutter update flow uses packages already present in `mobile/pubspec.yaml`
(`http`, `crypto`, `package_info_plus`, `path_provider`, and
`shared_preferences`); no additional Flutter package is required.

---

## 📦 Available Scripts

```bash
npm run dev       # Start development server (http://localhost:3000)
npm run build     # Build for production
npm run start     # Start production server
npm run lint      # Run ESLint
```

---

## 🔒 Admin Authentication & Security

1. **Stealth 404 Protection (Hidden Door):**
   - Accessing `/admin` or `/admin/login` directly returns a fake **404 Not Found** response.
   - Authorized administrators access the portal using their secret query key:  
     `/admin/login?key=<ADMIN_SECRET_KEY>`
   - Once validated, a secure `admin_access_pass` cookie is granted and the URL is immediately cleaned.

2. **JWT-based Session:**
   - All `/admin/*` operations require a valid JWT token (`admin_token` cookie) expiring in 24 hours.

3. **Brute-Force Rate Limiting:**
   - The `/api/admin/login` endpoint restricts failed attempts to a maximum of **5 per IP address per 15 minutes**.
   - Repeated failures trigger a temporary lockout (HTTP 429).

4. **Secure Logout:**
   - Logging out invalidates and clears both `admin_token` and `admin_access_pass`, locking the admin portal once again.

---

## 🔑 Customer Password Reset

The web storefront and Flutter app both use the same password reset API and
MongoDB `users` collection.

| Method and path | Purpose |
|---|---|
| `POST /api/auth/forgot-password` | Request a 6-digit OTP for a registered email |
| `POST /api/auth/verify-reset-otp` | Verify the OTP and receive a single-use reset token |
| `POST /api/auth/reset-password` | Set a new password with the reset token |

Security properties:

- OTPs are generated with a cryptographically secure RNG, bcrypt-hashed at rest,
  expire after 5 minutes, allow 5 attempts, and are replaced by every resend.
- Resends are rate-limited to one every 60 seconds (per email) and five per hour,
  plus IP-level and per-email OTP attempt limits.
- A successful OTP verification consumes the OTP and issues a random reset token
  (SHA-256 hash stored) valid for 10 minutes and usable once.
- Responses never reveal whether an email exists. Google/Facebook-only accounts
  receive an informational email instead of a reset code and are never given a
  password through this flow.
- Passwords are hashed with the existing bcrypt approach. `passwordChangedAt` is
  updated so JWTs issued before the reset are rejected.
- Configure `RESEND_API_KEY` + `RESEND_FROM_EMAIL` (preferred) or the existing
  `EMAIL_USER`/`EMAIL_PASS` Gmail SMTP credentials. Passwords are at least 8
  characters and must contain uppercase, lowercase and a number.

The reset email uses the subject `Your Lumos Store Password Reset Verification
Code`, shows one 6-digit code as plain selectable text in both the HTML and
plain-text parts, and states the real expiry timestamp persisted with the OTP.
Gmail's native "Copy code" action is controlled by Gmail's own detection: the
template makes the code easy to detect but does not (and cannot) force the button
to appear. See [`docs/email-delivery.md`](docs/email-delivery.md) for SPF, DKIM
and DMARC setup and verification (`npm run email:check-dns -- yourdomain.com`).

No manual migration is required. On first use Mongoose creates the new
`passwordresets` collection with a unique `email` index and a TTL index on
`expiresAt`, and adds the optional `passwordChangedAt` field to user documents.
Existing accounts without that field continue to work unchanged.

---

## 🔍 SEO & Search Engine Optimization

1. **Dynamic `sitemap.xml` (`src/app/sitemap.ts`):**
   - Automatically crawls and serves all static pages (Home, Shop, Contact, Policies).
   - Dynamically fetches all live products (`/products/[slug]`), categories, and brands from MongoDB with their `lastModified` dates.
   - Built-in ISR caching with `revalidate = 3600` (1 hour) for high performance and up-to-date indexing.

2. **Dynamic `robots.txt` (`src/app/robots.ts`):**
   - Configures crawlers (Googlebot, Bingbot, etc.) to index public store pages.
   - Disallows sensitive endpoints (`/admin/`, `/api/`, `/cart`, `/checkout`, `/track-order`).
   - Declares the sitemap URL automatically.

---

## ☁️ Image Uploads

All product images, category images, brand logos, banner images, and bank transfer slips are uploaded directly to **Cloudinary** via the `/admin/upload` API route. Images are returned as secure URLs and stored in MongoDB.

---

## 📲 Direct Android APK updates

The Android app checks the public `GET /api/mobile/app-update` endpoint after startup. All release management routes use the existing admin authentication middleware. APKs are published as GitHub Release assets; the GitHub token stays on the server. The app verifies the download size and SHA-256, then checks the APK package name and signing certificate before opening Android's installer. Installation always requires Android's user confirmation; silent installation and Google Play are not used.

### Configuration and signing

Configure `GITHUB_OWNER`, `GITHUB_REPO`, and a server-only `GITHUB_TOKEN` with Contents read/write permission for that repository, in addition to the existing MongoDB and admin-authentication configuration. APK uploads are staged in MongoDB in 4 MiB chunks to work around serverless request-body limits. Allow temporary database storage equal to the APK size. The publish route has a 300-second execution limit; large or slow transfers may require a deployment plan/runtime with sufficient function duration. For older setups, `GITHUB_REPOSITORY=owner/repository` remains supported as a fallback.

The Android application ID remains `com.example.ecommerce_app`. Create a dedicated release key once, store it securely outside the repository, and keep a protected backup. For example, from PowerShell:

```powershell
keytool -genkeypair -v -keystore C:\secure\lumos-release.jks -keyalg RSA -keysize 2048 -validity 10000 -alias lumos-release
$env:ANDROID_KEYSTORE_PATH = "C:\secure\lumos-release.jks"
$env:ANDROID_KEYSTORE_PASSWORD = "<keystore password>"
$env:ANDROID_KEY_ALIAS = "lumos-release"
$env:ANDROID_KEY_PASSWORD = "<key password>"
```

The keystore and passwords are ignored by Git. Never generate a new key for an app already distributed to users: every future update must use the exact same signing key. The project had no existing release keystore; confirm that no APK signed with the old debug key has been distributed before starting this key lineage.

Build a signed APK from the `mobile` directory, incrementing the build number for every release:

```powershell
flutter build apk --release --build-name=1.0.1 --build-number=2
```

The output is `mobile/build/app/outputs/flutter-apk/app-release.apk`. Release builds fail if the four signing environment variables are missing. Version/build values in the admin release must match the APK you built.

### Publishing and user update flow

1. Deploy the backend and web dashboard with the GitHub repository/token and MongoDB storage configured.
2. Sign in to the admin dashboard and open **App Updates**.
3. Enter the APK's version/build, minimum supported version/build, update message, and release notes; choose the APK and publish. The dashboard validates the APK archive, displays upload progress, and activates the new release. Previous releases remain available to activate or delete.
4. On Android, users receive an optional dialog when a higher build is published. A forced update or installed build below the minimum build blocks the app until the user completes the update. The APK downloads to app cache and is discarded/re-downloaded if interrupted or invalid.
5. Android may ask the user to allow this app to install unknown apps. After permission is granted, retry the update; Android then presents its normal install confirmation.

For a real-device test, install the signed release APK, publish a higher build signed with the same keystore, then open/resume the older app while online. Exercise optional dismissal, mandatory update, download retry, checksum rejection, unknown-app permission, installer cancellation, and successful installation. Use a staging deployment and test devices before publishing a forced release; a forced update intentionally prevents access until the minimum supported build is installed. The app currently points to the production API base URL in `mobile/lib/services/api_service.dart`.

---

## 🌐 Deployment

This app can be deployed to **Vercel** in minutes:

1. Push your code to GitHub
2. Import the repository on [vercel.com](https://vercel.com)
3. Add all environment variables from `.env.local` in the Vercel dashboard
4. Click **Deploy**

> Make sure your MongoDB Atlas cluster allows connections from Vercel's IP ranges (or use `0.0.0.0/0` for development).

---

## 📄 License

This project is for private/commercial use. All rights reserved.
