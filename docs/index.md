---
title: PayRex for Laravel - Accept Payments in the Philippines
titleTemplate: false
description: An unofficial Laravel package for the PayRex payment platform - cards, GCash, Maya, BillEase, QR Ph, BDO Installment and ShopeePay.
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
    id: 'refunds',
    label: 'Refunds',
    file: 'RefundController.php',
    text: 'Refund a payment in full or in part to the original payment method. A refund can start as pending; the RefundUpdated event brings the result.',
    link: '/guide/refunds',
    linkText: 'Refunds guide',
  },
  {
    id: 'saved',
    label: 'Saved methods',
    file: 'SubscriptionController.php',
    text: "Save a customer's GCash or Maya account once, then charge it later without the customer present, for example for a subscription. PayRex offers this as a closed beta.",
    link: '/guide/saved-payment-methods',
    linkText: 'Saved Payment Methods guide',
  },
  {
    id: 'webhooks',
    label: 'Webhooks',
    file: 'AppServiceProvider.php',
    text: 'Listen for PaymentIntentSucceeded and mark a pending order paid when the amount matches. The listener runs even if the customer closed the browser tab.',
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
use LegionHQ\LaravelPayrex\Enums\PaymentMethodType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

return Payrex::checkout()
    ->item("Order #{$order->id}", $order->total) // in centavos
    ->paymentMethods([
        PaymentMethodType::Card,
        PaymentMethodType::GCash,
        PaymentMethodType::Maya,
    ])
    ->successUrl(route('checkout.success'))
    ->cancelUrl(route('checkout.cancel'))
    ->withMetadata('order_id', $order->id)
    ->redirect();
```

</template>
<template #elements>

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create(
    amount: $order->total, // in centavos: ₱999.00 is 99900
    paymentMethods: ['card', 'gcash', 'maya'],
    metadata: ['order_id' => $order->id],
);

// PayRex.js shows the form with this value
return ['client_secret' => $paymentIntent->clientSecret];
```

</template>
<template #refunds>

```php
use LegionHQ\LaravelPayrex\Enums\RefundReason;
use LegionHQ\LaravelPayrex\Enums\RefundStatus;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$refund = Payrex::refunds()->full(
    $order->payment_id,
    reason: RefundReason::RequestedByCustomer,
    metadata: ['order_id' => $order->id],
);

$order->update([
    'status' => match ($refund->status) {
        RefundStatus::Succeeded => 'refunded',
        RefundStatus::Failed => 'paid',
        default => 'refunding', // RefundUpdated brings the result
    },
]);
```

</template>
<template #saved>

```php
use LegionHQ\LaravelPayrex\Enums\SetupIntentUsage;

// Once: the customer saves a GCash or Maya account
$setupIntent = $user->createPayrexSetupIntent(
    paymentMethods: ['gcash', 'maya'],
    usage: SetupIntentUsage::OffSession,
);

// Every month: charge it without the customer present
$paymentMethod = $user->payrexPaymentMethods()->first();

if ($paymentMethod !== null) {
    $paymentIntent = $user->chargeWithPayrex(
        99900,
        $paymentMethod,
        description: 'Pro plan, December',
    );
}
```

</template>
<template #webhooks>

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

Event::listen(function (PaymentIntentSucceeded $event) {
    $paymentIntent = $event->data(); // PaymentIntent
    $paymentId = $paymentIntent->latestPaymentId;

    // Only while the order is pending and PayRex charged its total
    $updated = Order::query()
        ->whereKey($paymentIntent->metadata('order_id'))
        ->where('status', 'pending')
        ->where('total', $paymentIntent->amountReceived)
        ->update(['status' => 'paid', 'payment_id' => $paymentId]);

    if ($updated === 1) {
        return;
    }

    // The customer paid, but the order was canceled or changed
    if (! Order::query()->where('payment_id', $paymentId)->exists()) {
        report("Payment {$paymentId} matches no pending order.");
    }
});
```

</template>
<template #testing>

```php
use App\Models\Order;
use LegionHQ\LaravelPayrex\Facades\Payrex;

it('starts a checkout', function () {
    Payrex::fake(); // no request reaches PayRex

    $order = Order::factory()->create(['total' => 99900]);

    $this->post("/orders/{$order->id}/checkout")->assertRedirect();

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
