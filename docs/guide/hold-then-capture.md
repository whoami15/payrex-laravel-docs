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

- **Online stores** — Authorize at checkout, capture when the order ships.
- **Hotels and rentals** — Hold the estimate at booking, capture the final amount after the stay.
- **Marketplaces** — Authorize the buyer, capture once the seller accepts.
- **Pre-orders** — Hold at order time, capture when the item is available.

If you don't need to wait, keep the default automatic capture.

## Steps to Hold and Capture

1. **Create the payment** with `capture_type` set to `manual`.
2. **Detect the authorization.** When the customer authorizes, the intent becomes `awaiting_capture` and PayRex sends `payment_intent.amount_capturable`.
3. **Capture or cancel** within 7 days. A captured intent becomes `succeeded`; `cancel()` releases the hold.

::: warning Capture within 7 days
An authorization expires after **7 days**. Capture before the intent's `captureBeforeAt`, or the authorization lapses and the held funds go back to the customer.
:::

## Step 1: Create the Payment

::: code-group

```php [Payment Intent + Elements]
use LegionHQ\LaravelPayrex\Enums\CaptureType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create( // [!code focus:7]
    amount: 10000, // ₱100.00
    paymentMethods: ['card'],
    paymentMethodOptions: [
        'card' => ['capture_type' => CaptureType::Manual],
    ],
);

return ['client_secret' => $paymentIntent->clientSecret];
```

```php [Checkout Session]
use LegionHQ\LaravelPayrex\Enums\CaptureType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$session = Payrex::checkoutSessions()->create(
    lineItems: [
        ['name' => 'Widget', 'amount' => 10000, 'quantity' => 1],
    ],
    paymentMethods: ['card'],
    paymentMethodOptions: [ // [!code focus:3]
        'card' => ['capture_type' => CaptureType::Manual],
    ],
    successUrl: route('checkout.success'),
    cancelUrl: route('checkout.cancel'),
);

return $session->redirect();
```

:::

The customer sees a normal payment; the hold happens behind the scenes.

## Step 2: Detect the Authorization

When the customer authorizes, the intent's `status` becomes `awaiting_capture` and `amountCapturable` holds the authorized amount.

### From the Webhook (Recommended)

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentAmountCapturable;

Event::listen(function (PaymentIntentAmountCapturable $event) { // [!code focus:15]
    $paymentIntent = $event->data();

    $paymentIntent->status;           // AwaitingCapture
    $paymentIntent->amountCapturable; // 10000
    $paymentIntent->captureBeforeAt;  // the deadline, in 7 days

    $orderId = $paymentIntent->metadata['order_id'] ?? null;
    $order = Order::find($orderId);

    $order?->update([
        'status' => 'authorized',
        'capture_before' => $paymentIntent->captureBeforeAt,
    ]);
});
```

Capture later, from a job, an admin action or a scheduled task.

### By Retrieving the Intent

```php
use LegionHQ\LaravelPayrex\Enums\PaymentIntentStatus;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$intent = Payrex::paymentIntents()->retrieve('pi_xxxxx');

if ($intent->status === PaymentIntentStatus::AwaitingCapture) { // [!code focus:6]
    Payrex::paymentIntents()->capture(
        $intent->id,
        amount: $intent->amountCapturable,
    );
}
```

## Step 3: Capture or Cancel

`capture()` charges the card. The amount can be anything up to `amountCapturable`:

::: code-group

```php [Full capture]
Payrex::paymentIntents()->capture('pi_xxxxx', amount: 10000); // [!code focus]
```

```php [Partial capture]
// ₱50.00 of the authorized ₱100.00
Payrex::paymentIntents()->capture('pi_xxxxx', amount: 5000); // [!code focus]
```

```php [Cancel]
// Release the whole hold
Payrex::paymentIntents()->cancel('pi_xxxxx'); // [!code focus]
```

:::

After a capture, `status` is `succeeded`, `amountReceived` is the captured amount and `amountCapturable` is `0`.

::: warning One capture per intent
You can capture an intent only once. After a partial capture, the rest of the hold is released and can't be captured later.
:::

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
- [Webhook Handling](/guide/webhooks) — Listen for `PaymentIntentAmountCapturable`
- [Test Cards](/guide/test-cards) — Card numbers for test mode
