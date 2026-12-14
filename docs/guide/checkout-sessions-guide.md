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
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Gate;
use LegionHQ\LaravelPayrex\Data\CheckoutSession;
use LegionHQ\LaravelPayrex\Facades\Payrex;
use LegionHQ\LaravelPayrex\Http\PayrexRedirect;

final class OrderCheckoutController
{
    public function store(Order $order): PayrexRedirect
    {
        Gate::authorize('pay', $order); // your OrderPolicy

        $lock = Cache::lock("checkout:{$order->id}", 120);

        $session = $lock->block(10, function () use ($order) {
            $order->refresh(); // another request may have saved a session

            return $this->openSession($order)
                ?? $this->createSession($order);
        });

        return $session->redirect();
    }

    protected function openSession(Order $order): ?CheckoutSession
    {
        if ($order->checkout_session_id === null) {
            return null;
        }

        $session = Payrex::checkoutSessions()
            ->retrieve($order->checkout_session_id);

        // Already paid, being confirmed, or held on the card
        if (
            $session->isCompleted()
            || $session->paymentIntent?->isSucceeded()
            || $session->paymentIntent?->isProcessing()
            || $session->paymentIntent?->isAwaitingCapture()
        ) {
            abort(409, 'This order is already paid or being paid.');
        }

        // The total changed, so this session would charge the old one
        if (
            $session->isActive()
            && $session->totalAmount() !== $order->total
        ) {
            Payrex::checkoutSessions()->expire($session);

            return null;
        }

        // An expired session can't be paid; make a new one instead
        return $session->isActive() ? $session : null;
    }

    protected function createSession(Order $order): CheckoutSession
    {
        $session = Payrex::checkoutSessions()->create( // [!code highlight:13]
            lineItems: [
                [
                    'name' => "Order #{$order->id}",
                    'amount' => $order->total, // in centavos
                    'quantity' => 1,
                ],
            ],
            paymentMethods: ['card', 'gcash', 'maya'],
            successUrl: route('checkout.success'),
            cancelUrl: route('checkout.cancel'),
            metadata: ['order_id' => $order->id],
        );

        $order->update(['checkout_session_id' => $session->id]);

        return $session;
    }
}
```

The `pay` method of your `OrderPolicy` should allow only the order's owner, and only while the order is `pending`. [Elements](/guide/elements#step-1-create-a-payment-intent) has one you can copy.

Each order has one open session, kept in a nullable `checkout_session_id` column on your `orders` table. A customer who comes back and clicks Pay again gets the same PayRex page, which can be paid only once. If they have already paid but the webhook hasn't arrived yet, they get a `409`. If the order's total has changed since the last click, the old session is expired and they get a new one with the new total. Until that click, a PayRex page they still have open charges the old total. To close it right away, [expire the session](#expiring-a-session) where your app changes the total.

The lock is for two requests at the same moment, for example from two tabs: the second waits for the first and then gets the same session. It lasts 120 seconds, because up to three PayRex requests of 30 seconds each run inside it. If you set `PAYREX_RETRIES`, add 30 seconds for each retry. If your app runs on several servers, they have to share the cache store.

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
use LegionHQ\LaravelPayrex\Facades\Payrex;

$session = Payrex::checkoutSessions()->create(
    lineItems: [
        ['name' => 'Pro Plan', 'amount' => 50000, 'quantity' => 1],
    ],
    paymentMethods: ['card', 'gcash', 'maya'],
    successUrl: route('checkout.success'),
    cancelUrl: route('checkout.cancel'),
    customerId: $user->ensurePayrexCustomerId(), // [!code focus:5]
    customerReferenceId: 'ORDER-1001',
    billingDetailsCollection: BillingDetailsCollection::Always,
    submitType: 'pay',
    statementDescriptor: 'MYSTORE',
);
```

| Option | Effect |
|---|---|
| `customerId` | Links the session and its payment intent to a PayRex customer. `ensurePayrexCustomerId()` comes from the [Billable Customer](/guide/billable-customer) trait and creates the customer when there is none |
| `customerReferenceId` | Your own reference, such as an order number |
| `billingDetailsCollection` | `Always` asks for billing details; `Auto` only when the method needs them |
| `submitType` | The label of the pay button. PayRex documents only `pay` |
| `statementDescriptor` | The text on the customer's card statement: 5 to 22 Latin characters with at least one letter, and none of `< > \ ' " *` |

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
Event::listen(function (PaymentIntentSucceeded $event) { // [!code focus:19]
    $paymentIntent = $event->data();
    $paymentId = $paymentIntent->latestPaymentId;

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

The query changes the order only while it is `pending` and only when PayRex charged its `total`, so a repeated webhook does nothing. The `payment_id` it keeps is what a [refund](/guide/refunds) needs. `report()` tells you about a payment that no order has, for example because the order was canceled while the customer was paying.

## Expiring a Session

A session expires **24 hours** after it is created. To end it sooner, for example when the cart changes:

```php
Payrex::checkoutSessions()->expire($order->checkout_session_id);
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

The controller in [step 1](#step-1-create-a-checkout-session) also expires a session when the order's total changed. Before you release anything, check that the order is still unpaid and has no newer session.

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
