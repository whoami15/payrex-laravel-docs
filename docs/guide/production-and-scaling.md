---
title: Production & Scaling
description: Run PayRex for Laravel in production - Laravel Octane, queued listeners, a cache store for webhooks, payout reconciliation, and a command that finds stuck orders.
---

# Production & Scaling

[Going Live](/guide/going-live) lists what to set before your first real payment. This page covers what comes after: running under Octane, watching your webhooks, matching payouts to orders, and finding orders that never got their webhook.

## Laravel Octane {#laravel-octane}

The package works under Octane without extra setup. Octane keeps your app in memory between requests, so two things matter in your own code:

- **Use the client that `withSecretKey()` returns.** It returns a copy and leaves the shared client alone, so one tenant's key can't end up in another tenant's request. Don't keep the copy in a static property or a singleton of your own.
- **Call `VerifyWebhookSignature::resolveSecretUsing()` once, in `AppServiceProvider::boot()`.** The callback stays in memory for as long as the worker runs. It receives the current request, so it can look up the tenant each time, as in [Multi-Tenancy](/guide/multi-tenancy#per-tenant-webhooks).

## Webhooks in Production {#webhooks-in-production}

### Put Slow Listeners on a Queue

PayRex waits while your listeners run. Let a slow one implement `ShouldQueue`, so that PayRex gets its answer right away and Laravel retries only that listener when it fails. [Queued Listeners](/guide/webhook-delivery#queued-listeners) compares both kinds.

### Keep Handled Events in Their Own Cache Store {#isolate-the-deduplication-cache-store}

The package remembers handled events in a cache store. If a deploy clears that store, a repeated webhook runs your listeners again. [Cache Store for Handled Events](/guide/webhook-delivery#cache-store) shows how to add a store that deploys leave alone.

### Monitor Webhooks {#observe-webhook-health}

The package fires `WebhookProcessed` after each webhook your listeners handled, and `WebhookFailed` when a listener throws an exception. Listen for them to send counts and alerts to your monitoring tool; [Catch-All & Lifecycle Events](/guide/webhooks#lifecycle-events) has an example. A queued listener is a job like any other: when it fails for good, it is in `failed_jobs`, and in Horizon if you use it.

## Payout Reconciliation {#payout-reconciliation}

When PayRex transfers money to your bank account, it sends `payout.deposited` with the [`Payout`](/api/payout-transactions#payout-object). Its transactions are the payments, refunds and adjustments in that transfer, so you can record which orders were paid out. This listener makes one request per 100 transactions, so it runs on the [queue](/guide/webhook-delivery#queued-listeners):

```php
namespace App\Listeners;

use App\Models\Order;
use App\Models\PayoutRecord;
use Illuminate\Contracts\Queue\ShouldQueue;
use LegionHQ\LaravelPayrex\Events\PayoutDeposited;
use LegionHQ\LaravelPayrex\Facades\Payrex;

final class ReconcilePayout implements ShouldQueue
{
    public int $tries = 3;

    public int $backoff = 60;

    public function handle(PayoutDeposited $event): void
    {
        $payout = $event->data();

        $record = PayoutRecord::query()->firstOrCreate(
            ['payrex_payout_id' => $payout->id],
            ['net_amount' => $payout->netAmount],
        );

        $total = 0;
        $transactions = Payrex::payoutTransactions()->lazy($payout); // [!code focus:11]

        foreach ($transactions as $transaction) {
            $total += $transaction->netAmount ?? 0; // negative for refunds

            if ($transaction->isPayment()) {
                Order::query()
                    ->where('payment_id', $transaction->transactionId)
                    ->update(['payout_record_id' => $record->id]);
            }
        }

        if ($total !== $payout->netAmount) {
            report("Payout {$payout->id}: transactions total {$total}.");
        }
    }
}
```

If a request fails halfway, Laravel runs the listener again a minute later. That is safe: `firstOrCreate()` finds the same record, and the orders get the same value. Set `PAYREX_RETRIES=3` so that a single `429` or `5xx` doesn't make it start over.

## Finding Stuck Orders {#stuck-order-reconciliation}

An order can stay `pending` or `refunding` although PayRex finished its part, for example because your app was down for longer than the 3 days PayRex keeps retrying a webhook, or because a refund request timed out. A scheduled command can ask PayRex for the result.

It needs the payment intent's ID on every order. The [Elements](/guide/elements#step-1-create-a-payment-intent) controller saves it. With [Checkout Sessions](/guide/checkout-sessions-guide#step-1-create-a-checkout-session), save it next to the session's ID in `createSession()`:

```php
$order->update([
    'checkout_session_id' => $session->id,
    'payment_intent_id' => $session->paymentIntentId, // [!code focus]
]);
```

The command checks orders that haven't changed for 15 minutes. `rescue()` reports an exception and moves on to the next order:

```php
namespace App\Console\Commands;

use App\Models\Order;
use Illuminate\Console\Command;
use LegionHQ\LaravelPayrex\Facades\Payrex;

final class CheckStuckOrders extends Command
{
    protected $signature = 'orders:check-stuck';

    protected $description = 'Ask PayRex about orders that look stuck';

    public function handle(): int
    {
        Order::query()
            ->where('status', 'pending')
            ->whereNotNull('payment_intent_id')
            // Older orders were abandoned
            ->whereBetween('updated_at', [
                now()->subWeek(),
                now()->subMinutes(15),
            ])
            ->lazyById()
            ->each(fn (Order $order) => rescue(
                fn () => $this->checkPending($order),
            ));

        Order::query()
            ->where('status', 'refunding')
            ->where('updated_at', '<=', now()->subMinutes(15))
            ->lazyById()
            ->each(fn (Order $order) => rescue(
                fn () => $this->checkRefunding($order),
            ));

        return self::SUCCESS;
    }

    protected function checkPending(Order $order): void
    {
        $paymentIntent = Payrex::paymentIntents()
            ->retrieve($order->payment_intent_id);

        if (! $paymentIntent->isSucceeded()) {
            return;
        }

        if ($paymentIntent->amountReceived !== $order->total) {
            report("Order {$order->id}: paid amount differs.");

            return;
        }

        Order::query()
            ->whereKey($order->id)
            ->where('status', 'pending')
            ->update([
                'status' => 'paid',
                'payment_id' => $paymentIntent->latestPaymentId,
            ]);
    }

    protected function checkRefunding(Order $order): void
    {
        $payment = Payrex::payments()->retrieve($order->payment_id);

        if (! $payment->isFullyRefunded()) {
            report("Order {$order->id}: not refunded yet at PayRex.");

            return;
        }

        Order::query()
            ->whereKey($order->id)
            ->where('status', 'refunding')
            ->update(['status' => 'refunded']);
    }
}
```

Each query changes an order only while it is still in the status you checked, so the command and a late webhook can't undo each other. An order that stays `refunding` needs a person: the refund is still `pending`, it failed, or PayRex never received it. Set the order back to `paid` once you know there is no refund.

Run the command every hour:

```php
// routes/console.php
use Illuminate\Support\Facades\Schedule;

Schedule::command('orders:check-stuck')
    ->hourly()
    ->withoutOverlapping();
```

If you send a receipt or start a shipment when an order is paid, move that code to a method that your webhook listener and this command both call.

Subscriptions have the same problem with charges; [Charging on a Schedule](/guide/saved-payment-methods#charging-on-a-schedule) includes a check for them.

## Further Reading

- [Webhook Handling](/guide/webhooks) — Queued listeners, repeated deliveries and lifecycle events
- [Multi-Tenancy](/guide/multi-tenancy) — One PayRex account per tenant
- [Error Handling](/guide/error-handling) — Which errors are safe to retry
