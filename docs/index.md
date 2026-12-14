---
title: PayRex for Laravel - Accept Payments in the Philippines
description: An unofficial Laravel package for the PayRex payment platform - cards, GCash, Maya, BillEase, QR Ph, ShopeePay and more.
layout: home
markdownStyles: false
---

<script setup>
const tabs = [
  {
    id: 'checkout',
    label: 'Checkout',
    file: 'CheckoutController.php',
    text: 'Create a checkout session and redirect the customer to the payment page PayRex hosts. No frontend code.',
    link: '/guide/checkout-sessions-guide',
    linkText: 'Checkout Sessions guide',
  },
  {
    id: 'elements',
    label: 'Elements',
    file: 'PaymentIntentController.php',
    text: 'Create a payment intent on the server. PayRex.js uses its client secret to show the payment form on your own page.',
    link: '/guide/elements',
    linkText: 'Elements guide',
  },
  {
    id: 'saved',
    label: 'Saved methods',
    file: 'SubscriptionController.php',
    text: "Save a customer's GCash or Maya account once, then charge it later without the customer present, for example for a subscription.",
    link: '/guide/saved-payment-methods',
    linkText: 'Saved Payment Methods guide',
  },
  {
    id: 'webhooks',
    label: 'Webhooks',
    file: 'AppServiceProvider.php',
    text: 'Listen for PaymentIntentSucceeded and mark a pending order paid once the amount matches. The listener runs even if the customer closed the browser tab.',
    link: '/guide/webhooks',
    linkText: 'Webhook Handling guide',
  },
  {
    id: 'testing',
    label: 'Testing',
    file: 'CheckoutTest.php',
    text: 'Payrex::fake() answers every call with sample data, so the test never reaches PayRex. assertSent() checks what your code sent.',
    link: '/guide/testing',
    linkText: 'Testing guide',
  },
]
</script>

<HomeFrame>

<HomeHero />

<HomeSteps />

<HomeExamples :tabs="tabs">
<template #checkout>

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$session = Payrex::checkoutSessions()->create(
    lineItems: [
        ['name' => 'Pro Plan', 'amount' => 99900, 'quantity' => 1],
    ],
    paymentMethods: ['card', 'gcash', 'maya'],
    successUrl: route('checkout.success'),
    cancelUrl: route('checkout.cancel'),
    metadata: ['order_id' => $order->id],
);

return $session->redirect();
```

</template>
<template #elements>

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create(
    amount: $order->total, // in centavos, so ₱999.00 is 99900
    paymentMethods: ['card', 'gcash', 'maya'],
    metadata: ['order_id' => $order->id],
);

// PayRex.js shows the form with this value
return ['client_secret' => $paymentIntent->clientSecret];
```

</template>
<template #saved>

```php
// Once: the customer saves a GCash or Maya account
$setupIntent = $user->createPayrexSetupIntent(
    paymentMethods: ['gcash', 'maya'],
    usage: 'off_session',
);

// Every month: charge it without the customer present
$paymentIntent = $user->chargeWithPayrex(
    99900,
    $paymentMethodId,
    description: 'Pro Plan, December',
);
```

</template>
<template #webhooks>

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

Event::listen(function (PaymentIntentSucceeded $event) {
    $paymentIntent = $event->data(); // PaymentIntent

    // Changes the order only while it's pending and PayRex charged its total
    Order::query()
        ->whereKey($paymentIntent->metadata['order_id'] ?? null)
        ->where('status', 'pending')
        ->where('total', $paymentIntent->amountReceived)
        ->update([
            'status' => 'paid',
            'payment_id' => $paymentIntent->latestPaymentId,
        ]);
});
```

</template>
<template #testing>

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

it('starts a checkout', function () {
    Payrex::fake(); // no request reaches PayRex

    $this->post('/checkout')->assertRedirect();

    Payrex::assertSent('POST checkout_sessions', [
        'line_items.0.amount' => 99900,
    ]);
});
```

</template>
</HomeExamples>

<HomeFeatures />

<HomeNextSteps />

</HomeFrame>
