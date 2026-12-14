<PaymentFlow>
<template #checkout-paid-1>

Your controller creates a checkout session for order #1042: ₱999.00, or `99900` centavos.

::: code-group

```php [OrderCheckoutController.php]
use LegionHQ\LaravelPayrex\Facades\Payrex;

return Payrex::checkout()
    ->item("Order #{$order->id}", $order->total) // 99900
    ->paymentMethods(['card', 'gcash'])
    ->successUrl(route('checkout.success'))
    ->cancelUrl(route('checkout.cancel'))
    ->withMetadata('order_id', $order->id)
    ->redirect();
```

```json [Response]
{
    "id": "cs_xxxxx",
    "resource": "checkout_session",
    "status": "active",
    "url": "https://checkout.payrexhq.com/c/cs_xxxxx_secret_xxxxx",
    "payment_intent": {
        "id": "pi_xxxxx",
        "status": "awaiting_payment_method",
        "amount": 99900
    },
    "metadata": { "order_id": "1042" }
}
```

:::

PayRex answers with a session, and `redirect()` sends the customer to its `url`.

</template>
<template #checkout-paid-2>

The customer pays on the page PayRex hosts, then lands on your `successUrl`. Card details never reach your server.

::: code-group

```php [routes/web.php]
use Illuminate\Support\Facades\Route;

// Where PayRex sends the customer after paying
Route::view('/checkout/success', 'checkout.success')
    ->name('checkout.success');

// Where the customer lands when they go back instead
Route::view('/checkout/cancel', 'checkout.cancel')
    ->name('checkout.cancel');
```

:::

Use that page to say thank you, not to mark the order paid: the customer may close the tab before it loads.

</template>
<template #checkout-paid-3>

PayRex posts this to `/payrex/webhook`, a route the package adds to your app.

::: code-group

```json [Webhook]
{
    "id": "evt_xxxxx",
    "type": "payment_intent.succeeded",
    "data": {
        "id": "pi_xxxxx",
        "resource": "payment_intent",
        "status": "succeeded",
        "amount": 99900,
        "amount_received": 99900,
        "latest_payment": {
            "id": "pay_xxxxx",
            "status": "paid",
            "payment_method": {
                "type": "card",
                "card": { "brand": "visa", "last4": "4242" }
            }
        },
        "metadata": { "order_id": "1042" }
    }
}
```

:::

The package checks the signature first, then turns the webhook into a `PaymentIntentSucceeded` event.

</template>
<template #checkout-paid-4>

Your listener marks the order paid, but only while it is `pending`, and only when PayRex charged its total.

::: code-group

```php [AppServiceProvider.php]
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

// In boot()
Event::listen(function (PaymentIntentSucceeded $event) {
    $paymentIntent = $event->data(); // PaymentIntent

    Order::query()
        ->whereKey($paymentIntent->metadata('order_id'))
        ->where('status', 'pending')
        ->where('total', $paymentIntent->amountReceived)
        ->update([
            'status' => 'paid',
            'payment_id' => $paymentIntent->latestPaymentId,
        ]);
});
```

:::

A webhook that arrives twice changes nothing the second time. PayRex then gets a `200 OK`.

</template>
<template #checkout-expired-1>

This starts like any other checkout. A session lasts 24 hours, or until the time you set with `expiresAt()`.

::: code-group

```php [OrderCheckoutController.php]
use LegionHQ\LaravelPayrex\Facades\Payrex;

return Payrex::checkout()
    ->item("Order #{$order->id}", $order->total) // 99900
    ->paymentMethods(['card', 'gcash'])
    ->successUrl(route('checkout.success'))
    ->cancelUrl(route('checkout.cancel'))
    ->withMetadata('order_id', $order->id)
    ->redirect();
```

```json [Response]
{
    "id": "cs_xxxxx",
    "resource": "checkout_session",
    "status": "active",
    "url": "https://checkout.payrexhq.com/c/cs_xxxxx_secret_xxxxx",
    "payment_intent": {
        "id": "pi_xxxxx",
        "status": "awaiting_payment_method",
        "amount": 99900
    },
    "metadata": { "order_id": "1042" }
}
```

:::

PayRex answers with a session, and `redirect()` sends the customer to its `url`.

</template>
<template #checkout-expired-2>

