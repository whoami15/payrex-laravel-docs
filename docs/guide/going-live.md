---
title: Going Live
description: What to change before PayRex for Laravel takes real payments - account activation, live API keys, a live webhook endpoint, a queue worker, a cache store for webhooks, and cached config and routes.
---

# Going Live

Your code is the same in test mode and live mode. What changes is your PayRex account, your keys, your webhook endpoint, and a few settings of the package. Go through this page in order before the first real payment.

## Activate Your PayRex Account

Live payments need an activated PayRex account. Until yours is, live requests fail with the error code `ErrorCode::AccountActivationRequired`.

Some features also need PayRex to turn them on for live mode:

- [Saved payment methods](/guide/saved-payment-methods): setup intents are a closed beta; ask PayRex (`helloworld@payrex.com`).
- [BDO Installment](/guide/payment-methods#available-methods): ask PayRex's customer support.
- [Google Pay](/guide/payment-methods#available-methods): a closed beta that PayRex enables on request.

## Switch to Live Keys

Copy the live keys from the [PayRex Dashboard](https://dashboard.payrexhq.com/t/developers/api-keys) into your production `.env`:

```ini
PAYREX_SECRET_KEY=sk_live_...
PAYREX_PUBLIC_KEY=pk_live_...
```

Test-mode and live-mode data are separate. Customer and payment method IDs you saved while testing don't exist in live mode, and PayRex refuses them with a live key (`ErrorCode::ModeMismatched`). Clear them from your production database, such as the `payrex_customer_id` column of the [Billable Customer](/guide/billable-customer) trait.

## Run a Queue Worker {#run-a-queue-worker}

PayRex waits while your listeners run, and sends the webhook again if they take too long. Put slow work, such as sending a receipt, in a [queued job or listener](/guide/webhooks#queued-listeners), and keep a [queue worker](https://laravel.com/docs/queues#running-the-queue-worker) running for it:

```bash
php artisan queue:work
```

## Choose a Cache Store for Webhooks {#use-a-dedicated-shared-cache-store}

The package remembers handled webhooks in your cache, so that a [repeated delivery](/guide/webhooks#duplicate-deliveries) doesn't fulfill an order twice. Two settings can break that in production:

- **A deploy that runs `cache:clear` or `optimize:clear`** deletes those records from your default cache store. [Add a separate store](/guide/webhooks#cache-store) and set `PAYREX_WEBHOOK_CACHE_STORE` to its name.
- **The `file` store on more than one server** isn't shared, so each server remembers only its own webhooks. Use Redis or the database.

## Refresh Cached Configuration and Routes

If your deploy caches configuration or routes, rebuild both now, so that the next step uses the live key:

```bash
php artisan optimize
```

## Create a Live Webhook Endpoint

Webhook endpoints belong to one mode, so your test endpoint never receives live webhooks. Create one for your production URL, with the events your listeners use:

```bash
php artisan payrex:webhook-create \
    --url=https://example.com/payrex/webhook \
    --events=payment_intent.succeeded,refund.created,refund.updated
```

Put the secret it prints in `.env`:

```ini
PAYREX_WEBHOOK_SECRET=whsk_...
```

Then run `php artisan optimize` again.

::: warning Don't skip the second `optimize`
The package adds the `/payrex/webhook` route only when a webhook secret is set. A route cache that was built without the secret doesn't contain the route, and PayRex gets a `404`.
:::

Queue workers keep the old configuration until they restart, so also run `php artisan queue:restart`.

## Check the Whole Flow

- Run `php artisan about --only=payrex` on the server. Both keys should say `LIVE`, and the webhook route and secret should be set. It prints the mode of each key, never the key itself:

  ```
    Payrex ...........................................................
    Public Key .................................................. LIVE
    Secret Key .................................................. LIVE
    Version ................................................... v1.0.0
    Webhook Route ............................... POST /payrex/webhook
    Webhook Secret ............................................... SET
  ```
- Make one small live payment (₱20.00 is the minimum), check that your listener handled it, and [refund](/guide/refunds) it.
- Open your payment page with the live key and look for errors in the browser console, if you use [Elements](/guide/elements) with a [Content Security Policy](/guide/security-and-troubleshooting#security-and-csp-checklist).
- Don't run `php artisan payrex:webhook-test` in production: your listeners act on its fake webhook as on a real payment, which is why the command asks for confirmation there.
- Delete test endpoints that point at a tunnel you no longer run.

## Further Reading

- [Production & Scaling](/guide/production-and-scaling) — Octane, payout reconciliation and stuck orders
- [Security & Troubleshooting](/guide/security-and-troubleshooting) — Security checklist and common errors
- [Configuration](/guide/configuration) — Every environment variable
