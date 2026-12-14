---
title: Webhook Handling
description: Receive PayRex webhooks in Laravel - setup, listeners for typed events, queued listeners, repeated deliveries, signature checks, secret rotation, and your own controller.
---

# Webhook Handling

A webhook is a message PayRex sends to your app when something happens in your account, such as a payment succeeding (see [Key Concepts](/guide/concepts#webhooks)). Webhooks are how your app finds out that a customer paid, so this is where you mark orders as paid.

The package gives you a URL that receives these messages, checks that they really come from PayRex, and turns each one into a Laravel **event**. You react to an event with a **listener**: a function or class that Laravel runs when the event happens.

## Setup

1. **Create a webhook endpoint** in the [PayRex Dashboard](https://dashboard.payrexhq.com/t/developers/webhooks) under **Developers > Webhooks**, or with the [Artisan command](/guide/artisan-commands#create-a-webhook-endpoint):

   ```bash
   php artisan payrex:webhook-create
   ```

   Use `https://your-app.com/payrex/webhook` as the URL and pick the events you need, such as `payment_intent.succeeded`. PayRex then shows the endpoint's secret (`whsk_…`). Every endpoint has its own secret, and test-mode and live-mode endpoints are separate.

2. **Add the secret** to `.env`:

   ```ini
   PAYREX_WEBHOOK_SECRET=whsk_...
   ```

   Your app now accepts webhooks at `/payrex/webhook`: the URL turns on once a secret is set.

3. **Listen for the events** you care about, for example in the `boot()` method of `app/Providers/AppServiceProvider.php`:

   ```php
   use Illuminate\Support\Facades\Event;
   use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

   Event::listen(function (PaymentIntentSucceeded $event) {
       $paymentIntent = $event->data(); // PaymentIntent

       // Fulfill the order...
   });
   ```

If you cache your configuration or routes in production (`php artisan config:cache`, `php artisan route:cache`, or `php artisan optimize`), run them again after changing `.env`.

### Receiving Webhooks on Your Computer

PayRex can only send webhooks to an address on the internet, not to `localhost`. A tunnel gives your local app a temporary public URL. [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/trycloudflare/) needs no account:

```bash
cloudflared tunnel --url http://localhost:8000
```

Then create a **test-mode** webhook endpoint in PayRex for the tunnel's URL plus `/payrex/webhook`, and put its secret in `.env`. See [Local Tunneling](/guide/security-and-troubleshooting#local-tunneling) for the [ngrok](https://ngrok.com) command, a new tunnel address, `.test` sites, and HTTPS links behind a tunnel.

To try your listeners without PayRex at all, [`php artisan payrex:webhook-test`](/guide/artisan-commands#test-webhook-events) sends a fake event to them.

## What Happens When a Webhook Arrives

1. PayRex sends the webhook to your URL, with a signature in the `Payrex-Signature` header.
2. The package [checks the signature](#signature-verification) with your secret (or secrets during rotation). A fake or tampered message gets a `403`.
3. If the event was already handled, PayRex gets a `200 OK` and your listeners don't run again (see [Repeated Deliveries](#duplicate-deliveries)).
4. The package fires the event for the webhook's type, such as `PaymentIntentSucceeded`, and your listeners run. A queue worker runs the [queued ones](#queued-listeners) later.
5. PayRex gets a `200 OK`. If a listener throws an exception, PayRex gets an error instead and [sends the webhook again later](#retries-from-payrex).

## Listening for Events {#event-listeners}

### Specific Event Classes

Each kind of webhook has its own event class ([full list](#event-classes)). Listen for the ones you need; `$event->data()` gives you the object the webhook is about, such as the payment intent that succeeded:

```php
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\RefundUpdated;

Event::listen(function (RefundUpdated $event) { // [!code focus:6]
    $refund = $event->data(); // Refund

    $refund->status;    // RefundStatus::Succeeded
    $refund->paymentId; // 'pay_xxxxx'
});
```

[Event Methods](#event-methods) lists what else the event gives you, such as `previousAttributes()`.

### Catch-All & Lifecycle Events {#lifecycle-events}

Three more events fire for every webhook, whatever its type:

| Event | When it fires | Extra properties |
|---|---|---|
| `WebhookReceived` | Before the typed event | None |
| `WebhookProcessed` | After your listeners finished; [queued ones](#queued-listeners) may still have to run | None |
| `WebhookFailed` | When a listener throws; not for a queued one | `$exception` (`Throwable`) |

Use `WebhookReceived` to log webhooks or to handle an event type the package has no class for yet, and the other two for metrics and alerts:

```php
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use LegionHQ\LaravelPayrex\Events\WebhookFailed;
use LegionHQ\LaravelPayrex\Events\WebhookProcessed;
use LegionHQ\LaravelPayrex\Events\WebhookReceived;

Event::listen(function (WebhookReceived $event) { // [!code focus:7]
    Log::info('PayRex webhook received', [
        'event_id' => $event->id(),
        'type' => $event->payload['type'] ?? null,
        'livemode' => $event->isLiveMode(),
    ]);
});

Event::listen(function (WebhookProcessed $event) {
    // Record processing metrics...
});

Event::listen(function (WebhookFailed $event) {
    Log::error('PayRex webhook failed', [
        'event_id' => $event->id(),
        'type' => $event->payload['type'] ?? null,
        'error' => $event->exception->getMessage(),
    ]);
});
```

### Listener Classes

For more than a few lines, use a listener class in `app/Listeners`. This one marks an order as paid:

```php
namespace App\Listeners;

use App\Jobs\SendOrderReceipt;
use App\Models\Order;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

final class MarkOrderPaid
{
    public function handle(PaymentIntentSucceeded $event): void
    {
        $paymentIntent = $event->data();
        $orderId = $paymentIntent->metadata('order_id');
        $paymentId = $paymentIntent->latestPaymentId;

        $updated = Order::query()
            ->whereKey($orderId)
            ->where('status', 'pending')
            ->where('total', $paymentIntent->amountReceived)
            ->update(['status' => 'paid', 'payment_id' => $paymentId]);

        if ($updated === 1) {
            // Only the run that marked the order paid gets here
            SendOrderReceipt::dispatch($orderId);

            return;
        }

        // The customer paid, but the order was canceled or changed
        if (! Order::query()->where('payment_id', $paymentId)->exists()) {
            report("Payment {$paymentId} matches no pending order.");
        }
    }
}
```

The query changes the order only when three things are true:

- **The order is yours.** The payment intent's `metadata` carries the order ID you set when you created it.
- **It is still `pending`.** A webhook can reach your listener twice, even at the same moment. The database runs the two updates one after the other, and the second one finds no `pending` order, so the receipt is sent once.
- **The amount matches.** `amountReceived` is what PayRex actually charged. If the order changed after you created the payment intent, the two differ.

When no order changed and none has this payment, you have the customer's money but no order for it. `report()` puts that in your log or error tracker, so you can refund the payment or fix the order.

`SendOrderReceipt` is a queued job of your own. The listener also keeps the payment's ID, which a [refund](/guide/refunds) needs.

::: info Payments without an order
`PaymentIntentSucceeded` fires for every payment of your account, also for a [subscription](/guide/saved-payment-methods#charging-on-a-schedule) or a [billing statement](/guide/billing-statements-guide). If your app has those too, start the listener with a check, so that it doesn't report them:

```php
if ($paymentIntent->metadata('order_id') === null) {
    return;
}
```
:::

Laravel registers listeners in `app/Listeners` by the type of their `handle()` argument (`php artisan event:list` shows them).

::: warning Register each listener once
Don't also register a discovered listener with `Event::listen()`, or it runs twice for every webhook.
:::

## Queued Listeners {#queued-listeners}

PayRex waits for an answer while your listeners run. A slow one, such as a listener that calls another API, can make PayRex give up and send the webhook again. Let it implement Laravel's `ShouldQueue`: PayRex gets its answer right away, and a queue worker runs the listener.

```php
use Illuminate\Contracts\Queue\ShouldQueue;

final class ReconcilePayout implements ShouldQueue // [!code focus:5]
{
    public int $tries = 3; // attempts in total

    public int $backoff = 60; // seconds between them

    // ...
}
```

```bash
php artisan queue:work
```

The two kinds of listeners fail differently:

| | Listener | Listener with `ShouldQueue` |
|---|---|---|
| When it throws | PayRex gets an error and [sends the webhook again](#retries-from-payrex), for up to 3 days | Laravel runs it again, up to its `$tries` |
| What runs again | Every listener of the event, also the queued ones | This listener only |
| When it keeps failing | PayRex stops after 3 days | It is in `failed_jobs` until you run `php artisan queue:retry` |
| Where you see the exception | In your log, and in [`WebhookFailed`](#lifecycle-events) | In your log, and in the listener's own `failed()` method |

Either way, a listener can run more than once, so make it [safe to run twice](#listener-classes).

::: warning Resending the webhook doesn't run a failed queued listener again
The package counts a webhook as handled once its listeners returned, and a queued listener returns as soon as it is on the queue. If you resend the webhook from the PayRex dashboard in the next 4 days, PayRex gets `200 OK` and no listener runs. Use `php artisan queue:retry` instead.
:::

## Repeated Deliveries {#duplicate-deliveries}

When PayRex doesn't get a `2xx` answer in time, it sends the same event again later, so one event can arrive more than once. The package remembers the ID of each event it has handled for **4 days**, answers a repeat with `200 OK`, and doesn't run your listeners again.

An event counts as handled only once your listeners have finished:

| When a repeat arrives | What happens |
|---|---|
| Your listeners finished, or are on the queue | `200 OK`; they don't run again |
| Your listeners are still running | `409`, so PayRex tries again later |
| A listener threw an exception | Your listeners run again |
| The process stopped halfway, for example in a deploy | `409` for up to 5 minutes after the first delivery, then your listeners run again |

This doesn't replace the [checks in your listener](#listener-classes). A listener can run twice when the process stopped halfway, or when the cache store failed after your listeners finished. If the cache store is down when a webhook arrives, no listener runs and PayRex gets an error, so it sends the webhook again later.

### Cache Store for Handled Events {#cache-store}

The IDs of handled events are in your default cache store, unless you name another one. Give them their own store in production, because `php artisan cache:clear` and `php artisan optimize:clear` empty the default store, and a repeat then runs your listeners again:

::: code-group

```php [Redis]
// config/database.php
'redis' => [
    // ...
    'payrex_webhooks' => [
        'url' => env('REDIS_URL'),
        'host' => env('REDIS_HOST', '127.0.0.1'),
        'username' => env('REDIS_USERNAME'),
        'password' => env('REDIS_PASSWORD'),
        'port' => env('REDIS_PORT', '6379'),
        'database' => '2', // a number no other connection uses
    ],
],

// config/cache.php
'stores' => [
    // ...
    'payrex_webhooks' => [
        'driver' => 'redis',
        'connection' => 'payrex_webhooks',
    ],
],
```

```php [Database]
// A migration
Schema::create('payrex_webhook_cache', function (Blueprint $table) {
    $table->string('key')->primary();
    $table->mediumText('value');
    $table->bigInteger('expiration')->index();
});

// config/cache.php
'stores' => [
    // ...
    'payrex_webhooks' => [
        'driver' => 'database',
        'table' => 'payrex_webhook_cache',
    ],
],
```

:::

```ini
PAYREX_WEBHOOK_CACHE_STORE=payrex_webhooks
```

All your servers have to share the store, so don't use `file` on more than one server, or `array` at all.

::: warning Redis can delete keys on its own
A Redis server with `maxmemory-policy` set to `allkeys-lru` removes keys when its memory is full, including these. The policy applies to the whole server, so another database number doesn't help. Use a server with `noeviction`, or the database store.
:::

If you keep track of handled events yourself, turn all of this off:

```ini
PAYREX_WEBHOOK_DEDUPLICATE=false
```

## Retries from PayRex

If your app doesn't answer with a `2xx` status, because it's down or a listener threw an exception, PayRex tries again for up to **3 days**, waiting longer between attempts. Disabling or deleting the webhook endpoint in PayRex stops those retries, unless you re-enable it before the next attempt.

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

A missing secret is a mistake in your setup, so it ends up in your log as a `MissingWebhookSecretException`. PayRex keeps retrying for up to 3 days, so webhooks aren't lost if you fix it in that time. [Troubleshooting](#troubleshooting) covers a `403` on every webhook.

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

Sometimes the webhook URL has to live inside one of your own route groups, for example under a tenant's subdomain. Turn the built-in URL off with `PAYREX_WEBHOOK_ENABLED=false` (it is on whenever a secret is set) and add the route yourself, pointing it at the package's controller and signature check.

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

## Troubleshooting

| What you see | Why, and the fix |
|---|---|
| PayRex gets `404 Not Found` | The webhook URL is off (`PAYREX_WEBHOOK_SECRET` is empty, or `PAYREX_WEBHOOK_ENABLED=false`), the address differs from the one in PayRex, or an old route cache is in the way (`php artisan route:clear`) |
| PayRex gets `403` for every webhook | The secret belongs to another endpoint, or to test mode instead of live (or the reverse), or your server's clock is off by more than 5 minutes. Copy the right secret and re-run `php artisan config:cache`. Laravel doesn't log a `403`, so look for it in your web server's access log |
| PayRex gets `500`, and your log says `PayRex webhook secret is empty.` | `PAYREX_WEBHOOK_SECRET` is empty |
| PayRex gets `419` | Your own route is in `routes/web.php`, where Laravel expects a CSRF token. [Move it to `routes/webhooks.php`](#defining-the-route-yourself) |
| PayRex gets `409` now and then | A repeat arrived while your listeners were still handling the first delivery; PayRex tries again later (see [Repeated Deliveries](#duplicate-deliveries)) |
| You resend a webhook from the dashboard, PayRex gets `200 OK`, but your listener doesn't run | The event was handled in the last 4 days (see [Repeated Deliveries](#duplicate-deliveries)). Run a failed [queued listener](#queued-listeners) again with `php artisan queue:retry` |
| Your listener runs twice | It's in `app/Listeners` (so Laravel finds it on its own) and also registered with `Event::listen()`; remove the `Event::listen()`. `php artisan event:list` shows both |

## Event Methods

Every event class extends `PayrexEvent`:

| Method | Returns | Description |
|---|---|---|
| `data()` | the event's data class | The resource: `PaymentIntentSucceeded::data()` returns a `PaymentIntent` |
| `id()` | `?string` | The event ID (`evt_…`) |
| `eventType()` | `?WebhookEventType` | The event type as an enum; `null` for a type the package doesn't know |
| `previousAttributes()` | `array` | The fields PayRex lists as changed, by PayRex's name, with their values before the event; `[]` when it lists none |
| `createdAt()` | `?CarbonImmutable` | When PayRex created the event, in UTC |
| `isLiveMode()` | `bool` | Whether the event comes from live mode |
| `isTestMode()` | `bool` | Whether the event comes from test mode |
| `$payload` | `array` | The raw webhook payload |

PayRex's list of changed fields isn't exact. In test mode it included fields that hadn't changed, such as `quantity` in `billing_statement_line_item.updated`, and it was empty for a `refund.updated` that changed the metadata. To find out whether a field changed, compare its old value with the one in `data()`.

[Webhook Payloads](/guide/webhook-payloads) shows a real payload for each event type.

## Event Classes

All classes are in the `LegionHQ\LaravelPayrex\Events` namespace.

| PayRex event | Class | `data()` |
|---|---|---|
| `payment_intent.succeeded` | `PaymentIntentSucceeded` | [`PaymentIntent`](/api/payment-intents#payment-intent-resource) |
| `payment_intent.amount_capturable` | `PaymentIntentAmountCapturable` | [`PaymentIntent`](/api/payment-intents#payment-intent-resource) |
| `payment.refunded` | `PaymentRefunded` | [`Payment`](/api/payments#payment-resource) |
| `setup_intent.succeeded` | `SetupIntentSucceeded`: a payment method was [saved](/guide/saved-payment-methods) | [`SetupIntent`](/api/setup-intents#setup-intent-resource) |
| `checkout_session.expired` | `CheckoutSessionExpired` | [`CheckoutSession`](/api/checkout-sessions#checkout-session-resource) |
| `refund.created` | `RefundCreated` | [`Refund`](/api/refunds#refund-resource) |
| `refund.updated` | `RefundUpdated`: a refund changed, for example from `pending` to `succeeded` | [`Refund`](/api/refunds#refund-resource) |
| `payout.created` | `PayoutCreated`: created, not yet deposited | [`Payout`](/api/payout-transactions#payout-object) |
| `payout.deposited` | `PayoutDeposited` | [`Payout`](/api/payout-transactions#payout-object) |
| `cash_balance.funds_available` | `CashBalanceFundsAvailable` | `PayrexObject` (generic) |
| `billing_statement.created` | `BillingStatementCreated` | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement.updated` | `BillingStatementUpdated` | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement.deleted` | `BillingStatementDeleted` | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement.finalized` | `BillingStatementFinalized` | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement.sent` | `BillingStatementSent` | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement.marked_uncollectible` | `BillingStatementMarkedUncollectible` | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement.voided` | `BillingStatementVoided` | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement.paid` | `BillingStatementPaid` | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement.will_be_due` | `BillingStatementWillBeDue`: 5 days before the due date | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement.overdue` | `BillingStatementOverdue`: 5 days after the due date | [`BillingStatement`](/api/billing-statements#billing-statement-resource) |
| `billing_statement_line_item.created` | `BillingStatementLineItemCreated` | [`BillingStatementLineItem`](/api/billing-statement-line-items#billing-statement-line-item-resource) |
| `billing_statement_line_item.updated` | `BillingStatementLineItemUpdated` | [`BillingStatementLineItem`](/api/billing-statement-line-items#billing-statement-line-item-resource) |
| `billing_statement_line_item.deleted` | `BillingStatementLineItemDeleted` | [`BillingStatementLineItem`](/api/billing-statement-line-items#billing-statement-line-item-resource) |

`WebhookReceived`, `WebhookProcessed` and `WebhookFailed` come from the package, not from PayRex; see [Catch-All & Lifecycle Events](#lifecycle-events).

::: info Where PayRex's event list differs from its API
- PayRex's event list names the capture event `payment_intent.awaiting_capture`, but its API only accepts `payment_intent.amount_capturable` when you create a webhook, which is the name the package uses.
- PayRex's event list leaves out `payment.refunded` and `cash_balance.funds_available`, but its API accepts both.
- In our test-mode check, a full refund sent `refund.created` but no `payment.refunded`. Listen for `RefundCreated` and `RefundUpdated` instead, as in [Refunds](/guide/refunds#webhook-events).
:::

## Further Reading

- [Production & Scaling](/guide/production-and-scaling) — Octane, payout reconciliation and stuck orders
- [Multi-Tenancy](/guide/multi-tenancy) — One PayRex account per tenant
- [Security & Troubleshooting](/guide/security-and-troubleshooting) — Tunnels for local webhooks, and errors outside webhooks
- [Testing](/guide/testing#testing-webhook-listeners) — Test your listeners with `postPayrexWebhook()` and `WebhookPayload`
