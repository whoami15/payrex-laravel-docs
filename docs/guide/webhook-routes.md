---
title: Signatures and Routes
description: How PayRex webhooks are verified in Laravel, how to change the webhook secret, URL and middleware, and how to use a route or controller of your own.
---

# Signatures and Routes

The package adds the webhook URL to your app and checks the signature of everything that arrives there. Most apps never change this. Read this page when you replace the webhook secret, need another URL, or want to handle the request yourself. [Webhook Handling](/guide/webhooks) covers the setup.

## Signature Verification

Anyone can send a request to your webhook URL, so the package only accepts messages signed with your endpoint's secret. PayRex puts the signature in a header that looks like this:

```
t={timestamp},te={test_signature},li={live_signature}
```

When a check fails, PayRex receives one of these responses:

| Situation | Response | Message |
|---|---|---|
| No `Payrex-Signature` header | `403` | `Missing Payrex-Signature header.` |
| Header can't be parsed | `403` | `Invalid webhook signature.` |
| Signature doesn't match | `403` | `Invalid webhook signature.` |
| Timestamp outside ±300 seconds | `403` | `Invalid webhook signature.` |
| `PAYREX_WEBHOOK_SECRET` is empty | `500`, reported | Laravel's error page |

The last three `403` responses share one message so that a caller can't tell which check failed. `Payrex::constructEvent()` throws a `WebhookVerificationException` whose message names the check.

A missing secret is a mistake in your setup, so it ends up in your log as a `MissingWebhookSecretException`. PayRex keeps retrying for up to 3 days, so webhooks aren't lost if you fix it in that time. [Troubleshooting](/guide/webhooks#troubleshooting) covers a `403` on every webhook.

### Changing the Webhook Secret {#secret-rotation}

A new webhook endpoint has a new secret, and webhooks signed with the old one can still arrive for a while. Set both, separated by a comma in `.env` or as an array in `config/payrex.php`:

```ini
PAYREX_WEBHOOK_SECRET=whsk_new_secret,whsk_old_secret
```

```php
// config/payrex.php
'webhook' => [
    'secret' => ['whsk_new_secret', 'whsk_old_secret'],
],
```

The package accepts a webhook that matches either secret. Remove the old one after you have deleted or disabled the old endpoint in PayRex; from then on, nothing is signed with it.