The customer closes the page. That sends no webhook, and neither does a declined card: they can still come back and pay.

::: code-group

```php [CartController.php]
use LegionHQ\LaravelPayrex\Facades\Payrex;

$session = Payrex::checkoutSessions()->expire('cs_xxxxx');

$session->status; // CheckoutSessionStatus::Expired
```

:::

When the time is up, PayRex ends the session. You can also end it yourself like this, for example when the cart changes.

</template>
<template #checkout-expired-3>

The session has ended and its payment intent is canceled, so nobody can pay it anymore.

::: code-group

```json [Webhook]
{
    "id": "evt_xxxxx",
    "type": "checkout_session.expired",
    "data": {
        "id": "cs_xxxxx",
        "resource": "checkout_session",
        "status": "expired",
        "payment_intent": {
            "id": "pi_xxxxx",
            "status": "canceled",
            "amount_received": 0
        },
        "metadata": { "order_id": "1042" }
    }
}
```

:::

The package turns the webhook into a `CheckoutSessionExpired` event.

</template>
<template #checkout-expired-4>

Your listener cancels the order, but only while it is `pending`. An order that was paid in the meantime stays paid.

::: code-group

```php [AppServiceProvider.php]
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\CheckoutSessionExpired;

// In boot()
Event::listen(function (CheckoutSessionExpired $event) {
    $session = $event->data(); // CheckoutSession

    Order::query()
        ->whereKey($session->metadata('order_id'))
        ->where('status', 'pending')
        ->update(['status' => 'canceled']);
});
```

:::

If a customer can start a second checkout for the same order, first check that no newer session is open.

</template>
<template #checkout-refunded-1>

The customer returns the order. `full()` refunds whatever is left of the payment, to the method they paid with.

::: code-group

```php [OrderRefundController.php]
use LegionHQ\LaravelPayrex\Enums\RefundReason;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$order->update(['status' => 'refunding']);

$refund = Payrex::refunds()->full(
    $order->payment_id,
    reason: RefundReason::RequestedByCustomer,
);
```

:::

