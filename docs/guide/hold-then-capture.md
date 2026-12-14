---
title: Hold then Capture
description: Authorize card payments first and capture the funds later with PayRex hold-then-capture in Laravel.
---

# Hold then Capture

Normally a card is charged the moment the customer pays. With **hold then capture**, the card is only **authorized**: the bank reserves the money on the customer's card, but you don't receive it yet. Later you **capture** the payment (take the money), in full or in part, or **cancel** it to give the reserved money back.

::: info Cards only
Only card payments can be held. If the intent also allows other methods, those are captured as usual.
:::

## When to Hold a Payment

- **Online stores**: authorize at checkout, capture when the order ships.
- **Hotels and rentals**: hold the estimate at booking, capture the final amount after the stay.
- **Marketplaces**: authorize the buyer, capture once the seller accepts.
- **Pre-orders**: hold at order time, capture when the item is available.

If you don't need to wait, keep the default automatic capture.

## Steps to Hold and Capture

1. **Create the payment** with `capture_type` set to `manual` (or `->manualCapture()` on the fluent builders).
2. **Mark the order authorized.** When the customer authorizes, the intent becomes `awaiting_capture` and PayRex sends `payment_intent.amount_capturable`.
3. **Capture or cancel** within 7 days.
4. **Mark the order paid.** After a capture, the intent becomes `succeeded` and PayRex sends `payment_intent.succeeded`.

::: warning Capture within 7 days
An authorization expires after **7 days**. If you don't capture before the intent's `captureBeforeAt`, the money goes back to the customer.
:::

## Step 1: Create the Payment

::: code-group

```php [Fluent Builders]
use LegionHQ\LaravelPayrex\Facades\Payrex;

// Payment Intent + Elements
$paymentIntent = Payrex::paymentIntent($order->total) // in centavos
    ->paymentMethods(['card'])
    ->manualCapture() // [!code focus]
    ->metadata(['order_id' => $order->id])
    ->create();

// Or Checkout Session
return Payrex::checkout()
    ->item("Order #{$order->id}", $order->total)
    ->paymentMethods(['card'])
    ->manualCapture() // [!code focus]
    ->successUrl(route('checkout.success'))
    ->cancelUrl(route('checkout.cancel'))
    ->metadata(['order_id' => $order->id])
    ->redirect();
```

```php [Payment Intent + Elements]
use LegionHQ\LaravelPayrex\Enums\CaptureType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create( // [!code focus:8]
    amount: $order->total, // in centavos
    paymentMethods: ['card'],
    paymentMethodOptions: [
        'card' => ['capture_type' => CaptureType::Manual],
    ],
    metadata: ['order_id' => $order->id],
);

return ['client_secret' => $paymentIntent->clientSecret];
```

```php [Checkout Session]
use LegionHQ\LaravelPayrex\Enums\CaptureType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$session = Payrex::checkoutSessions()->create(
    lineItems: [
        [
            'name' => "Order #{$order->id}",
            'amount' => $order->total, // in centavos
            'quantity' => 1,
        ],
    ],
    paymentMethods: ['card'],
    paymentMethodOptions: [ // [!code focus:3]
        'card' => ['capture_type' => CaptureType::Manual],
    ],
    successUrl: route('checkout.success'),
    cancelUrl: route('checkout.cancel'),
    metadata: ['order_id' => $order->id],
);

return $session->redirect();
```

:::

The customer sees a normal payment page; nothing on it says the money is only held.