`Payrex::constructEvent()` and [`VerifyWebhookSignature::resolveSecretUsing()`](#secret-per-tenant) accept a comma-separated string or an array of secrets as well.

### Signature Age

Each webhook carries the time it was signed. The package refuses one that is more than 300 seconds old, or as far in the future, so someone who copies a real webhook can't send it again later. If your server's clock is off and you can't correct it, raise the limit:

```ini
PAYREX_WEBHOOK_TOLERANCE=600
```

`0` turns the check off. PayRex signs each delivery when it sends it, according to its docs, so retries a day later still pass. [`Payrex::constructEvent()`](#construct-event) uses the same setting.

## Customizing the Webhook Route

The built-in route fits almost every app. When it doesn't, you have three options, from the least to the most code:

| Option | Use it when |
|---|---|
| [Change the URL](#changing-the-webhook-url) or [add middleware](#adding-middleware) | The default address is taken, or you want rate limiting or logging |
| [Define the route yourself](#defining-the-route-yourself), with the package's controller | The route has to sit in one of your route groups (a domain, a prefix), for example with a [secret per tenant](#secret-per-tenant) |
| [Write your own controller](#construct-event) with `constructEvent()` | You need full control over the request and the response |

### Changing the Webhook URL

By default the webhook URL ends in `/payrex/webhook`. To use a different address, for example to keep it under `/api` or because `/payrex/webhook` is already taken, set `PAYREX_WEBHOOK_PATH`:

```ini
PAYREX_WEBHOOK_PATH=api/webhooks/payrex
```

Your app now accepts webhooks at `https://example.com/api/webhooks/payrex`. Update the URL of your webhook endpoint in PayRex to match, or PayRex keeps sending them to the old address.

### Adding Middleware

To run your own middleware on the webhook URL, such as rate limiting, logging, or picking the tenant in a multi-tenant app, [publish the config file](/guide/configuration#publishing-the-config-file) and list it in `config/payrex.php`:

```php
'webhook' => [
    // ...
    // at most 120 requests a minute
    'middleware' => ['throttle:120,1'],
],
```

Your middleware runs first, then the package checks the signature.

### Defining the Route Yourself

Sometimes the webhook URL has to live inside one of your own route groups, for example under a tenant's subdomain. Turn the built-in URL off with `PAYREX_WEBHOOK_ENABLED=false` and add the route yourself, pointing it at the package's controller and signature check.

Create `routes/webhooks.php` for the route and load that file in `bootstrap/app.php`:

::: code-group

```php [routes/webhooks.php]
use Illuminate\Support\Facades\Route;
use LegionHQ\LaravelPayrex\Http\Controllers\WebhookController;
use LegionHQ\LaravelPayrex\Middleware\VerifyWebhookSignature;

Route::domain('{tenant}.example.com')->group(function () {
    Route::post('payrex', WebhookController::class) // [!code focus:3]
        ->middleware(VerifyWebhookSignature::class)
        ->name('payrex.webhook');
});
```

```php [bootstrap/app.php]
use Illuminate\Support\Facades\Route;

->withRouting(
    web: __DIR__.'/../routes/web.php',
    commands: __DIR__.'/../routes/console.php',
    health: '/up',
    then: function () { // [!code focus:4]
        Route::prefix('webhooks')
            ->group(base_path('routes/webhooks.php'));
    },
)
```

:::

PayRex now has to send the webhooks to `https://acme.example.com/webhooks/payrex`. Everything else works as with the built-in URL, including the guard against repeated deliveries.

Routes in `routes/web.php` get Laravel's `web` middleware, which starts a session for every request and refuses a `POST` without a CSRF token. PayRex can't send that token. A file loaded with `then` doesn't get that middleware, and neither does the built-in route.

::: info If the route has to stay in `routes/web.php`
Exclude it from CSRF protection with `->withoutMiddleware(PreventRequestForgery::class)` on Laravel 13, or `->withoutMiddleware(ValidateCsrfToken::class)` on Laravel 12. Both classes are in `Illuminate\Foundation\Http\Middleware`. Laravel 13 still has `ValidateCsrfToken`, but excluding it there changes nothing, and every webhook gets a `419 Page Expired`.
:::

### A Webhook Secret per Tenant {#secret-per-tenant}

If each tenant of your app has its own PayRex account, each has its own webhook secret. Tell the package in `AppServiceProvider::boot()` how to find the secret for a request:

```php
use App\Models\Tenant;
use Illuminate\Http\Request;
use LegionHQ\LaravelPayrex\Middleware\VerifyWebhookSignature;

// AppServiceProvider::boot()
VerifyWebhookSignature::resolveSecretUsing( // [!code focus:5]
    fn (Request $request): string|array|null => Tenant::query()
        ->where('slug', $request->route('tenant'))
        ->value('payrex_webhook_secret'),
);
```

The callback runs for every webhook. Return one secret, or several while you [change it](#secret-rotation). `null` refuses the webhook with a `403`; an empty string counts as a missing secret and gives a `500`.

[Multi-Tenancy](/guide/multi-tenancy) has the complete setup, including how a listener knows which tenant a webhook belongs to.

## Handling Webhooks in Your Own Controller {#construct-event}

Most apps never need this. Use it when you want full control over the request and the response. `Payrex::constructEvent()` checks the signature and returns the typed event, and `Payrex::dispatchWebhook()` runs your listeners for it:

```php
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use LegionHQ\LaravelPayrex\Exceptions\WebhookVerificationException;
use LegionHQ\LaravelPayrex\Facades\Payrex;

// routes/webhooks.php
// Route::post('payrex', PayrexWebhookController::class);
final class PayrexWebhookController
{
    public function __invoke(Request $request): Response
    {
        $signature = (string) $request->header('Payrex-Signature');

        try {
            $event = Payrex::constructEvent( // [!code focus:4]
                payload: $request->getContent(),
                signatureHeader: $signature,
            );
        } catch (WebhookVerificationException) {
            return response('Invalid signature', 403);
        }

        Payrex::dispatchWebhook($event); // [!code focus]

        return response('Webhook handled');
    }
}
```

- Set `PAYREX_WEBHOOK_ENABLED=false`, so the built-in URL doesn't answer as well.
- Pass the raw body (`$request->getContent()`). The signature covers the bytes PayRex sent, so a decoded and re-encoded body doesn't match.
- The secret and the tolerance come from your configuration. To use others, pass `secret:` and `tolerance:`.
- A missing secret throws a `MissingWebhookSecretException`, which the `catch` above lets through on purpose: it's a mistake in your setup, not a bad signature.
- `dispatchWebhook()` fires `WebhookReceived` and the typed event, but not `WebhookProcessed` or `WebhookFailed`, and it doesn't skip repeated events. You can also handle the event right there: `if ($event instanceof PaymentIntentSucceeded) { ... }`.
- Put the route in `routes/webhooks.php`, not in `routes/web.php`, as in [Defining the Route Yourself](#defining-the-route-yourself).

### Duplicates in a Custom Controller

To skip repeated events yourself, claim the event's ID while you handle it, release it when a listener throws, and mark it as handled only at the end. If you marked it first, an event would be lost when the process stopped halfway:

```php
use Illuminate\Support\Facades\Cache;
use LegionHQ\LaravelPayrex\Facades\Payrex;
use Throwable;

$key = "payrex:webhook:{$event->id()}";

if (! Cache::add($key, 'processing', now()->addMinutes(5))) { // [!code focus:5]
    return Cache::get($key) === 'handled'
        ? response('Webhook already handled')
        : response('Webhook is still being handled', 409);
}

try {
    Payrex::dispatchWebhook($event);
} catch (Throwable $exception) {
    Cache::forget($key); // [!code focus]

    throw $exception;
}

Cache::put($key, 'handled', now()->addDays(4)); // [!code focus]
```

## Further Reading

- [Multi-Tenancy](/guide/multi-tenancy) — One PayRex account per tenant, each with its own webhook secret
- [Security & Troubleshooting](/guide/security-and-troubleshooting) — Tunnels for local webhooks, and errors outside webhooks
- [Configuration](/guide/configuration) — Every webhook setting
