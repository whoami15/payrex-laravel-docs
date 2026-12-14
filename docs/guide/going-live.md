---
title: Going Live
description: What to change before PayRex for Laravel takes real payments - account activation, live API keys, a live webhook endpoint, cached configuration, a shared cache and a queue worker.
---

# Going Live

Your code is the same in test mode and live mode. What changes is your PayRex account, your keys, your webhook endpoint, and a few services the package relies on in production. Go through this page before the first real payment.

## Activate Your PayRex Account

Live payments need an activated PayRex account. Until yours is, live requests fail with the error code `ErrorCode::AccountActivationRequired`.

Some features also need PayRex to turn them on for live mode:

- [Saved payment methods](/guide/saved-payment-methods): setup intents are a closed beta; ask PayRex (`helloworld@payrex.com`).
- [BDO Installment](/guide/payment-methods#available-methods).
- [Google Pay](/guide/payment-methods#available-methods), a closed beta that PayRex enables on request.

## Switch to Live Keys

Copy the live keys from the [PayRex Dashboard](https://dashboard.payrexhq.com/t/developers/api-keys) into your production `.env`:

```ini
PAYREX_SECRET_KEY=sk_live_...
PAYREX_PUBLIC_KEY=pk_live_...
```

Test-mode and live-mode data are separate. Customer and payment method IDs you saved while testing don't exist in live mode, and PayRex refuses them with a live key (`ErrorCode::ModeMismatched`). Clear them from your production database, such as the `payrex_customer_id` column of the [Billable Customer](/guide/billable-customer) trait.

## Create a Live Webhook Endpoint

Webhook endpoints belong to one mode, so your test endpoint never receives live webhooks. With the live secret key set, create an endpoint for your production URL:

```bash
php artisan payrex:webhook-create \
    --url=https://example.com/payrex/webhook \
    --events=payment_intent.succeeded,refund.updated
```

Put the secret it prints in `PAYREX_WEBHOOK_SECRET`. With a test endpoint's secret, every live webhook gets a `403`. Delete test endpoints that point at a tunnel you no longer run.

## Refresh the Cached Configuration

If your deploy runs `php artisan config:cache`, run it again after changing `.env`. Until you do, the app keeps the test keys.

## Use a Shared Cache Store

The package remembers handled webhook events in your default cache store, so a [repeated delivery](/guide/webhooks#duplicate-deliveries) doesn't fulfill an order twice. With more than one server, use a store they all share, such as `redis` or `database`; with `file`, each server keeps its own list. Never use `array` in production: it forgets everything after each request.

## Run a Queue Worker

If a listener implements `ShouldQueue`, it runs only when a queue worker is running, for example `php artisan queue:work` under Supervisor, or [Horizon](https://laravel.com/docs/horizon). PayRex doesn't send a webhook again when a queued job fails, so set `$tries` and handle the final failure, as [Queued Listeners](/guide/webhooks#queued-listeners) shows.

## Check the Whole Flow

- Run `php artisan about --only=payrex` on the server. Both keys should say `live`, and `Webhook Route` and `Webhook Secret` should be set. It shows which mode each key is in, never the key:

  ```
    Payrex ........................................................................
    Currency .................................................................. PHP
    GET Retries ................................................................. 2
    Public Key ............................................................... live
    Secret Key ............................................................... live
    Version ................................................................ v1.0.0
    Webhook Deduplication ........................................ ON (redis cache)
    Webhook Route ............................................ POST /payrex/webhook
    Webhook Secret ............................................................ SET
  ```

  A public key in another mode than the secret key is shown in red, such as `test, but the secret key is live`.
- Don't run `php artisan payrex:webhook-test` in production: your listeners act on its fake webhook as on a real payment, which is why the command asks for confirmation there.
- Make one small live payment (₱20.00 is the minimum), check that your listener handled it, and [refund](/guide/refunds) it.
- If you log request IDs, check that live calls show up; PayRex support asks for them (see [Request IDs](/guide/error-handling#request-ids)).

## Further Reading

- [Configuration](/guide/configuration) — Every environment variable
