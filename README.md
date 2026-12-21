# DevStore React

Local Next.js and React storefront with a PHP companion service and an independent MySQL snapshot. The original devstore1 site stays separate.

## Run on this PC

Keep MySQL running in XAMPP. Use Node 22 and PHP with PDO MySQL, mbstring, curl and Argon2id. Dependencies and the production build are already present on this PC.

```powershell
Set-Location C:\xampp\htdocs\devstore-react
npm.cmd start
```

Open [the store](http://127.0.0.1:3000/) or [admin login](http://127.0.0.1:3000/admin/login.php). Use one launcher at a time. Stop with Ctrl+C. For development use `npm.cmd run dev`. With the launcher stopped, rebuild edited code using `npm.cmd run build`. Restore Node dependencies with `npm.cmd ci` when needed.

The launcher binds Next to 127.0.0.1 port 3000 and PHP to 127.0.0.1 port 8787. PHP runs in a separate session namespace. Keep both services private. The Apache folder is intentionally blocked. Keep the root .htaccess intact and never expose the backend directory directly.

## Data and configuration

- backend/config/.env holds local server configuration. Root .env.local optionally overrides launcher settings shown in .env.example. Rebuild after changing backend URLs. Keep credentials out of public files and client variables.
- The local devstore_react database is a point-in-time copy. Changes do not synchronize. Maintenance mode was turned off on the copy. Files are local under backend/uploads and backend/secure_downloads. Snapshot and hash migration have already run. Do not reimport the original tables over this copy.
- The copy retains integration settings. Use sandbox credentials before testing email, payments, webhooks or messaging. Demo credentials entered under Demos are public. Use only limited demo accounts.
- The copy verifies passwords with password_verify. New local passwords use Argon2id. Existing recognized hashes are retained. The original PHP site's password handling remains unchanged.

## Coverage

React renders home, demos, search, product details, contact, login, registration, password recovery, order receipts, wishlist, buyer and seller dashboards, and admin login, dashboard, products, categories and demos. Existing .php links still work. Next serves the catalog API and forwards form actions.

PHP still handles sessions, mutations, file delivery, Google authentication, checkout, USDT, payment gateways, notifications and remaining management screens including orders, users, settings and analytics. See next.config.mjs and server/routes.mjs for routing. This is a local hybrid build. A standalone Vercel deployment would need a reachable backend, hosted database, persistent private storage and deployment configuration. No cloud resources have been provisioned.

## Checks

Run `npm.cmd test` for catalog unit tests. While the local production server is running, `node scripts/check-local.mjs` runs integration checks using temporary buyer, seller and admin records on the local snapshot. It removes the test accounts and reset records on exit. Only run against the disposable local copy. These tests do not place orders, send mail or exercise payment providers.
