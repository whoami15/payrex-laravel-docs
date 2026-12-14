---
title: Security & Troubleshooting
description: Security checklist for PayRex in Laravel, a Content Security Policy for PayRex.js, HTTPS tunnels for local webhooks, and fixes for common errors.
---

# Security & Troubleshooting

What to check before you take real payments, how to receive webhooks on your own computer, and what the most common errors mean.

## Security & CSP Checklist {#security-and-csp-checklist}

### Content Security Policy for PayRex.js {#_1-content-security-policy-csp-for-payrex-js-3d-secure}

If your app sends a `Content-Security-Policy` header, the pages with a [payment form](/guide/elements) need these sources:

| Directive | Sources | What it's for |
|---|---|---|
| `script-src` | `https://js.payrexhq.com https://cdn.sift.com` | PayRex.js, and the Sift fraud-detection script it loads in live mode |
| `connect-src` | `https://api.payrexhq.com` | PayRex.js calls PayRex's API |
| `frame-src` | `https:` | The payment form, and the pages of banks and wallets where customers approve a payment |
| `img-src` | `https://hexagon-analytics.com` | Sift's requests |
| `style-src` | `'unsafe-inline'` | PayRex.js adds a `<style>` element when it opens a bank's page |

::: warning Test the policy with your live public key
PayRex.js loads the Sift script only with a `pk_live_` key, so a policy that works in test mode can still block it in live mode. We checked these sources against PayRex.js in December 2026; PayRex doesn't publish a list. Open your payment page with the live key and look for blocked requests in the browser console.
:::

`frame-src` has to allow all of `https:`, because every bank hosts its 3D Secure page on its own domain. With only `https://js.payrexhq.com`, the form loads but the bank's page doesn't.

