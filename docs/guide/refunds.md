---
title: Refunds
description: Refund a payment in full or in part to the customer's original payment method with PayRex in Laravel.
---

# Refunds

A refund returns money from a payment to the customer's original payment method. You need the payment's ID (`pay_…`), which the payment intent holds in `latestPaymentId`. Keep it on your order when you mark the order paid, as the listener in [Getting Started](/guide/getting-started#confirming-the-payment-with-a-webhook) does with a `payment_id` column. If you kept only the payment intent's ID, `Payrex::paymentIntents()->retrieve($id)->latestPaymentId` gives you the payment's.

::: warning QR Ph payments can't be refunded
PayRex rejects refunds for `qrph` payments. Return that money outside PayRex.
:::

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
```

Refund the payment's full `amount`, or less. Several partial refunds can follow one another as long as their total stays within the payment amount. The payment's `amountRefunded` holds the running total, and `refunded` becomes `true` after the first refund.

`reason` takes a [`RefundReason`](/api/refunds#available-reasons) case, such as `RequestedByCustomer`, `Fraudulent` or `Others`.

## Refunding Only Once

A refund is sent once and never retried, and PayRex has no idempotency keys, so two clicks on your refund button send two refunds. Claim the order before you call PayRex, with a query that only one request can win:

```php
use App\Models\Order;
use LegionHQ\LaravelPayrex\Enums\RefundReason;
use LegionHQ\LaravelPayrex\Exceptions\PayrexApiException;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$claimed = Order::query()
    ->whereKey($order->id)
    ->where('status', 'paid')
    ->update(['status' => 'refunding']);

if ($claimed === 0) {
    return back()->with('error', 'This order is already being refunded.');
}

try {
    $refund = Payrex::refunds()->create(
        paymentId: $order->payment_id,
        amount: $order->total,
        reason: RefundReason::RequestedByCustomer,
    );
} catch (PayrexApiException $exception) {
    // PayRex refused the refund, so nothing was refunded: release the claim.
    // A query, because $order in memory still says paid and update() would skip it.
    Order::query()->whereKey($order->id)->update(['status' => 'paid']);

    throw $exception;
}

$order->update(['status' => 'refunded', 'refund_id' => $refund->id]);
```

Any other failure, such as an [`ApiConnectionException`](/guide/error-handling#connection-failures), leaves the order `refunding`: PayRex may have refunded it before the connection dropped. Check the payment's `amountRefunded` before you try again.

## Refund Status

| Status | Meaning |
|---|---|
| `succeeded` | The money is back with the customer |
| `pending` | PayRex is still processing it, common for non-card methods |
| `failed` | The refund didn't go through, for example because the payment method is no longer valid |

## Webhook Events

| Event | When |
|---|---|
| `refund.created` | A refund is created |
| `refund.updated` | Its status changes; this event carries the final status |
| `payment.refunded` | The payment was partly or fully refunded (`data()` is the `Payment`). PayRex didn't send it in a test-mode check, so rely on the refund events |

```php
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Enums\RefundStatus;
use LegionHQ\LaravelPayrex\Events\RefundUpdated;

Event::listen(function (RefundUpdated $event) { // [!code focus:7]
    $refund = $event->data();

    if ($refund->status === RefundStatus::Failed) {
        // Tell your support team
    }
});
```

## Updating a Refund

Only a refund's `metadata` can change:

```php
$refund = Payrex::refunds()->update(
    're_xxxxx',
    metadata: ['ticket_id' => 'SUP-001'],
);
```

## Further Reading

- [Supported Payment Methods](/guide/payment-methods#available-methods) — Which methods support refunds
- [Webhook Handling](/guide/webhooks) — Listen for refund events
