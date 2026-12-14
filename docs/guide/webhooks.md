---
title: Webhook Handling
description: Receive PayRex webhooks in Laravel - create the endpoint, listen for typed events, mark orders paid, and find out why a webhook doesn't arrive.
movedAnchors:
  /guide/webhook-delivery:
    - queued-listeners
    - duplicate-deliveries
    - cache-store
    - retries-from-payrex
  /guide/webhook-routes:
    - signature-verification
    - secret-rotation
    - signature-age
    - customizing-the-webhook-route
    - changing-the-webhook-url
    - adding-middleware
    - defining-the-route-yourself
    - secret-per-tenant
    - construct-event
    - duplicates-in-a-custom-controller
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

   Your app now accepts webhooks at `/payrex/webhook`. The package adds that URL itself.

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
2. The package [checks the signature](/guide/webhook-routes#signature-verification) with your secret (or secrets during rotation). A fake or tampered message gets a `403`.
3. If the event was already handled, PayRex gets a `200 OK` and your listeners don't run again (see [Repeated Deliveries](/guide/webhook-delivery#duplicate-deliveries)).
4. The package fires the event for the webhook's type, such as `PaymentIntentSucceeded`, and your listeners run. A queue worker runs the [queued ones](/guide/webhook-delivery#queued-listeners) later.
5. PayRex gets a `200 OK`. If a listener throws an exception, PayRex gets an error instead and [sends the webhook again later](/guide/webhook-delivery#retries-from-payrex).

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
| `WebhookProcessed` | After your listeners finished; [queued ones](/guide/webhook-delivery#queued-listeners) may still have to run | None |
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

## Troubleshooting

| What you see | Why, and the fix |
|---|---|
| PayRex gets `404 Not Found` | The webhook URL is off (`PAYREX_WEBHOOK_ENABLED=false`), the address differs from the one in PayRex, or an old route cache is in the way (`php artisan route:clear`) |
| PayRex gets `403` for every webhook | The secret belongs to another endpoint, or to test mode instead of live (or the reverse), or your server's clock is off by more than 5 minutes. Copy the right secret and re-run `php artisan config:cache`. Laravel doesn't log a `403`, so look for it in your web server's access log |
| PayRex gets `500`, and your log says `PayRex webhook secret is empty.` | `PAYREX_WEBHOOK_SECRET` is empty, or you cached the configuration before you set it. Run `php artisan config:cache` again |
| PayRex gets `419` | Your own route is in `routes/web.php`, where Laravel expects a CSRF token. [Move it to `routes/webhooks.php`](/guide/webhook-routes#defining-the-route-yourself) |
| PayRex gets `409` now and then | A repeat arrived while your listeners were still handling the first delivery; PayRex tries again later (see [Repeated Deliveries](/guide/webhook-delivery#duplicate-deliveries)) |
| You resend a webhook from the dashboard, PayRex gets `200 OK`, but your listener doesn't run | The event was handled in the last 4 days (see [Repeated Deliveries](/guide/webhook-delivery#duplicate-deliveries)). Run a failed [queued listener](/guide/webhook-delivery#queued-listeners) again with `php artisan queue:retry` |
| Your listener runs twice | It's in `app/Listeners` (so Laravel finds it on its own) and also registered with `Event::listen()`; remove the `Event::listen()`. `php artisan event:list` shows both |

## Further Reading

- [Queues and Retries](/guide/webhook-delivery) — Slow listeners, and webhooks that arrive more than once
- [Signatures and Routes](/guide/webhook-routes) — Change the secret, the URL or the middleware, or write your own controller
- [Webhook Payloads](/guide/webhook-payloads) — What PayRex sends for each event, with a listener
- [Testing](/guide/testing#testing-webhook-listeners) — Test your listeners with `postPayrexWebhook()` and `WebhookPayload`