These examples create a new payment every time they run. In your app, add the capture option to the controller in [Checkout Sessions](/guide/checkout-sessions-guide#step-1-create-a-checkout-session) or [Elements](/guide/elements#step-1-create-a-payment-intent), so an order can't be held twice.

## Step 2: Detect the Authorization

When the customer authorizes, the intent's `status` becomes `awaiting_capture` and `amountCapturable` holds the authorized amount.

### From the Webhook (Recommended)

Subscribe your webhook endpoint to `payment_intent.amount_capturable` and `payment_intent.succeeded`, then move the order from `pending` to `authorized`:

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentAmountCapturable;

Event::listen(function (PaymentIntentAmountCapturable $event) { // [!code focus:13]
    $paymentIntent = $event->data();

    Order::query()
        ->whereKey($paymentIntent->metadata('order_id'))
        ->where('status', 'pending')
        ->where('total', $paymentIntent->amountCapturable)
        ->update([
            'status' => 'authorized',
            'payment_intent_id' => $paymentIntent->id,
            'capture_before' => $paymentIntent->captureBeforeAt,
        ]);
});
```

The two `where()` checks make a repeated webhook, or one with another amount than the order's total, change nothing. The order needs two nullable columns: `payment_intent_id`, which you capture with, and `capture_before`, the deadline.

### By Retrieving the Intent

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->retrieve('pi_xxxxx');

$paymentIntent->isAwaitingCapture(); // true
$paymentIntent->amountCapturable;    // 10000
$paymentIntent->captureBeforeAt;     // the deadline, in 7 days
```

## Step 3: Capture or Cancel

Capture an order once it is `authorized`, for example from the admin action that ships it:

::: code-group

```php [Capture in full]
// Retrieves the intent, then captures its whole amountCapturable
Payrex::paymentIntents()->capture($order->payment_intent_id); // [!code focus]
```

```php [Capture a part]
// ₱50.00; the rest of the hold is released
Payrex::paymentIntents()->capture($order->payment_intent_id, amount: 5000); // [!code focus]
```

```php [Cancel]
// Releases the whole hold
Payrex::paymentIntents()->cancel($order->payment_intent_id); // [!code focus:2]
$order->update(['status' => 'canceled']);
```

:::

Without an `amount:`, `capture()` throws an [`InvalidStateException`](/guide/error-handling#invalid-state) when there is nothing to capture, for example because the intent was captured before. PayRex has no webhook for a canceled intent, so update the order yourself after `cancel()`.

::: warning One capture per intent
You can capture an intent only once. After a partial capture, the rest of the hold is released and can't be captured later.
:::

To avoid losing a payment, look for holds that expire soon, for example in a daily scheduled task:

```php
use App\Models\Order;

$expiringOrders = Order::query()
    ->where('status', 'authorized')
    ->where('capture_before', '<=', now()->addDay())
    ->get();
```

## Step 4: Mark the Order Paid {#mark-the-order-paid}

A capture sends `payment_intent.succeeded`. The listener from [Getting Started](/guide/getting-started#confirming-the-payment-with-a-webhook) looks for `pending` orders, so a held order, which is `authorized` by now, needs its own:

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

Event::listen(function (PaymentIntentSucceeded $event) { // [!code focus:12]
    $paymentIntent = $event->data();

    Order::query()
        ->whereKey($paymentIntent->metadata('order_id'))
        ->where('status', 'authorized')
        ->update([
            'status' => 'paid',
            'amount_paid' => $paymentIntent->amountReceived,
            'payment_id' => $paymentIntent->latestPaymentId,
        ]);
});
```

`amountReceived` is what you captured, which is less than the order's total after a partial capture, so keep it in a column of its own. Both listeners can run side by side: each changes only orders in its own status. Register this one first. The other one reports a payment that no order has, and by then this order has it.

## Statuses of a Held Payment

<HeldPaymentStatuses />

| Status | Meaning |
|---|---|
| `awaiting_payment_method` | Created, waiting for the customer |
| `awaiting_next_action` | The customer is authenticating |
| `awaiting_capture` | Authorized and held; capture before `captureBeforeAt` |
| `succeeded` | Captured |
| `canceled` | Canceled with `cancel()` |

PayRex allows `cancel()` only while the intent is `awaiting_payment_method` or `awaiting_capture`.

## Further Reading

- [Payment Intents API](/api/payment-intents#capture-a-payment-intent) — `capture()` and `cancel()` in detail
- [Checkout Sessions](/guide/checkout-sessions-guide) — The hosted page also supports holds
- [Webhook Handling](/guide/webhooks) — Setup, retries and repeated deliveries
- [Test Cards](/guide/test-cards) — Card numbers for test mode