If you use nonces, add yours to the [tag that loads PayRex.js](/guide/elements#step-2-mount-the-payment-form). The Sift script doesn't get that nonce, so keep `https://cdn.sift.com` in `script-src`.

### Compute Totals on the Server {#_2-always-compute-totals-on-the-server}

Take prices, discounts and totals from your database, never from the request. A customer can change anything the browser sends.

### Check the Order in Your Webhook Listener {#_3-verify-amountreceived-currency-and-islivemode-in-webhooks}

Before you mark an order paid, check that:

- **the amount matches**: compare `$paymentIntent->amountReceived`, what PayRex charged in centavos, with the order's total. `amount` is what you asked for.
- **the order is still unpaid**: change it in one query with `where('status', 'pending')`, or lock the row, as in [Listener Classes](/guide/webhooks#listener-classes).
- **the event is live**: if test webhooks can reach your production app, return early when `$event->isTestMode()`.
- **the currency matches**, if your app uses more than one: `$paymentIntent->currency`.

### Rate Limit Your Webhook Route {#_4-rate-limit-your-webhook-route}

Anyone can send requests to the webhook URL. To limit them before the signature check runs, add Laravel's `throttle` middleware in `config/payrex.php`:

```php
'webhook' => [
    // ...
    'middleware' => ['throttle:120,1'], // 120 requests a minute
],
```

### Protect Secret Keys and Webhook Secrets {#_5-protect-secret-keys-and-webhook-signing-secrets}

- Keep `PAYREX_SECRET_KEY` and `PAYREX_WEBHOOK_SECRET` in `.env`, and never send them to the browser. Only the public key and a client secret belong there.
- A [`WebhookEndpoint`](/api/webhooks-resource) contains its `whsk_…` secret. Only `$webhook->secretKey()` returns it. The package leaves it out of arrays, JSON and dumps, so you can log or return the object.
- If you store keys of several accounts, encrypt them, as in [Multi-Tenancy](/guide/multi-tenancy#storing-tenant-credentials).

### Load PayRex.js from PayRex {#_6-never-self-host-payrex-js}

PayRex requires you to load PayRex.js from `https://js.payrexhq.com` and not to store a copy. Use the [script tag](/guide/elements#step-2-mount-the-payment-form), or the [`payrex-js`](https://github.com/payrexhq/payrex-js) npm package, which loads the same script. The card details then go straight to PayRex and never reach your server, which helps with PCI DSS compliance.

## Local Tunneling {#local-tunneling}

PayRex can't send webhooks to `localhost` or a `.test` domain. A tunnel gives your local app a public HTTPS address:

::: code-group

```bash [Cloudflare Tunnel]
cloudflared tunnel --url http://localhost:8000
```

```bash [ngrok]
ngrok http 8000
```

:::

- **Cloudflare Tunnel** needs no account. Its address changes every time you start it.
- **ngrok** needs a free account. Your address stays the same.

Both commands expect your app on port 8000, where `php artisan serve` runs it. For a site on a `.test` domain, pass its name along, because the local web server picks the site by it:

```bash
cloudflared tunnel --url http://my-app.test \
    --http-host-header my-app.test
```

This works for a site on plain `http`. If yours redirects to `https`, run it with `php artisan serve` and use one of the two commands above instead.

Create a **test-mode** webhook endpoint pointing to `<tunnel-url>/payrex/webhook`:

```bash
php artisan payrex:webhook-create \
    --url=https://your-tunnel-url.example/payrex/webhook \
    --events=payment_intent.succeeded,refund.created,refund.updated
```

Copy the printed `PAYREX_WEBHOOK_SECRET=whsk_...` into `.env`.

When the tunnel gets a new address, change the URL of the same endpoint in the [PayRex Dashboard](https://dashboard.payrexhq.com/t/developers/webhooks), or in `php artisan tinker`:

```php
Payrex::webhooks()->update(
    'wh_xxxxx',
    url: 'https://new-tunnel-url.example/payrex/webhook',
);
```

### HTTPS URLs Behind a Tunnel or Proxy {#trustproxies-https-redirect-urls-behind-a-tunnel}

A tunnel or load balancer receives HTTPS and forwards plain HTTP to your app. Laravel then builds `http://` links, also for your `success_url` and `cancel_url`, and signed URLs fail. Trust the proxy's headers in `bootstrap/app.php`:

```php
use Illuminate\Foundation\Configuration\Middleware;

->withMiddleware(function (Middleware $middleware): void {
    $middleware->trustProxies(at: '*');
})
```

`'*'` trusts every proxy, which is fine for a tunnel. In production, use the address of your load balancer if you know it.

If your tunnel doesn't send the `X-Forwarded-Proto` header, set `APP_URL` to the tunnel's `https://` address and force the scheme in `AppServiceProvider::boot()`:

```php
use Illuminate\Support\Facades\URL;

if (str_starts_with((string) config('app.url'), 'https://')) {
    URL::forceScheme('https');
}
```

## Troubleshooting {#troubleshooting-and-faq}

Webhooks that get a `403`, `404`, `409`, `419` or `500` have [their own table](/guide/webhooks#troubleshooting). After any change to `.env`, run `php artisan config:cache` again if you cache your configuration.

| What you see | Why, and the fix |
|---|---|
| `MissingSecretKeyException` | `PAYREX_SECRET_KEY` is empty |
| `ErrorCode::ModeMismatched` | You used a test-mode ID, such as a saved `cus_…` or `pm_…`, with a live key, or the reverse. Clear the old IDs from your database |
| `ErrorCode::AccountActivationRequired` | Your PayRex account isn't activated for live payments yet |
| `ErrorCode::ParameterBelowMinimum` | The amount is under ₱20.00. Amounts are in centavos, so `20` is ₱0.20 and `2000` is ₱20.00. [Convert](/guide/response-data#columns-in-pesos) an amount in pesos |
| PayRex charges ₱30.00 for an order of ₱3,000.00 | The total was sent in pesos. Store it in centavos, or [convert it](/guide/response-data#columns-in-pesos) and cast the column, so that a total you forget to convert throws an exception |
| `ErrorCode::ParameterInvalid` for the statement descriptor | It needs 5 to 22 Latin characters with at least one letter, and none of `< > \ ' " *` |
| A refund fails for a QR Ph payment | PayRex doesn't refund `qrph` payments. Hide the refund button when `$payment->paymentMethodType()` is `PaymentMethodType::QrPh` |
| The payment form disappears in Livewire | Livewire replaced it. Put its container inside `wire:ignore`, as in [Livewire + Elements](/guide/elements#livewire-elements) |
| `querySelector` error when the form mounts | `mount()` takes a selector such as `'#payment-element'`, not an element |
| The browser console shows blocked requests on the payment page | Your Content Security Policy lacks a source; see [the list](#_1-content-security-policy-csp-for-payrex-js-3d-secure) |
| `php artisan about` shows `TEST` for one key and `LIVE` for the other | The keys are from different modes. Copy both from the same mode |

## Further Reading

- [Going Live](/guide/going-live) — What to change before the first real payment
- [Webhook Handling](/guide/webhooks#troubleshooting) — Fixes for webhook errors
- [Error Handling](/guide/error-handling) — Exceptions, request IDs and error codes
