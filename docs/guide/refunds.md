---
title: Refunds
description: Refund a payment in full or in part to the customer's original payment method with PayRex in Laravel.
---

# Refunds

A refund returns money from a payment to the customer's original payment method. You need the payment's ID (`pay_…`), which the payment intent holds in `latestPaymentId`. Keep it on your order when you mark the order paid, as the listener in [Getting Started](/guide/getting-started#confirming-the-payment-with-a-webhook) does with a `payment_id` column. If you kept only the payment intent's ID, `Payrex::paymentIntents()->retrieve($id)->latestPaymentId` gives you the payment's.

Three PayRex rules to know before you build a refund button:

- **QR Ph payments can't be refunded.** Return that money outside PayRex. [Supported Payment Methods](/guide/payment-methods#available-methods) lists what PayRex documents for each method.
- **Refunds come out of your available balance.** Your pending balance doesn't count, so a refund can be refused although the payment succeeded.
- **You don't get the transaction fee back.** PayRex keeps the fee of the original payment.

## Creating a Refund

A refund needs the payment ID, an amount in centavos and a reason:

```php
use LegionHQ\LaravelPayrex\Enums\RefundReason;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$refund = Payrex::refunds()->create( // [!code focus:6]
    paymentId: $order->payment_id,
    amount: 5000, // ₱50.00
    reason: RefundReason::ProductWasDamaged,
    remarks: 'Arrived with a cracked screen.',
);

$refund->isSucceeded(); // true when the refund went through right away
$refund->isPending();   // true when PayRex is still processing it
```

`reason` takes a [`RefundReason`](/api/refunds#available-reasons) case, such as `RequestedByCustomer`, `Fraudulent` or `Others`.

You can refund a payment in several parts, as long as the total stays within the payment's amount. To refund everything that is left, use [`full()`](/api/refunds#full-refund):

```php
$refund = Payrex::refunds()->full(
    $order->payment_id,
    reason: RefundReason::RequestedByCustomer,
);
```

`full()` retrieves the payment first and throws an [`InvalidStateException`](/guide/error-handling#invalid-state) when nothing is left to refund.

To see how much of a payment was refunded, retrieve it. PayRex sets its `refunded` field to `true` after a partial refund too, so use these methods instead:

```php
$payment = Payrex::payments()->retrieve($order->payment_id);

$payment->isFullyRefunded();     // false
$payment->isPartiallyRefunded(); // true
$payment->refundableAmount();    // 94900
```

## Preventing Double Refunds {#refunding-safely-pending-vs-succeeded}

PayRex has no idempotency keys, so two clicks on your refund button can send two refunds. Move the order from `paid` to `refunding` in one query before you call PayRex; only one of the two requests can do that:

```php
use App\Models\Order;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Gate;
use LegionHQ\LaravelPayrex\Enums\RefundReason;
use LegionHQ\LaravelPayrex\Exceptions\PayrexApiException;
use LegionHQ\LaravelPayrex\Facades\Payrex;

public function store(Order $order): RedirectResponse
{
    Gate::authorize('refund', $order); // your OrderPolicy: who may refund

    $claimed = Order::query() // [!code focus:4]
        ->whereKey($order->id)
        ->where('status', 'paid')
        ->update(['status' => 'refunding']);

    if ($claimed === 0) {
        return back()
            ->with('error', 'This order is refunded or being refunded.');
    }

    try {
        $refund = Payrex::refunds()->create(
            paymentId: $order->payment_id,
            amount: $order->total, // in centavos
            reason: RefundReason::RequestedByCustomer,
        );
    } catch (PayrexApiException $exception) {
        // PayRex refused it, so the order can be refunded later
        if ($exception->isClientError() && ! $exception->isRetryable()) {
            $this->leaveRefunding($order, 'paid');
        }

        throw $exception;
    }

    if ($refund->isSucceeded()) {
        $this->leaveRefunding($order, 'refunded');
    }

    if ($refund->isFailed()) {
        $this->leaveRefunding($order, 'paid');
    }

    return back()->with('success', 'The refund was sent to PayRex.');
}

protected function leaveRefunding(Order $order, string $status): void
{
    Order::query()
        ->whereKey($order->id)
        ->where('status', 'refunding')
        ->update(['status' => $status]);
}
```

The order stays `refunding` in two cases:

- **The refund is `pending`.** The [webhook](#webhook-events) brings the result.
- **You don't know whether PayRex received the request**, after a timeout, a `5xx` or an [`ApiConnectionException`](/guide/error-handling#connection-failures). The refund may exist, so don't send it again. The webhook settles the order if it does; otherwise check the payment in the PayRex dashboard, or let a [scheduled command](/guide/production-and-scaling#stuck-order-reconciliation) find these orders.

## Refund Status

| Status | Helper | Meaning |
|---|---|---|
| `succeeded` | `$refund->isSucceeded()` | PayRex sent the money back. When the customer sees it depends on their bank or wallet |
| `pending` | `$refund->isPending()` | PayRex is still processing it |
| `failed` | `$refund->isFailed()` | The refund didn't go through |

## Webhook Events

| Event | When |
|---|---|
| `refund.created` | A refund was created. It can be `succeeded` already, as a card refund was in our test-mode check |
| `refund.updated` | The refund changed, for example from `pending` to `succeeded` or `failed` |
| `payment.refunded` | The payment was partly or fully refunded (`data()` is the `Payment`). PayRex didn't send it in our test-mode check, so rely on the two refund events |

Subscribe your webhook endpoint to both refund events and handle them with one listener. With `refund.updated` alone you miss refunds that succeed right away, such as one that a colleague makes in the PayRex dashboard:

```php
namespace App\Listeners;

use App\Models\Order;
use LegionHQ\LaravelPayrex\Events\RefundCreated;
use LegionHQ\LaravelPayrex\Events\RefundUpdated;
use LegionHQ\LaravelPayrex\Facades\Payrex;

final class UpdateRefundedOrder
{
    public function handle(RefundCreated|RefundUpdated $event): void // [!code focus]
    {
        $refund = $event->data();

        if ($refund->paymentId === null || $refund->isPending()) {
            return;
        }

        if ($refund->isFailed()) {
            Order::query()
                ->where('payment_id', $refund->paymentId)
                ->where('status', 'refunding')
                ->update(['status' => 'paid']);

            return;
        }

        // The payment knows the total of all its refunds
        $payment = Payrex::payments()->retrieve($refund->paymentId);

        if (! $payment->isFullyRefunded()) {
            return;
        }

        Order::query()
            ->where('payment_id', $payment->id)
            ->whereIn('status', ['paid', 'refunding'])
            ->update(['status' => 'refunded']);
    }
}
```

The listener finds the order by `payment_id`, because a refund made in the dashboard doesn't carry your metadata. After a partial refund the order stays `paid`; add a column for `$payment->amountRefunded` if you need to show it.

## Updating a Refund

Only a refund's `metadata` can change:

```php
$refund = Payrex::refunds()->update(
    're_xxxxx',
    metadata: ['ticket_id' => 'SUP-001'],
);
```

## Further Reading

- [Refunds API](/api/refunds) — Every parameter, property and helper
- [Supported Payment Methods](/guide/payment-methods#available-methods) — Which methods support refunds
- [Webhook Handling](/guide/webhooks) — Setup, retries and repeated deliveries