Some refunds start as `pending`, so the order waits for the webhook. [Refunds](/guide/refunds#refunding-safely-pending-vs-succeeded) shows how to stop two clicks from refunding twice.

</template>
<template #checkout-refunded-2>

This refund went through right away, so its `status` is `succeeded`.

::: code-group

```json [Webhook]
{
    "id": "evt_xxxxx",
    "type": "refund.created",
    "data": {
        "id": "re_xxxxx",
        "resource": "refund",
        "status": "succeeded",
        "amount": 99900,
        "payment_id": "pay_xxxxx"
    }
}
```

:::

A refund that starts as `pending` sends `refund.updated` when it is done.

</template>
<template #checkout-refunded-3>

Your listener marks the order refunded once the refund has succeeded. It handles both events.

::: code-group

```php [AppServiceProvider.php]
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\RefundCreated;
use LegionHQ\LaravelPayrex\Events\RefundUpdated;

// In boot()
Event::listen(function (RefundCreated|RefundUpdated $event) {
    $refund = $event->data(); // Refund

    if (! $refund->isSucceeded()) {
        return;
    }

    Order::query()
        ->where('payment_id', $refund->paymentId)
        ->where('status', 'refunding')
        ->update(['status' => 'refunded']);
});
```

:::

The payment stays `succeeded`; the refund is a record of its own.

</template>
<template #form-paid-1>

Your controller creates a payment intent for order #1042: ₱999.00, or `99900` centavos.

::: code-group

```php [OrderPaymentController.php]
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create(
    amount: $order->total, // 99900
    paymentMethods: ['card', 'gcash'],
    metadata: ['order_id' => $order->id],
);

return ['client_secret' => $paymentIntent->clientSecret];
```

```json [Response]
{
    "id": "pi_xxxxx",
    "resource": "payment_intent",
    "status": "awaiting_payment_method",
    "amount": 99900,
    "amount_received": 0,
    "client_secret": "pi_xxxxx_secret_xxxxx",
    "payment_methods": ["card", "gcash"],
    "metadata": { "order_id": "1042" }
}
```

:::

PayRex answers with a payment intent. Your page needs only its `client_secret`.

</template>
<template #form-paid-2>

PayRex.js shows the form on your own page. Card details go from the form straight to PayRex.

::: code-group

```js [checkout.js]
const elements = payrex.elements({ clientSecret: client_secret });

elements
  .create('payment', { layout: 'accordion' })
  .mount('#payment-element');

// When the customer clicks Pay
await payrex.attachPaymentMethod({
  elements,
  options: { return_url },
});
```

:::

If the card is declined, the form shows why and the customer can try again.

</template>
<template #form-paid-3>

This is the same webhook as for a payment on PayRex's page.

::: code-group

```json [Webhook]
{
    "id": "evt_xxxxx",
    "type": "payment_intent.succeeded",
    "data": {
        "id": "pi_xxxxx",
        "resource": "payment_intent",
        "status": "succeeded",
        "amount": 99900,
        "amount_received": 99900,
        "latest_payment": {
            "id": "pay_xxxxx",
            "status": "paid",
            "payment_method": {
                "type": "card",
                "card": { "brand": "visa", "last4": "4242" }
            }
        },
        "metadata": { "order_id": "1042" }
    }
}
```

:::

The package checks the signature first, then turns the webhook into a `PaymentIntentSucceeded` event.

</template>
<template #form-paid-4>

Your listener marks the order paid, but only while it is `pending`, and only when PayRex charged its total.

::: code-group

```php [AppServiceProvider.php]
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

// In boot()
Event::listen(function (PaymentIntentSucceeded $event) {
    $paymentIntent = $event->data(); // PaymentIntent

    Order::query()
        ->whereKey($paymentIntent->metadata('order_id'))
        ->where('status', 'pending')
        ->where('total', $paymentIntent->amountReceived)
        ->update([
            'status' => 'paid',
            'payment_id' => $paymentIntent->latestPaymentId,
        ]);
});
```

:::

A webhook that arrives twice changes nothing the second time. PayRex then gets a `200 OK`.

</template>
<template #form-captured-1>

Order #1042 costs ₱999.00. `manualCapture()` tells PayRex to hold the money on the card instead of charging it.

::: code-group

```php [OrderPaymentController.php]
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntent($order->total) // 99900
    ->paymentMethods(['card'])
    ->manualCapture()
    ->withMetadata('order_id', $order->id)
    ->create();

return ['client_secret' => $paymentIntent->clientSecret];
```

:::

The customer fills in the same form as for a normal payment.

</template>
<template #form-captured-2>

The bank approved the card. The money is held for 7 days, until `capture_before_at`, and nothing is charged yet.

::: code-group

```json [Webhook]
{
    "id": "evt_xxxxx",
    "type": "payment_intent.amount_capturable",
    "data": {
        "id": "pi_xxxxx",
        "resource": "payment_intent",
        "status": "awaiting_capture",
        "amount": 99900,
        "amount_received": 0,
        "amount_capturable": 99900,
        "capture_before_at": 1774405483,
        "metadata": { "order_id": "1042" }
    }
}
```

:::

The package turns the webhook into a `PaymentIntentAmountCapturable` event.

</template>
<template #form-captured-3>

Your listener marks the order authorized, but only while it is `pending`, and only when PayRex holds its total.

::: code-group

```php [AppServiceProvider.php]
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentAmountCapturable;

// In boot()
Event::listen(function (PaymentIntentAmountCapturable $event) {
    $paymentIntent = $event->data(); // PaymentIntent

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

:::

The order keeps the payment intent's ID, which you need to capture or cancel it.

</template>
<template #form-captured-4>

Capture when the order ships. You can capture once, for all of it or for less, and PayRex releases the rest.

::: code-group

```php [OrderShipmentController.php]
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->capture(
    $order->payment_intent_id,
    amount: $order->total,
);

$paymentIntent->status;           // PaymentIntentStatus::Succeeded
$paymentIntent->amountReceived;   // 99900
$paymentIntent->amountCapturable; // 0
```

:::

A capture sends `payment_intent.succeeded`, like any other payment.

</template>
<template #form-captured-5>

This order is `authorized` instead of `pending`, so it has its own listener for `PaymentIntentSucceeded`.

::: code-group

```php [AppServiceProvider.php]
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

// In boot()
Event::listen(function (PaymentIntentSucceeded $event) {
    $paymentIntent = $event->data(); // PaymentIntent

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

:::

`amount_paid` is what you captured, which can be less than the order's total.

</template>
<template #form-released-1>

Order #1042 costs ₱999.00. `manualCapture()` tells PayRex to hold the money on the card instead of charging it.

::: code-group

```php [OrderPaymentController.php]
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntent($order->total) // 99900
    ->paymentMethods(['card'])
    ->manualCapture()
    ->withMetadata('order_id', $order->id)
    ->create();

return ['client_secret' => $paymentIntent->clientSecret];
```

:::

The customer fills in the same form as for a normal payment.

</template>
<template #form-released-2>

The bank approved the card. The money is held for 7 days, until `capture_before_at`, and nothing is charged yet.

::: code-group

```json [Webhook]
{
    "id": "evt_xxxxx",
    "type": "payment_intent.amount_capturable",
    "data": {
        "id": "pi_xxxxx",
        "resource": "payment_intent",
        "status": "awaiting_capture",
        "amount": 99900,
        "amount_received": 0,
        "amount_capturable": 99900,
        "capture_before_at": 1774405483,
        "metadata": { "order_id": "1042" }
    }
}
```

:::

The package turns the webhook into a `PaymentIntentAmountCapturable` event.

</template>
<template #form-released-3>

Your listener marks the order authorized, but only while it is `pending`, and only when PayRex holds its total.

::: code-group

```php [AppServiceProvider.php]
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentAmountCapturable;

// In boot()
Event::listen(function (PaymentIntentAmountCapturable $event) {
    $paymentIntent = $event->data(); // PaymentIntent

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

:::

The order keeps the payment intent's ID, which you need to capture or cancel it.

</template>
<template #form-released-4>

The item is out of stock, so you cancel the payment. Nothing was charged, so there is nothing to refund.

::: code-group

```php [OrderCancellationController.php]
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()
    ->cancel($order->payment_intent_id);

$paymentIntent->isCanceled(); // true

$order->update(['status' => 'canceled']);
```

:::

PayRex sends no webhook for a canceled payment intent, so update the order here.

</template>
<template #saved-paid-1>

The customer saved a GCash account earlier and isn't there now. The `HasPayrexCustomer` trait charges it.

::: code-group

```php [ChargeOrder.php]
$paymentMethod = $user->payrexPaymentMethods()->first();

if ($paymentMethod !== null) {
    $paymentIntent = $user->chargeWithPayrex(
        $order->total, // 99900
        $paymentMethod,
        metadata: ['order_id' => $order->id],
    );
}
```

```json [Response]
{
    "id": "pi_xxxxx",
    "resource": "payment_intent",
    "status": "processing",
    "amount": 99900,
    "amount_received": 0,
    "payment_method_id": "pm_xxxxx",
    "payment_methods": ["gcash"],
    "metadata": { "order_id": "1042" }
}
```

:::

PayRex accepts the charge and works on it, so the payment starts as `processing`.

</template>
<template #saved-paid-2>

The webhook confirms the charge. The package checks the signature, then dispatches `PaymentIntentSucceeded`.

::: code-group

```json [Webhook]
{
    "id": "evt_xxxxx",
    "type": "payment_intent.succeeded",
    "data": {
        "id": "pi_xxxxx",
        "resource": "payment_intent",
        "status": "succeeded",
        "amount": 99900,
        "amount_received": 99900,
        "latest_payment": {
            "id": "pay_xxxxx",
            "status": "paid",
            "payment_method": { "type": "gcash" }
        },
        "metadata": { "order_id": "1042" }
    }
}
```

:::

A declined charge sends no webhook. [Saved Payment Methods](/guide/saved-payment-methods) shows how to find those.

</template>
<template #saved-paid-3>

Your listener marks the order paid, but only while it is `pending`, and only when PayRex charged its total.

::: code-group

```php [AppServiceProvider.php]
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

// In boot()
Event::listen(function (PaymentIntentSucceeded $event) {
    $paymentIntent = $event->data(); // PaymentIntent

    Order::query()
        ->whereKey($paymentIntent->metadata('order_id'))
        ->where('status', 'pending')
        ->where('total', $paymentIntent->amountReceived)
        ->update([
            'status' => 'paid',
            'payment_id' => $paymentIntent->latestPaymentId,
        ]);
});
```

:::

A webhook that arrives twice changes nothing the second time. PayRex then gets a `200 OK`.

</template>
</PaymentFlow>
