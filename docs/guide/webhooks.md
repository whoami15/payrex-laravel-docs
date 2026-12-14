---
title: Webhook Handling
description: Receive PayRex webhooks in Laravel with signature verification, typed event classes, duplicate-delivery protection, a configurable route, and constructEvent() for custom handling.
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

If you cache your configuration in production (`php artisan config:cache`), run it again after changing `.env`.

### Receiving Webhooks on Your Computer

PayRex can only send webhooks to an address on the internet, not to `localhost`. A tunnel gives your local app a temporary public URL. Run one of [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/), [ngrok](https://ngrok.com) or [Expose](https://expose.dev), for example:

```bash
cloudflared tunnel --url http://localhost:8000
```

Then create a **test-mode** webhook endpoint in PayRex for the tunnel's URL plus `/payrex/webhook`, and put its secret in `.env`.

To try your listeners without PayRex at all, [`php artisan payrex:webhook-test`](/guide/artisan-commands#test-webhook-events) sends a fake event to them.

## What Happens When a Webhook Arrives

1. PayRex sends the webhook to your URL, with a signature in the `Payrex-Signature` header.
2. The package [checks the signature](#signature-verification) with your secret. A fake or tampered message gets a `403`.
3. If the event was already handled, PayRex gets a `200 OK` and your listeners don't run again (see [Repeated Deliveries](#duplicate-deliveries)).
4. The package fires `WebhookReceived` for every webhook, then the event for its type, such as `PaymentIntentSucceeded`. Your listeners run.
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

### Catch-All Event

`WebhookReceived` fires for every webhook, before the specific event. Use it to log all webhooks, or to handle a kind the package has no class for yet:

```php
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;
use LegionHQ\LaravelPayrex\Events\WebhookReceived;

Event::listen(function (WebhookReceived $event) { // [!code focus:7]
    Log::info('PayRex webhook', [
        'event_id' => $event->id(),
        'type' => $event->payload['type'] ?? null,
        'livemode' => $event->isLiveMode(),
    ]);
});
```

### Listener Classes

For more than a few lines, use a listener class in `app/Listeners`. This one fulfills an order:

```php
namespace App\Listeners;

use App\Models\Order;
use Illuminate\Support\Facades\DB;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

final class FulfillOrder
{
    public function handle(PaymentIntentSucceeded $event): void
    {
        $paymentIntent = $event->data();
        $orderId = $paymentIntent->metadata['order_id'] ?? null;

        $order = DB::transaction(function () use ($orderId, $paymentIntent): ?Order {
            // A second run waits here until the first one commits
            $order = Order::query()->lockForUpdate()->find($orderId);

            // Not one of your orders, or already fulfilled
            if ($order?->status !== 'pending') {
                return null;
            }

            if ($paymentIntent->amountReceived !== $order->total) {
                report("Order {$order->id}: paid amount differs.");

                return null;
            }

            $order->update([
                'status' => 'paid',
                'payment_id' => $paymentIntent->latestPaymentId,
            ]);

            return $order;
        });

        if ($order === null) {
            return;
        }

        // Only the run that marked the order paid gets here:
        // send the receipt, start the shipment...
    }
}
```

Before fulfilling, the listener checks three things:

- **The order is yours.** The payment intent's `metadata` carries the order ID you set when you created it.
- **It isn't fulfilled yet.** The package already skips [repeated deliveries](#duplicate-deliveries), but a queued job that is retried, or a webhook you resend from the dashboard, can still reach your listener twice, even at the same moment. `lockForUpdate()` makes the second run wait until the first commits, so it reads `paid` and stops. Reading the order without the lock, both runs could see `pending` and fulfill it twice.
- **The amount matches.** `amountReceived` is what PayRex actually charged. If the order changed after you created the payment intent, the two differ; flag it instead of shipping.

The receipt and the shipment come after the transaction: they run once, and only after the order is saved as paid. The listener also keeps the payment's ID, which a [refund](/guide/refunds) needs. For a listener that only updates the order, one conditional query does the same without a transaction, as in [Getting Started](/guide/getting-started#confirming-the-payment-with-a-webhook).

Laravel registers listeners in `app/Listeners` by the type of their `handle()` argument (`php artisan event:list` shows them).

::: warning Register each listener once
Don't also register a discovered listener with `Event::listen()`, or it runs twice for every webhook.
:::

### Queued Listeners

If a listener does slow work, such as sending emails or calling other APIs, let Laravel's [queue](https://laravel.com/docs/queues) run it in the background by implementing `ShouldQueue`:

```php
use Illuminate\Contracts\Queue\ShouldQueue;

final class FulfillOrder implements ShouldQueue // [!code focus]
{
    // ...
}
```

::: warning A failed job is not redelivered
PayRex counts the webhook as delivered as soon as the job is queued, so it won't send it again if the job fails later. Let the queue retry it (`$tries`) and handle the final failure in a `failed()` method. A retry is harmless when the listener checks the order under a lock, as [`FulfillOrder`](#listener-classes) does.
:::

## Repeated Deliveries {#duplicate-deliveries}

When PayRex doesn't get a quick `200 OK` back, it sends the same event again later, so one event can arrive more than once. Without protection, a customer's order could be fulfilled twice. The package remembers the ID of every event it has handled for four days, answers a repeat with `200 OK`, and doesn't run your listeners again.

An event counts as handled only once your listeners have finished:

- If a listener throws an exception, the event isn't marked as handled, so PayRex's next attempt runs your listeners normally.
- While your listeners are still running, the event is marked as being handled for five minutes. A repeat that arrives in that time gets a `409`, which tells PayRex to try again later.
- If the process stops before your listeners finish (a timeout, a deploy), that mark expires and PayRex's next attempt runs your listeners. Because of this, a listener that had partly run can run again, so [check that the order isn't fulfilled yet](#listener-classes).

The handled IDs live in your [cache](https://laravel.com/docs/cache). In production use a cache that all your servers share, such as `redis` or `database`. The `array` cache forgets everything after each request, so repeats would get through.

This is on by default. To turn it off:

```ini
PAYREX_WEBHOOK_DEDUPLICATE=false
```

## Retries from PayRex

If your app doesn't answer with `200 OK` (because it's down, or a listener threw an exception), PayRex tries again for up to **3 days**, waiting longer between attempts. Disabling or deleting the webhook endpoint in PayRex stops those retries, unless you re-enable it before the next attempt.

## Signature Verification

Anyone can send a request to your webhook URL, so the package only accepts messages signed with your endpoint's secret. PayRex puts the signature in a header that looks like this:

```
t={timestamp},te={test_signature},li={live_signature}
```

When a check fails, PayRex receives one of these responses:

| Situation | Response | Message |
|---|---|---|
| No `Payrex-Signature` header | `403` | `Missing Payrex-Signature header.` |
| Header can't be parsed | `403` | `Unable to parse Payrex-Signature header.` |
| Signature doesn't match | `403` | `Webhook signature does not match the expected signature.` |
| Signature older than 300 seconds | `403` | `Webhook timestamp is outside the tolerance zone.` |
| `PAYREX_WEBHOOK_SECRET` is empty | `500`, reported | `Webhook secret is not configured.` |

A missing secret is a mistake in your setup, so it shows up in your logs as a `WebhookVerificationException`; PayRex keeps retrying until you fix it. Getting a `403` on every webhook? See [Troubleshooting](#troubleshooting).

### Signature Age

Each webhook carries the time it was signed. The package rejects signatures older than 300 seconds, so someone who copies a real webhook can't send it to you again later. You rarely need to change this; if your server clock is off, raise it:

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

Sometimes the webhook URL has to live inside one of your own route groups, for example under a tenant's subdomain. Then turn the built-in URL off with `PAYREX_WEBHOOK_ENABLED=false` (it is on whenever a secret is set) and add the route yourself, pointing it at the package's controller and signature check:

```php
// routes/web.php
use Illuminate\Foundation\Http\Middleware\ValidateCsrfToken;
use Illuminate\Support\Facades\Route;
use LegionHQ\LaravelPayrex\Http\Controllers\WebhookController;
use LegionHQ\LaravelPayrex\Middleware\VerifyWebhookSignature;

Route::domain('{tenant}.example.com')->group(function () {
    Route::post('payrex/webhook', WebhookController::class) // [!code focus:3]
        ->middleware(VerifyWebhookSignature::class)
        ->withoutMiddleware(ValidateCsrfToken::class)
        ->name('payrex.webhook');
});
```

It works exactly like the built-in URL, duplicate handling included. The `withoutMiddleware()` line matters: routes in `routes/web.php` reject POST requests without a CSRF token, and PayRex can't send one.

### A Webhook Secret per Tenant {#secret-per-tenant}

If each tenant of your app has its own PayRex account, each has its own webhook secret. Tell the package how to find the secret for a request, and the signature check and duplicate guard work per tenant:

```php
use App\Models\Tenant;
use Illuminate\Http\Request;
use LegionHQ\LaravelPayrex\Middleware\VerifyWebhookSignature;

// AppServiceProvider::boot()
VerifyWebhookSignature::resolveSecretUsing( // [!code focus:5]
    fn (Request $request): ?string => Tenant::query()
        ->where('slug', $request->route('tenant'))
        ->value('payrex_webhook_secret'),
);
```

The callback runs for every webhook request and returns that tenant's `whsk_…` secret. When it returns `null`, because no tenant matches the request, the request is refused with a `403`. An empty string means a tenant without a secret and is treated like a missing `PAYREX_WEBHOOK_SECRET`: a reported `500`. Here the tenant comes from the URL, so the route sits in your tenant route group, as in [Defining the Route Yourself](#defining-the-route-yourself).

## Handling Webhooks in Your Own Controller {#construct-event}

Most apps never need this. Use it when you want full control over the request and the response. `Payrex::constructEvent()` checks the signature with your configured secret, or one you pass as `secret`, and returns the event:

```php
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use LegionHQ\LaravelPayrex\Events\PayrexEvent;
use LegionHQ\LaravelPayrex\Exceptions\WebhookVerificationException;
use LegionHQ\LaravelPayrex\Facades\Payrex;

// Route::post('payrex/webhook', PayrexWebhookController::class);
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

        PayrexEvent::dispatchWebhook($event->payload); // [!code focus]

        return response('Webhook handled');
    }
}
```

- `secret` and `tolerance` default to `PAYREX_WEBHOOK_SECRET` and `PAYREX_WEBHOOK_TOLERANCE`.
- `PayrexEvent::dispatchWebhook()` fires the same events as the built-in URL, so your listeners run as usual. Or handle the event inline: `if ($event instanceof PaymentIntentSucceeded) { ... }`.
- An empty `PAYREX_WEBHOOK_SECRET` also throws `WebhookVerificationException` (`Webhook secret is not configured.`), so this controller answers every delivery with a 403 until you set it. The built-in URL treats it as a server error and reports it.
- Set `PAYREX_WEBHOOK_ENABLED=false`, so the built-in URL doesn't answer as well.
- Pass the raw body (`$request->getContent()`): the signature covers the exact bytes PayRex sent.
- In `routes/web.php`, exclude the route from CSRF protection, as in [Defining the Route Yourself](#defining-the-route-yourself).

### Duplicates in a Custom Controller

`constructEvent()` doesn't skip repeated events. Claim the event ID yourself for a few minutes while you handle it, release it if handling fails, and mark it as handled only at the end. Marking it as handled up front would lose the event if the process stopped halfway:

```php
use Illuminate\Support\Facades\Cache;
use LegionHQ\LaravelPayrex\Events\PayrexEvent;
use Throwable;

$key = "payrex:webhook:{$event->id()}";

if (! Cache::add($key, 'processing', now()->addMinutes(5))) { // [!code focus:5]
    return Cache::get($key) === 'handled'
        ? response('Webhook already handled')
        : response('Webhook is still being handled', 409);
}

try {
    PayrexEvent::dispatchWebhook($event->payload);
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
| PayRex gets `403` for every webhook | The secret belongs to another endpoint, or to test mode instead of live (or the reverse). Copy the right one, and run `php artisan config:cache` again if you cache your configuration |
| PayRex gets `500`, and your log says `Webhook secret is not configured.` | `PAYREX_WEBHOOK_SECRET` is empty |
| PayRex gets `419` | Your own route in `routes/web.php` is missing the [CSRF exception](#defining-the-route-yourself) |
| PayRex gets `409` now and then | A repeat arrived while your listeners were still handling the first delivery; PayRex tries again later (see [Repeated Deliveries](#duplicate-deliveries)) |
| Your listener runs twice | It's in `app/Listeners` (so Laravel finds it on its own) and also registered with `Event::listen()`; remove the `Event::listen()` |

## Event Methods

Every event class extends `PayrexEvent`:

| Method | Returns | Description |
|---|---|---|
| `data()` | the event's data class | The resource: `PaymentIntentSucceeded::data()` returns a `PaymentIntent` |
| `id()` | `?string` | The event ID (`evt_…`) |
| `eventType()` | `?WebhookEventType` | The event type as an enum; `null` for a type the package doesn't know |
| `previousAttributes()` | `array` | The changed fields' values before the event; `[]` when there are none |
| `createdAt()` | `?CarbonImmutable` | When PayRex created the event, in UTC |
| `isLiveMode()` | `bool` | `false` for test-mode events |
| `$payload` | `array` | The raw webhook payload |

[Webhook Payloads](/guide/webhook-payloads) shows a real payload for each event type.

## Event Classes

All classes are in the `LegionHQ\LaravelPayrex\Events` namespace.

| PayRex event | Class | `data()` |
|---|---|---|
| `payment_intent.succeeded` | `PaymentIntentSucceeded` | `PaymentIntent` |
| `payment_intent.amount_capturable` | `PaymentIntentAmountCapturable` | `PaymentIntent` |
| `payment.refunded` | `PaymentRefunded` | `Payment` |
| `setup_intent.succeeded` | `SetupIntentSucceeded` — a payment method was [saved](/guide/saved-payment-methods) | `SetupIntent` |
| `checkout_session.expired` | `CheckoutSessionExpired` | `CheckoutSession` |
| `refund.created` | `RefundCreated` | `Refund` |
| `refund.updated` | `RefundUpdated` — holds the refund's final status | `Refund` |
| `payout.created` | `PayoutCreated` — created, not yet deposited | `Payout` |
| `payout.deposited` | `PayoutDeposited` | `Payout` |
| `cash_balance.funds_available` | `CashBalanceFundsAvailable` | `PayrexObject` (generic) |
| `billing_statement.created` | `BillingStatementCreated` | `BillingStatement` |
| `billing_statement.updated` | `BillingStatementUpdated` | `BillingStatement` |
| `billing_statement.deleted` | `BillingStatementDeleted` | `BillingStatement` |
| `billing_statement.finalized` | `BillingStatementFinalized` | `BillingStatement` |
| `billing_statement.sent` | `BillingStatementSent` | `BillingStatement` |
| `billing_statement.marked_uncollectible` | `BillingStatementMarkedUncollectible` | `BillingStatement` |
| `billing_statement.voided` | `BillingStatementVoided` | `BillingStatement` |
| `billing_statement.paid` | `BillingStatementPaid` | `BillingStatement` |
| `billing_statement.will_be_due` | `BillingStatementWillBeDue` — 5 days before the due date | `BillingStatement` |
| `billing_statement.overdue` | `BillingStatementOverdue` — 5 days after the due date | `BillingStatement` |
| `billing_statement_line_item.created` | `BillingStatementLineItemCreated` | `BillingStatementLineItem` |
| `billing_statement_line_item.updated` | `BillingStatementLineItemUpdated` | `BillingStatementLineItem` |
| `billing_statement_line_item.deleted` | `BillingStatementLineItemDeleted` | `BillingStatementLineItem` |

::: info Where PayRex's event list differs from its API
- PayRex's event list names the capture event `payment_intent.awaiting_capture`, but its API only accepts `payment_intent.amount_capturable` when you create a webhook, which is the name the package uses.
- In a test-mode check, a full refund sent `refund.created` but no `payment.refunded`. Listen for `RefundCreated` if you need a dependable signal.
:::

## Further Reading

- [Testing](/guide/testing#testing-webhook-listeners) — Test your listeners with `WebhookPayload`
