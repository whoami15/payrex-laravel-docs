---
title: Getting Started
description: Install PayRex for Laravel, an unofficial package for the PayRex payment platform, add your API keys, and take your first payment with GCash, Maya, cards and more.
---

# Getting Started

**PayRex for Laravel** is an unofficial package for [PayRex](https://payrex.com), a payment platform in the Philippines. It lets a Laravel app accept cards, GCash, Maya, BillEase, QR Ph, BDO Installment and ShopeePay through a facade with typed responses, and turns PayRex's webhooks into Laravel events. It is a community package, not affiliated with or maintained by PayRex; for PayRex's own documentation and support, see [docs.payrex.com](https://docs.payrex.com).

This page takes you from installing the package to your first test payment. If a term is new to you, [Key Concepts](/guide/concepts) explains it. To see every feature working first, run the [demo application](/guide/demo-application) with your own test keys.

## Requirements

- PHP 8.3+
- Laravel 12.25+ or 13
- A [PayRex account](https://dashboard.payrexhq.com/signup) (test mode works without activation)

## Installation

```bash
composer require legionhq/laravel-payrex
```

Laravel discovers the service provider, and the config file works without publishing. To link your `User` model to PayRex customers with the [Billable Customer](/guide/billable-customer) trait, also run its migration:

```bash
php artisan vendor:publish --tag="payrex-migrations"
php artisan migrate
```

## API Keys

Copy your keys from the [PayRex Dashboard](https://dashboard.payrexhq.com/t/developers/api-keys) (**Developers > API Keys**) into `.env`:

```ini
PAYREX_SECRET_KEY=sk_test_...
PAYREX_PUBLIC_KEY=pk_test_...
```

Test keys (`sk_test_…`) work in test mode, where no real money moves. [Going Live](/guide/going-live) covers switching to live keys.

## Your First Payment

The quickest way to take a payment is a [Checkout Session](/guide/checkout-sessions-guide): PayRex hosts the payment page, so you write no frontend code.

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

::: info Amounts are in centavos
Every amount is in **centavos**: ₱999.00 is `99900`.
:::

The customer pays on PayRex's page and returns to your `successUrl`. Mark the order paid when the webhook arrives, as in the next step, not on that redirect: the customer may close the tab before it loads.

`$session->redirect()` works with Blade and Inertia; [Checkout Sessions](/guide/checkout-sessions-guide#step-1-create-a-checkout-session) explains what it sends. In a Livewire action, call `$this->redirect($session->url)` instead.

## Confirming the Payment with a Webhook

PayRex tells your app about payments through webhooks. Create a webhook endpoint for `https://your-app.com/payrex/webhook` in the dashboard or with `php artisan payrex:webhook-create`, then add the endpoint's secret to `.env`. The package's webhook route turns on once the secret is set:

```ini
PAYREX_WEBHOOK_SECRET=whsk_...
```

Working on your own computer? PayRex can't reach `localhost`, so [use a tunnel](/guide/webhooks#receiving-webhooks-on-your-computer).

Then listen for the event:

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

// AppServiceProvider::boot()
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

A checkout session's `metadata` is copied to its payment intent, so the order ID you sent comes back on the event. The update is one query that changes the order only while it is `pending` and only when PayRex charged its `total` (in centavos), so a webhook that arrives twice can't mark it paid twice; [Webhook Handling](/guide/webhooks#listener-classes) explains these checks. It also keeps the payment's ID in a nullable `payment_id` column, which you need for a [refund](/guide/refunds).

## Calling Methods

Every PayRex resource has an accessor on the facade, such as `Payrex::paymentIntents()` or `Payrex::customers()`; the [API Reference](/api/) lists them all. Pass parameters as named arguments. Your IDE completes them, and they accept enums and dates:

```php
use LegionHQ\LaravelPayrex\Enums\PaymentMethodType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create(
    amount: 10000,
    paymentMethods: [
        PaymentMethodType::Card,
        PaymentMethodType::GCash,
    ],
    description: 'Order #1234',
);
```

The parameters PayRex requires come first and can't be left out, so a missing amount fails in your editor rather than at PayRex. For a parameter that has no argument yet, for example one PayRex added after this release, use `params:` with PayRex's name: `create(amount: 10000, params: ['new_parameter' => 'value'])`.

### Injecting the Client

Instead of the facade, you can inject `PayrexClient`; both use the same instance:

```php
use LegionHQ\LaravelPayrex\Http\PayrexRedirect;
use LegionHQ\LaravelPayrex\PayrexClient;

public function store(PayrexClient $payrex): PayrexRedirect // [!code focus]
{
    $session = $payrex->checkoutSessions()->create(
        lineItems: [
            ['name' => 'Pro', 'amount' => 99900, 'quantity' => 1],
        ],
        successUrl: route('checkout.success'),
        cancelUrl: route('checkout.cancel'),
    );

    return $session->redirect();
}
```

## AI Assistants

The package ships guidelines and a `payrex-development` skill for [Laravel Boost](https://laravel.com/docs/boost). If your app uses Boost, run its installer after installing the package and select `legionhq/laravel-payrex` when it asks which third-party guidelines and skills to install, so your AI assistant writes PayRex code against this package's methods and arguments:

```bash
php artisan boost:install
```

## Further Reading

- [Choosing an Integration](/guide/choosing-an-integration) — Checkout Sessions, Elements or billing statements
- [Configuration](/guide/configuration) — Timeouts, retries and several PayRex accounts
- [Testing](/guide/testing) — `Payrex::fake()` and webhook test payloads
