---
title: Demo Application
description: A Laravel, Inertia and Vue app that shows every feature of PayRex for Laravel against your own PayRex test account.
---

# Demo Application

The [demo application](https://github.com/whoami15/payrex-laravel-demo) is a Laravel 13, Inertia and Vue app that uses every feature of the package against your own PayRex test account.

## Pages in the Demo

| Area | Pages |
|---|---|
| Payments | Payment intents (create, capture, cancel), payments, refunds |
| Checkout | Checkout sessions, PayRex Elements with hold-then-capture |
| Customers | Customers, billing statements and line items |
| Webhooks | Endpoint management, received webhooks, listener examples |
| Features | Saved payment methods, billable customer, error handling with request IDs, pagination, default currency, `constructEvent()`, Artisan commands |

Its tests show `Payrex::fake()` and `WebhookPayload` in a real app.

## Run It Locally

```bash
git clone https://github.com/whoami15/payrex-laravel-demo.git
cd payrex-laravel-demo
composer install
npm install
cp .env.example .env
php artisan key:generate
```

Add your **test** keys to `.env`:

```ini
PAYREX_SECRET_KEY=sk_test_...
PAYREX_PUBLIC_KEY=pk_test_...
```

Then migrate and seed, build the assets, and open the app. Log in with the user from `database/seeders/DatabaseSeeder.php`.

```bash
php artisan migrate --seed
npm run build
```

### Receiving Webhooks

PayRex has to reach the demo to send webhooks. Expose it with a tunnel (for example `cloudflared tunnel --url http://localhost:8000`), create a test-mode endpoint for the tunnel's URL plus `/payrex/webhook` on the demo's **Webhooks** page or with `php artisan payrex:webhook-create`, and set:

```ini
PAYREX_WEBHOOK_SECRET=whsk_...
```

## Further Reading

- [Getting Started](/guide/getting-started) — Add the package to your own app
- [Saved Payment Methods](/guide/saved-payment-methods) — The flow behind the demo's saved payment methods page
- [Testing](/guide/testing) — The testing tools the demo's tests use
