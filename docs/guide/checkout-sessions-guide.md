---
title: Checkout Sessions
description: Accept payments on a PayRex-hosted checkout page from your Laravel application, and confirm them with webhooks.
---

# Checkout Sessions

A checkout session sends the customer to a payment page that PayRex hosts, so you write no frontend code. To put the payment form in your own page instead, see [Elements](/guide/elements).

## Steps in a Checkout Session

1. **Create a checkout session** with line items and payment methods, and redirect the customer to its `url`. They pay on PayRex's page, which handles 3D Secure, wallet apps and QR codes.
2. **Handle the redirect.** PayRex sends the customer to your `successUrl`, or to your `cancelUrl` if they give up.
3. **Fulfill the order from the webhook.** PayRex sends `payment_intent.succeeded` once the payment goes through.

## Step 1: Create a Checkout Session

```php
use App\Models\Order;
use LegionHQ\LaravelPayrex\Facades\Payrex;
use LegionHQ\LaravelPayrex\Http\PayrexRedirect;

public function store(Order $order): PayrexRedirect
{
    $session = Payrex::checkoutSessions()->create( // [!code focus:9]
        lineItems: [
            ['name' => 'Pro', 'amount' => 99900, 'quantity' => 1],
        ],
        paymentMethods: ['card', 'gcash', 'maya'],
        successUrl: route('checkout.success'),
        cancelUrl: route('checkout.cancel'),
        metadata: ['order_id' => $order->id],
    );

    return $session->redirect();
}
```

`redirect()` sends the customer to the session's `url` with a 303 redirect. For an Inertia visit it answers with Inertia's external redirect instead (`409` with an `X-Inertia-Location` header), so the browser leaves your app rather than trying to load PayRex's page as an Inertia response. In a Livewire action, call `$this->redirect($session->url)` instead: Livewire ignores a response returned from an action.

PayRex copies the session's `metadata` to its payment intent. That is how the listener in [step 3](#step-3-fulfill-the-order-from-the-webhook) finds the order.

### Line Items

`amount` is the price of one unit, in centavos:

```php
lineItems: [
    [
        'name' => 'Pro Plan',                  // required
        'amount' => 99900,                     // required, per unit
        'quantity' => 1,                       // required
        'description' => '12-month access',    // optional
        'image' => 'https://example.com/a.png', // optional
    ],
],
```

The total must be between ₱20.00 and ₱59,999,999.99.

### Options

```php
use LegionHQ\LaravelPayrex\Enums\BillingDetailsCollection;
use LegionHQ\LaravelPayrex\Enums\SubmitType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$session = Payrex::checkoutSessions()->create(
    lineItems: [
        ['name' => 'Donation', 'amount' => 50000, 'quantity' => 1],
    ],
    paymentMethods: ['card', 'gcash', 'maya'],
    successUrl: route('checkout.success'),
    cancelUrl: route('checkout.cancel'),
    customerId: $user->payrexCustomerId(), // [!code focus:5]
    customerReferenceId: 'ORDER-1001',
    billingDetailsCollection: BillingDetailsCollection::Always,
    submitType: SubmitType::Donate,
    statementDescriptor: 'MYSTORE',
);
```

| Option | Effect |
|---|---|
| `customerId` | Links the session and its payment intent to a PayRex customer |
| `customerReferenceId` | Your own reference, such as an order number |
| `billingDetailsCollection` | `Always` asks for billing details; `Auto` only when the method needs them |
| `submitType` | `SubmitType::Donate` labels the button "Donate" instead of "Pay" |
| `statementDescriptor` | The text on the customer's card statement, up to 22 characters |

See the [Checkout Sessions API](/api/checkout-sessions) for every parameter.

## Step 2: Handle the Redirect

Show a message on the success and cancel pages, but don't fulfill the order there: the customer may close the tab before the redirect.

```php
// routes/web.php
Route::view('checkout/success', 'checkout.success')
    ->name('checkout.success');

Route::view('checkout/cancel', 'checkout.cancel')
    ->name('checkout.cancel');
```

## Step 3: Fulfill the Order from the Webhook

With the [webhook route enabled](/guide/webhooks#setup), listen for `PaymentIntentSucceeded`:

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

// AppServiceProvider::boot()
Event::listen(function (PaymentIntentSucceeded $event) { // [!code focus:12]
    $paymentIntent = $event->data();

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

The query changes the order only while it is `pending` and only when PayRex charged its `total`, so a repeated webhook does nothing. The `payment_id` it keeps is what a [refund](/guide/refunds) needs.

## Expiring a Session

A session expires **24 hours** after it is created. To end it sooner, for example when the cart changes:

```php
$session = Payrex::checkoutSessions()->expire('cs_xxxxx');
```

Or set a shorter lifetime when you create it:

```php
$session = Payrex::checkoutSessions()->create(
    lineItems: $lineItems,
    paymentMethods: ['card', 'gcash'],
    successUrl: route('checkout.success'),
    cancelUrl: route('checkout.cancel'),
    expiresAt: now()->addHour(), // [!code focus]
);
```

PayRex sends `checkout_session.expired` when a session expires:

```php
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\CheckoutSessionExpired;

Event::listen(function (CheckoutSessionExpired $event) {
    $session = $event->data(); // CheckoutSession

    // Release reserved stock...
});
```

## Hold then Capture

To authorize a card now and charge it later:

```php
use LegionHQ\LaravelPayrex\Enums\CaptureType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$session = Payrex::checkoutSessions()->create(
    lineItems: [
        ['name' => 'Hotel', 'amount' => 500000, 'quantity' => 1],
    ],
    paymentMethods: ['card'],
    paymentMethodOptions: [ // [!code focus:3]
        'card' => ['capture_type' => CaptureType::Manual],
    ],
    successUrl: route('checkout.success'),
    cancelUrl: route('checkout.cancel'),
);
```

See [Hold then Capture](/guide/hold-then-capture) for capturing the payment.

## Further Reading

- [Supported Payment Methods](/guide/payment-methods) — What each method supports
- [Test Cards](/guide/test-cards) — Card numbers for test mode
