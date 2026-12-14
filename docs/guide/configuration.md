---
title: Configuration
description: Configure API keys, default currency, timeouts, retries and the webhook route for PayRex for Laravel, and create clients for several PayRex accounts.
---

# Configuration

The package reads its settings from your `.env` file, so most apps never touch a config file.

## Environment Variables

| Variable | Default | What it does |
|---|---|---|
| `PAYREX_SECRET_KEY` | `''` | Your secret [API key](#api-keys), used by your server to talk to PayRex |
| `PAYREX_PUBLIC_KEY` | `''` | Your public API key, used by PayRex.js in the browser |
| `PAYREX_CURRENCY` | `PHP` | The [currency](#default-currency) sent when you don't name one |
| `PAYREX_API_BASE_URL` | `https://api.payrexhq.com` | PayRex's API address; leave it as is. Redirects are not followed, so an address that redirects fails with its 3xx status |
| `PAYREX_TIMEOUT` | `30` | Seconds to wait for PayRex to [answer](#timeouts) |
| `PAYREX_CONNECT_TIMEOUT` | `30` | Seconds to wait for a connection to PayRex |
| `PAYREX_RETRIES` | `0` | How many times to [retry](#retries) a failed read |
| `PAYREX_RETRY_DELAY` | `100` | Milliseconds to wait between retries |
| `PAYREX_WEBHOOK_ENABLED` | on when `PAYREX_WEBHOOK_SECRET` is set | Turn the [webhook URL](/guide/webhooks#setup) on or off |
| `PAYREX_WEBHOOK_SECRET` | `''` | The secret of your webhook endpoint (`whsk_…`) |
| `PAYREX_WEBHOOK_PATH` | `payrex/webhook` | The [address](/guide/webhooks#changing-the-webhook-url) of the webhook URL in your app |
| `PAYREX_WEBHOOK_TOLERANCE` | `300` | The [oldest signature](/guide/webhooks#signature-age) to accept, in seconds |
| `PAYREX_WEBHOOK_DEDUPLICATE` | `true` | Ignore [repeated deliveries](/guide/webhooks#duplicate-deliveries) of an event |

If you cache your configuration in production (`php artisan config:cache`), run it again after changing `.env`.

## Publishing the Config File

The only setting `.env` can't hold is extra [middleware for the webhook route](/guide/webhooks#adding-middleware). For that, copy the config file into your app:

```bash
php artisan vendor:publish --tag="payrex-config"
```

This creates `config/payrex.php`, where every option is listed with a comment.

## API Keys

Your keys are in the [PayRex Dashboard](https://dashboard.payrexhq.com/t/developers/api-keys) under **Developers > API Keys**. There are two pairs:

- **Test keys** (`sk_test_…`, `pk_test_…`) work in test mode: nothing is charged, so use them while you build.
- **Live keys** (`sk_live_…`, `pk_live_…`) take real payments; use them in production.

The key you set decides the mode; there is no separate "sandbox" switch. Keep the **secret** key on your server, never in JavaScript or a public repository. The **public** key is safe to show in the browser, where [PayRex.js](/guide/elements#exposing-the-public-key) uses it.

## Default Currency

PayRex needs a currency for every payment intent, checkout session, refund, customer and billing statement. When you create one without a `currency`, the package sends `PAYREX_CURRENCY` for you:

```php
// the package adds currency: 'PHP'
Payrex::paymentIntents()->create(amount: 10000);

// a currency you pass yourself wins
Payrex::paymentIntents()->create(amount: 10000, currency: 'PHP');

Payrex::defaultCurrency(); // 'PHP'
```

PayRex supports only PHP (Philippine peso) for now, so you can leave this alone.

## Timeouts

A timeout is how long your app waits for PayRex before giving up and throwing an error. The defaults (30 seconds each) suit most apps. Shorten them if a slow PayRex response would block a page for too long:

```ini
PAYREX_TIMEOUT=20
PAYREX_CONNECT_TIMEOUT=5
```

`PAYREX_CONNECT_TIMEOUT` covers only opening the connection; `PAYREX_TIMEOUT` covers the whole request.

## Retries

Now and then a request fails because of a brief network problem or an error on PayRex's side. With retries on, the package repeats **reads** (requests that only fetch data, such as `retrieve()` and `list()`) when that happens. They're off by default:

```ini
PAYREX_RETRIES=3
PAYREX_RETRY_DELAY=200
```

`PAYREX_RETRIES=3` means up to three extra attempts, four in total, with 200 milliseconds between them. Errors in your request, such as a missing parameter, are never retried, because trying again wouldn't fix them.

::: warning Requests that change data are never retried
Creating a payment, a refund or anything else is sent only once. If such a request times out, PayRex may still have done it, and a second attempt could charge or refund twice. When it happens, look the resource up before you try again; [Connection Failures](/guide/error-handling#connection-failures) explains how.
:::

## Webhooks

The webhook settings belong to the webhook route, so [Webhook Handling](/guide/webhooks) explains them where you use them:

- [Turning the route on](/guide/webhooks#setup) with `PAYREX_WEBHOOK_SECRET`, and off with `PAYREX_WEBHOOK_ENABLED=false`
- [Changing the URL](/guide/webhooks#changing-the-webhook-url) with `PAYREX_WEBHOOK_PATH`
- [Adding middleware](/guide/webhooks#adding-middleware) in `config/payrex.php`
- [Repeated deliveries](/guide/webhooks#duplicate-deliveries) and `PAYREX_WEBHOOK_DEDUPLICATE`
- [Signature age](/guide/webhooks#signature-age) and `PAYREX_WEBHOOK_TOLERANCE`

## Several PayRex Accounts

The `Payrex` facade uses the keys in `.env`. When some requests need another PayRex account, for example one per tenant, `withSecretKey()` gives you a client that sends with that account's key:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$payrex = Payrex::withSecretKey($tenant->payrex_secret_key); // [!code focus]

$paymentIntent = $payrex->paymentIntents()->create(amount: 10000);
```

The copy has every method of the facade and keeps your other settings: currency, timeouts, retries and webhook secret. The facade itself still uses the key in `.env`. Under [`Payrex::fake()`](/guide/testing), the copy is faked too, and its requests are recorded with the rest.

- To give the [Billable Customer](/guide/billable-customer#customization) trait a tenant's client, override `payrexClient()` on the model.
- To verify each tenant's webhooks on the built-in route, see [A Webhook Secret per Tenant](/guide/webhooks#secret-per-tenant).

### A Client Outside the Container

`PayrexClient::make()` builds a client from scratch, for a script or a job that doesn't use the facade:

```php
use LegionHQ\LaravelPayrex\PayrexClient;

$payrex = PayrexClient::make(secretKey: $secretKey);
```

`make()` takes the other settings as named arguments, with the same defaults as the environment variables: `baseUrl`, `timeout`, `connectTimeout`, `retries`, `retryDelay`, `currency`, `webhookSecret` and `webhookTolerance`. `webhookSecret` and `webhookTolerance` are what the client's [`constructEvent()`](/guide/webhooks#construct-event) checks with.

::: warning `Payrex::fake()` doesn't reach a client from `make()`
A client from `make()` sends real requests even in tests; fake those with [`Http::fake()`](/guide/testing#using-http-fake), or use `withSecretKey()` instead.
:::

## Further Reading

- [Going Live](/guide/going-live) — What to change before you take real payments
