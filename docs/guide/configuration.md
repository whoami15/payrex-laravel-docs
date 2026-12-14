---
title: Configuration
description: Every setting of PayRex for Laravel - API keys, currency, timeouts, retries, webhooks, and several PayRex accounts in one app.
---

# Configuration

The package reads its settings from your `.env` file, so most apps never touch a config file.

## Environment Variables

| Variable | Default | What it does |
|---|---|---|
| `PAYREX_SECRET_KEY` | `''` | Your secret [API key](#api-keys), used by your server to talk to PayRex |
| `PAYREX_PUBLIC_KEY` | `''` | Your public API key, used by PayRex.js in the browser |
| `PAYREX_CURRENCY` | `PHP` | The [currency](#default-currency) sent when you don't name one |
| `PAYREX_API_BASE_URL` | `https://api.payrexhq.com` | PayRex's API address, with `https://`; leave it as is. Redirects are not followed, so an address that redirects fails with its 3xx status |
| `PAYREX_TIMEOUT` | `30` | Seconds to wait for PayRex to [answer](#timeouts); `0` waits without limit |
| `PAYREX_CONNECT_TIMEOUT` | `30` | Seconds to wait for a connection to PayRex; `0` waits without limit |
| `PAYREX_RETRIES` | `0` | How many times to [retry](#retries) a failed read (`GET`) |
| `PAYREX_RETRY_DELAY` | `100` | Milliseconds to wait before each retry |
| `PAYREX_WEBHOOK_ENABLED` | `null` (on when a webhook secret is set) | Turn the [webhook URL](/guide/webhooks#setup) on or off |
| `PAYREX_WEBHOOK_SECRET` | `''` | The secret of your webhook endpoint (`whsk_…`), or several separated by commas while you [change it](/guide/webhooks#secret-rotation) |
| `PAYREX_WEBHOOK_PATH` | `payrex/webhook` | The [address](/guide/webhooks#changing-the-webhook-url) of the webhook URL in your app |
| `PAYREX_WEBHOOK_TOLERANCE` | `300` | How old a webhook's [signature](/guide/webhooks#signature-age) may be, in seconds; `0` turns the check off |
| `PAYREX_WEBHOOK_DEDUPLICATE` | `true` | Ignore [repeated deliveries](/guide/webhooks#duplicate-deliveries) of an event |
| `PAYREX_WEBHOOK_CACHE_STORE` | `null` (default cache store) | The [cache store](/guide/webhooks#cache-store) that remembers handled events. Use a separate one in production |

One option is only in `config/payrex.php`:

| Option | Default | What it does |
|---|---|---|
| `webhook.middleware` | `[]` | [Middleware](/guide/webhooks#adding-middleware) for the webhook URL, such as `['throttle:120,1']` |

A setting that can't be right, such as `PAYREX_RETRIES=three`, throws an exception that names it.

If you cache your configuration or routes in production (`php artisan config:cache`, `php artisan route:cache`, or `php artisan optimize`), run them again after changing `.env`.

## Publishing the Config File

To change an option that isn't in `.env`, publish the config file:

```bash
php artisan vendor:publish --tag="payrex-config"
```

This creates `config/payrex.php`, where every option is listed with a comment.

## API Keys & Runtime Helpers {#api-keys}

Your keys are in the [PayRex Dashboard](https://dashboard.payrexhq.com/t/developers/api-keys) under **Developers > API Keys**. There are two pairs:

- **Test keys** (`sk_test_…`, `pk_test_…`) work in test mode: nothing is charged, so use them while you build.
- **Live keys** (`sk_live_…`, `pk_live_…`) take real payments; use them in production.

The key you set decides the mode; there is no separate "sandbox" switch. Keep the **secret** key on your server, never in JavaScript or a public repository. The **public** key is safe to show in the browser, where [PayRex.js](/guide/elements#exposing-the-public-key) uses it.

In your code, ask the facade:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

Payrex::publicKey();  // 'pk_test_...'
Payrex::isLiveMode(); // true when the secret key starts with 'sk_live_'
Payrex::isTestMode(); // true when it starts with 'sk_test_'
```

[`php artisan about --only=payrex`](/guide/artisan-commands#inspect-configuration) shows the mode of both keys without printing them.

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

Now and then a request fails because of a brief network problem, a request timeout (`408`), a rate limit (`429`), or a server error (`5xx`) on PayRex's side. With retries on, the package repeats **reads** (`GET` requests such as `retrieve()` and `list()`). Retries are off by default:

```ini
PAYREX_RETRIES=3
PAYREX_RETRY_DELAY=200
```

`PAYREX_RETRIES=3` means up to three extra attempts, four in total, 200 milliseconds apart. Errors such as `400`, `401` and `404` aren't retried, because trying again wouldn't fix them.

::: warning Requests that change data are never retried
Creating or updating a payment, a refund, or anything else (`POST`, `PUT`, `DELETE`) is sent only once. If such a request times out, PayRex may still have done it, and a second attempt could charge or refund twice. When it happens, look the resource up before you try again; [Connection Failures](/guide/error-handling#connection-failures) explains how.
:::

## Webhooks

The webhook settings belong to the webhook route, so [Webhook Handling](/guide/webhooks) explains them where you use them:

- [Turning the route on](/guide/webhooks#setup) with `PAYREX_WEBHOOK_SECRET`, and off with `PAYREX_WEBHOOK_ENABLED=false`
- [Changing the secret](/guide/webhooks#secret-rotation) without missing webhooks
- [Repeated deliveries](/guide/webhooks#duplicate-deliveries) and the [cache store](/guide/webhooks#cache-store) that remembers them, with `PAYREX_WEBHOOK_CACHE_STORE`
- [Changing the URL](/guide/webhooks#changing-the-webhook-url) with `PAYREX_WEBHOOK_PATH`
- [Adding middleware](/guide/webhooks#adding-middleware) in `config/payrex.php`
- [Signature age](/guide/webhooks#signature-age) with `PAYREX_WEBHOOK_TOLERANCE`

## Several PayRex Accounts

The `Payrex` facade uses the keys in `.env`. When some requests need another PayRex account, for example one per tenant, `withSecretKey()` gives you a copy of the client that sends with that account's key:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$payrex = Payrex::withSecretKey($tenant->payrex_secret_key); // [!code focus]

$paymentIntent = $payrex->paymentIntents()->create(amount: 10000);
```

The copy has every method of the facade and keeps your other settings. The facade itself still uses the key in `.env`. [Multi-Tenancy](/guide/multi-tenancy) covers the rest of such an app: models, public keys, webhooks and tests.

### A Client Outside the Container

`PayrexClient::make()` builds a client from scratch, for a script or a job that doesn't use the facade:

```php
use LegionHQ\LaravelPayrex\PayrexClient;

$payrex = PayrexClient::make(secretKey: $secretKey);
```

`make()` takes the other settings as named arguments, with the same defaults as the environment variables: `baseUrl`, `timeout`, `connectTimeout`, `retries`, `retryDelay`, `currency`, `webhookSecret`, `webhookTolerance`, and `publicKey`. `webhookSecret` and `webhookTolerance` are what the client's [`constructEvent()`](/guide/webhooks#construct-event) checks with.

::: warning `Payrex::fake()` doesn't reach a client from `make()`
A client from `make()` sends real requests even in tests; fake those with [`Http::fake()`](/guide/testing#using-http-fake), or use `withSecretKey()` instead.
:::

## Further Reading

- [Going Live](/guide/going-live) — What to change before you take real payments
- [Webhook Handling](/guide/webhooks) — What the webhook settings do
- [Artisan Commands](/guide/artisan-commands) — Check your settings and manage webhook endpoints
