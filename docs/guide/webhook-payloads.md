---
title: Webhook Payloads
description: Every PayRex webhook event with a Laravel listener and a payload PayRex sent in test mode - payment intents, refunds, checkout sessions, setup intents, billing statements and payouts.
aside: false
outline: false
---

# Webhook Payloads

Real webhook payloads that PayRex sent in test mode, with IDs, URLs and email addresses replaced by placeholders. Live-mode payloads look the same with `livemode: true`. Every payload has the same envelope:

| Key | Meaning | Read it with |
|---|---|---|
| `id` | The event ID (`evt_…`) | `$event->id()` |
| `type` | The event type | `$event->eventType()` |
| `data` | The resource after the change | `$event->data()` |
| `previous_attributes` | Old values of the fields PayRex lists as changed; [some may not have changed](/guide/webhooks#event-methods) | `$event->previousAttributes()` |
| `livemode` | `false` in test mode | `$event->isLiveMode()` |
| `created_at` | When PayRex created the event | `$event->createdAt()` |

Choose an event to see when PayRex sends it, a listener and the payload. The listeners belong in the `boot()` method of your `AppServiceProvider`; `Order`, `Invoice` and `PayoutRecord` are models of your own.

<WebhookBrowser>
<template #payment-intent-succeeded>

## payment_intent.succeeded

A customer paid: on PayRex's page, in your own form, with a saved method or for a billing statement. A captured hold sends it too. This is the event that marks an order paid.

The class is `PaymentIntentSucceeded`, and `data()` returns a [`PaymentIntent`](/api/payment-intents#payment-intent-resource).

**Listener:**

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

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

[Listener Classes](/guide/webhooks#listener-classes) adds a receipt, and a report when a payment matches no order.

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "payment_intent.succeeded",
    "data": {
        "id": "pi_xxxxx",
        "resource": "payment_intent",
        "amount": 10000,
        "amount_received": 10000,
        "amount_capturable": 0,
        "client_secret": "pi_xxxxx_secret_xxxxx",
        "currency": "PHP",
        "description": null,
        "last_payment_error": null,
        "latest_payment": {
            "id": "pay_xxxxx",
            "resource": "payment",
            "amount": 10000,
            "amount_refunded": 0,
            "billing": {
                "name": "test",
                "email": "test@example.com",
                "phone": "09090909091",
                "address": {
                    "line1": "test",
                    "line2": null,
                    "city": "test",
                    "state": "test",
                    "postal_code": "1234",
                    "country": "PH"
                }
            },
            "currency": "PHP",
            "description": null,
            "fee": 0,
            "livemode": false,
            "metadata": null,
            "net_amount": 10000,
            "payment_intent_id": "pi_xxxxx",
            "payment_method": {
                "type": "card",
                "card": {
                    "first6": "424242",
                    "last4": "4242",
                    "approval_code": "test",
                    "brand": "visa"
                }
            },
            "refunded": false,
            "status": "paid",
            "created_at": 1773748943,
            "updated_at": 1773748943
        },
        "livemode": false,
        "metadata": null,
        "payment_methods": [
            "card",
            "gcash",
            "maya",
            "qrph"
        ],
        "payment_method_id": "pm_xxxxx",
        "payment_method_options": {
            "card": {
                "capture_type": "automatic",
                "request_three_d_secure": "any"
            }
        },
        "statement_descriptor": null,
        "status": "succeeded",
        "next_action": null,
        "return_url": "https://checkout.payrexhq.com/c/…",
        "created_at": 1773748911,
        "updated_at": 1773748943
    },
    "livemode": false,
    "pending_webhooks": 0,
    "previous_attributes": {
        "status": "processing",
        "amount_capturable": 0,
        "amount_received": 0
    },
    "created_at": 1773748943,
    "updated_at": 1773748961
}
```

</template>
<template #payment-intent-amount-capturable>

## payment_intent.amount_capturable

The customer's bank approved a payment you created with manual capture. The money is held until `captureBeforeAt`, 7 days later, and you still have to [capture](/guide/hold-then-capture) it.

The class is `PaymentIntentAmountCapturable`, and `data()` returns a [`PaymentIntent`](/api/payment-intents#payment-intent-resource).

**Listener:**

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentAmountCapturable;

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

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "payment_intent.amount_capturable",
    "data": {
        "id": "pi_xxxxx",
        "resource": "payment_intent",
        "amount": 10000,
        "amount_received": 0,
        "amount_capturable": 10000,
        "capture_before_at": 1774405483,
        "client_secret": "pi_xxxxx_secret_xxxxx",
        "currency": "PHP",
        "description": null,
        "last_payment_error": null,
        "latest_payment": null,
        "livemode": false,
        "metadata": null,
        "payment_methods": [
            "card"
        ],
        "payment_method_id": "pm_xxxxx",
        "payment_method_options": {
            "card": {
                "request_three_d_secure": "any",
                "capture_type": "manual"
            }
        },
        "statement_descriptor": null,
        "status": "awaiting_capture",
        "next_action": null,
        "return_url": "https://checkout.payrexhq.com/c/…",
        "created_at": 1773800651,
        "updated_at": 1773800683
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {
        "status": "processing",
        "amount_capturable": 0
    },
    "created_at": 1773800683,
    "updated_at": 1773800683
}
```

</template>
<template #checkout-session-expired>

## checkout_session.expired

A session ended without a payment, because its time was up or you ended it with `expire()`. PayRex cancels its payment intent.

The class is `CheckoutSessionExpired`, and `data()` returns a [`CheckoutSession`](/api/checkout-sessions#checkout-session-resource).

**Listener:**

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\CheckoutSessionExpired;

Event::listen(function (CheckoutSessionExpired $event) {
    $session = $event->data(); // CheckoutSession

    Order::query()
        ->whereKey($session->metadata('order_id'))
        ->where('status', 'pending')
        ->update(['status' => 'canceled']);
});
```

If a customer can start a second checkout for the same order, first check that no newer session is open.

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "checkout_session.expired",
    "data": {
        "id": "cs_xxxxx",
        "resource": "checkout_session",
        "customer_reference_id": null,
        "client_secret": "cs_xxxxx_secret_xxxxx",
        "status": "expired",
        "currency": "PHP",
        "line_items": [
            {
                "id": "cs_li_xxxxx",
                "resource": "checkout_session_line_item",
                "name": "Test Product",
                "amount": 10000,
                "quantity": 1,
                "description": null,
                "image": null
            }
        ],
        "livemode": false,
        "url": "https://checkout.payrexhq.com/c/…",
        "payment_intent": {
            "id": "pi_xxxxx",
            "resource": "payment_intent",
            "amount": 10000,
            "amount_received": 0,
            "amount_capturable": 0,
            "client_secret": "pi_xxxxx_secret_xxxxx",
            "currency": "PHP",
            "description": null,
            "last_payment_error": null,
            "latest_payment": null,
            "livemode": false,
            "metadata": null,
            "payment_methods": [
                "card",
                "gcash",
                "maya",
                "qrph"
            ],
            "payment_method_id": null,
            "payment_method_options": {
                "card": {
                    "request_three_d_secure": "any",
                    "capture_type": "automatic"
                }
            },
            "statement_descriptor": null,
            "status": "canceled",
            "next_action": null,
            "return_url": null,
            "created_at": 1773749692,
            "updated_at": 1773749767
        },
        "metadata": null,
        "success_url": "https://example.com/checkout/success",
        "cancel_url": "https://example.com/checkout/cancel",
        "payment_methods": [
            "card",
            "maya",
            "gcash",
            "qrph"
        ],
        "capture_type": "automatic",
        "description": null,
        "submit_type": "pay",
        "expires_at": 1773836092,
        "created_at": 1773749692,
        "updated_at": 1773749767
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {
        "status": "active"
    },
    "created_at": 1773749767,
    "updated_at": 1773749767
}
```

</template>
<template #refund-created>

## refund.created

You refunded a payment, from your app or in the dashboard. The refund can already be `succeeded`, or still `pending`.

The class is `RefundCreated`, and `data()` returns a [`Refund`](/api/refunds#refund-resource).

**Listener:**

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\RefundCreated;
use LegionHQ\LaravelPayrex\Events\RefundUpdated;

Event::listen(function (RefundCreated|RefundUpdated $event) {
    $refund = $event->data(); // Refund

    if ($refund->isPending()) {
        return;
    }

    // A refund that failed leaves the order paid
    Order::query()
        ->where('payment_id', $refund->paymentId)
        ->where('status', 'refunding')
        ->update(['status' => $refund->isSucceeded() ? 'refunded' : 'paid']);
});
```

[Refunds](/guide/refunds#webhook-events) has a version that also handles partial refunds.

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "refund.created",
    "data": {
        "id": "re_xxxxx",
        "resource": "refund",
        "amount": 10000,
        "currency": "PHP",
        "livemode": false,
        "status": "succeeded",
        "description": null,
        "reason": "requested_by_customer",
        "remarks": null,
        "payment_id": "pay_xxxxx",
        "metadata": null,
        "created_at": 1773749372,
        "updated_at": 1773749372
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {},
    "created_at": 1773749372,
    "updated_at": 1773749372
}
```

</template>
<template #refund-updated>

## refund.updated

A refund changed, for example from `pending` to `succeeded` or `failed`, or got new metadata.

The class is `RefundUpdated`, and `data()` returns a [`Refund`](/api/refunds#refund-resource).

**Listener:**

```php
use App\Models\Order;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\RefundCreated;
use LegionHQ\LaravelPayrex\Events\RefundUpdated;

Event::listen(function (RefundCreated|RefundUpdated $event) {
    $refund = $event->data(); // Refund

    if ($refund->isPending()) {
        return;
    }

    // A refund that failed leaves the order paid
    Order::query()
        ->where('payment_id', $refund->paymentId)
        ->where('status', 'refunding')
        ->update(['status' => $refund->isSucceeded() ? 'refunded' : 'paid']);
});
```

It is the same listener as for `refund.created`, because either one can bring the final status.

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "refund.updated",
    "data": {
        "id": "re_xxxxx",
        "resource": "refund",
        "amount": 10000,
        "currency": "PHP",
        "livemode": false,
        "status": "succeeded",
        "description": null,
        "reason": "requested_by_customer",
        "remarks": null,
        "payment_id": "pay_xxxxx",
        "metadata": {
            "reason_detail": "customer requested"
        },
        "created_at": 1773749372,
        "updated_at": 1773792012
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {},
    "created_at": 1773809516,
    "updated_at": 1773809516
}
```

</template>
<template #payment-refunded>

## payment.refunded

PayRex accepts this type for a webhook, but in our test-mode check a full refund sent only [`refund.created`](#refund-created). Use that event to update your orders.

The class is `PaymentRefunded`, and `data()` returns a [`Payment`](/api/payments#payment-resource).

</template>
<template #setup-intent-succeeded>

## setup_intent.succeeded

A customer [saved a payment method](/guide/saved-payment-methods) that you can charge later.

The class is `SetupIntentSucceeded`, and `data()` returns a [`SetupIntent`](/api/setup-intents#setup-intent-resource).

**Listener:**

```php
use App\Models\User;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\SetupIntentSucceeded;

Event::listen(function (SetupIntentSucceeded $event) {
    $setupIntent = $event->data(); // SetupIntent

    User::findByPayrexCustomerId($setupIntent->customerId)
        ?->update(['payment_method_id' => $setupIntent->paymentMethodId]);
});
```

`findByPayrexCustomerId()` comes from the [`HasPayrexCustomer`](/guide/billable-customer) trait.

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "data": {
        "id": "si_xxxxx",
        "usage": "off_session",
        "status": "succeeded",
        "customer": {
            "id": "cus_xxxxx",
            "name": "Juan Dela Cruz",
            "email": "juan@example.com",
            "billing": null,
            "currency": "PHP",
            "livemode": false,
            "metadata": null,
            "resource": "customer",
            "created_at": 1794648620,
            "updated_at": 1794648620,
            "billing_statement_prefix": "QTCC3YLZ",
            "next_billing_statement_sequence_number": "1"
        },
        "livemode": false,
        "metadata": null,
        "resource": "setup_intent",
        "created_at": 1794648667,
        "return_url": "https://example.com/payment-methods?…",
        "updated_at": 1794648704,
        "description": null,
        "next_action": null,
        "client_secret": "si_xxxxx_secret_xxxxx",
        "payment_methods": [
            "gcash"
        ],
        "payment_method_id": "pm_xxxxx"
    },
    "type": "setup_intent.succeeded",
    "livemode": false,
    "resource": "event",
    "created_at": 1794648704,
    "updated_at": 1794648704,
    "pending_webhooks": 1,
    "previous_attributes": {
        "status": "awaiting_action"
    }
}
```

</template>
<template #billing-statement-created>

## billing_statement.created

A billing statement was created. It is a draft, so the customer can't pay it yet.

The class is `BillingStatementCreated`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementCreated;

Event::listen(function (BillingStatementCreated $event) {
    $statement = $event->data(); // BillingStatement

    Invoice::query()
        ->whereKey($statement->metadata('invoice_id'))
        ->update(['billing_statement_id' => $statement->id]);
});
```

This saves the statement's ID even when your app lost the connection after it sent the request.

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement.created",
    "data": {
        "id": "bstm_xxxxx",
        "resource": "billing_statement",
        "amount": 0,
        "currency": "PHP",
        "customer_id": "cus_xxxxx",
        "description": "Test billing statement",
        "due_at": 0,
        "finalized_at": 0,
        "billing_statement_merchant_name": null,
        "billing_statement_number": "UAEONUMZ-0001",
        "billing_statement_url": "https://bill.payrexhq.com/b/…",
        "line_items": [],
        "livemode": false,
        "merchant_id": "merc_xxxxx",
        "statement_descriptor": null,
        "status": "draft",
        "metadata": null,
        "customer": {
            "id": "cus_xxxxx",
            "name": "Test Customer",
            "email": "test@example.com"
        },
        "payment_intent": null,
        "payment_settings": {
            "payment_methods": [
                "card"
            ]
        },
        "created_at": 1773752596,
        "updated_at": 1773752596
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {},
    "created_at": 1773752596,
    "updated_at": 1773752596
}
```

</template>
<template #billing-statement-updated>

## billing_statement.updated

Something in the statement changed, such as its due date or description.

The class is `BillingStatementUpdated`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementUpdated;

Event::listen(function (BillingStatementUpdated $event) {
    $statement = $event->data(); // BillingStatement

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->update(['due_at' => $statement->dueAt]);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement.updated",
    "data": {
        "id": "bstm_xxxxx",
        "resource": "billing_statement",
        "amount": 75000,
        "currency": "PHP",
        "customer_id": "cus_xxxxx",
        "description": "Updated description",
        "due_at": 1774357865,
        "finalized_at": 0,
        "billing_statement_merchant_name": null,
        "billing_statement_number": "UAEONUMZ-0001",
        "billing_statement_url": "https://bill.payrexhq.com/b/…",
        "line_items": [
            {
                "id": "bstm_li_xxxxx",
                "resource": "billing_statement_line_item",
                "description": "Updated Line Item",
                "billing_statement_id": "bstm_xxxxx",
                "livemode": false,
                "quantity": 1,
                "unit_price": 75000,
                "created_at": 1773752597,
                "updated_at": 1773752928
            }
        ],
        "livemode": false,
        "merchant_id": "merc_xxxxx",
        "statement_descriptor": null,
        "status": "draft",
        "metadata": null,
        "customer": {
            "id": "cus_xxxxx",
            "name": "Test Customer",
            "email": "test@example.com"
        },
        "payment_intent": null,
        "payment_settings": {
            "payment_methods": [
                "card"
            ]
        },
        "created_at": 1773752596,
        "updated_at": 1773753066
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {
        "currency": "PHP",
        "customer_id": "cus_xxxxx",
        "description": "Test billing statement",
        "due_at": null
    },
    "created_at": 1773753066,
    "updated_at": 1773753066
}
```

</template>
<template #billing-statement-finalized>

## billing_statement.finalized

A draft became `open`: it now has a due date and a payment link, and the customer can pay it.

The class is `BillingStatementFinalized`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementFinalized;

Event::listen(function (BillingStatementFinalized $event) {
    $statement = $event->data(); // BillingStatement

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->update([
            'status' => 'open',
            'number' => $statement->billingStatementNumber,
            'due_at' => $statement->dueAt,
        ]);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement.finalized",
    "data": {
        "id": "bstm_xxxxx",
        "resource": "billing_statement",
        "amount": 75000,
        "currency": "PHP",
        "customer_id": "cus_xxxxx",
        "description": "Updated description",
        "due_at": 1774357865,
        "finalized_at": 1773753094,
        "billing_statement_merchant_name": null,
        "billing_statement_number": "UAEONUMZ-0001",
        "billing_statement_url": "https://bill.payrexhq.com/b/…",
        "line_items": [
            {
                "id": "bstm_li_xxxxx",
                "resource": "billing_statement_line_item",
                "description": "Updated Line Item",
                "billing_statement_id": "bstm_xxxxx",
                "livemode": false,
                "quantity": 1,
                "unit_price": 75000,
                "created_at": 1773752597,
                "updated_at": 1773752928
            }
        ],
        "livemode": false,
        "merchant_id": "merc_xxxxx",
        "statement_descriptor": null,
        "status": "open",
        "metadata": null,
        "customer": {
            "id": "cus_xxxxx",
            "name": "Test Customer",
            "email": "test@example.com"
        },
        "payment_intent": {
            "id": "pi_xxxxx",
            "resource": "payment_intent",
            "amount": null,
            "amount_received": null,
            "amount_capturable": null,
            "client_secret": "pi_xxxxx_secret_xxxxx",
            "currency": null,
            "description": null,
            "last_payment_error": null,
            "latest_payment": null,
            "livemode": false,
            "metadata": null,
            "payment_methods": null,
            "payment_method_id": null,
            "payment_method_options": null,
            "statement_descriptor": null,
            "status": "awaiting_payment_method",
            "next_action": null,
            "return_url": null,
            "created_at": 1773753094,
            "updated_at": 1773753094
        },
        "payment_settings": {
            "payment_methods": [
                "card"
            ]
        },
        "created_at": 1773752596,
        "updated_at": 1773753094
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {
        "status": "draft"
    },
    "created_at": 1773753094,
    "updated_at": 1773753094
}
```

</template>
<template #billing-statement-sent>

## billing_statement.sent

PayRex emailed the payment link to the customer, after `send()` or from the dashboard.

The class is `BillingStatementSent`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementSent;

Event::listen(function (BillingStatementSent $event) {
    $statement = $event->data(); // BillingStatement

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->update(['sent_at' => $event->createdAt()]);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement.sent",
    "data": {
        "id": "bstm_xxxxx",
        "resource": "billing_statement",
        "amount": 75000,
        "currency": "PHP",
        "customer_id": "cus_xxxxx",
        "description": "Updated description",
        "due_at": 1774357865,
        "finalized_at": 1773753094,
        "billing_statement_merchant_name": null,
        "billing_statement_number": "UAEONUMZ-0001",
        "billing_statement_url": "https://bill.payrexhq.com/b/…",
        "line_items": [
            {
                "id": "bstm_li_xxxxx",
                "resource": "billing_statement_line_item",
                "description": "Updated Line Item",
                "billing_statement_id": "bstm_xxxxx",
                "livemode": false,
                "quantity": 1,
                "unit_price": 75000,
                "created_at": 1773752597,
                "updated_at": 1773752928
            }
        ],
        "livemode": false,
        "merchant_id": "merc_xxxxx",
        "statement_descriptor": null,
        "status": "open",
        "metadata": null,
        "customer": {
            "id": "cus_xxxxx",
            "name": "Test Customer",
            "email": "test@example.com"
        },
        "payment_intent": {
            "id": "pi_xxxxx",
            "resource": "payment_intent",
            "amount": null,
            "amount_received": null,
            "amount_capturable": null,
            "client_secret": "pi_xxxxx_secret_xxxxx",
            "currency": null,
            "description": null,
            "last_payment_error": null,
            "latest_payment": null,
            "livemode": false,
            "metadata": null,
            "payment_methods": null,
            "payment_method_id": null,
            "payment_method_options": null,
            "statement_descriptor": null,
            "status": "awaiting_payment_method",
            "next_action": null,
            "return_url": null,
            "created_at": 1773753094,
            "updated_at": 1773753094
        },
        "payment_settings": {
            "payment_methods": [
                "card"
            ]
        },
        "created_at": 1773752596,
        "updated_at": 1773753094
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {},
    "created_at": 1773753118,
    "updated_at": 1773753118
}
```

</template>
<template #billing-statement-will-be-due>

## billing_statement.will_be_due

An open statement is due in 5 days.

The class is `BillingStatementWillBeDue`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use App\Notifications\InvoiceDueSoon;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementWillBeDue;

Event::listen(function (BillingStatementWillBeDue $event) {
    $statement = $event->data(); // BillingStatement

    $invoice = Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->where('status', 'open')
        ->first();

    if ($invoice !== null) {
        $invoice->user->notify(new InvoiceDueSoon($invoice));
    }
});
```

There is no recorded payload of this event. To run your listener with a sample:

```bash
php artisan payrex:webhook-test billing_statement.will_be_due
```

</template>
<template #billing-statement-overdue>

## billing_statement.overdue

The due date was 5 days ago and the statement isn't paid. It stays `open`, so the customer can still pay it.

The class is `BillingStatementOverdue`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use App\Notifications\InvoiceOverdue;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementOverdue;

Event::listen(function (BillingStatementOverdue $event) {
    $statement = $event->data(); // BillingStatement

    $invoice = Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->where('status', 'open')
        ->first();

    if ($invoice !== null) {
        $invoice->user->notify(new InvoiceOverdue($invoice));
    }
});
```

There is no recorded payload of this event. To run your listener with a sample:

```bash
php artisan payrex:webhook-test billing_statement.overdue
```

</template>
<template #billing-statement-paid>

## billing_statement.paid

The customer paid the statement. PayRex sends [`payment_intent.succeeded`](#payment-intent-succeeded) for the same payment.

The class is `BillingStatementPaid`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementPaid;

Event::listen(function (BillingStatementPaid $event) {
    $statement = $event->data(); // BillingStatement

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->where('status', 'open')
        ->where('total', $statement->amount)
        ->update(['status' => 'paid']);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement.paid",
    "data": {
        "id": "bstm_xxxxx",
        "resource": "billing_statement",
        "amount": 50000,
        "currency": "PHP",
        "customer_id": "cus_xxxxx",
        "description": "Updated description",
        "due_at": 1774404413,
        "finalized_at": 1773799632,
        "billing_statement_merchant_name": null,
        "billing_statement_number": "Z5VKFCVU-0001",
        "billing_statement_url": "https://bill.payrexhq.com/b/…",
        "line_items": [
            {
                "id": "bstm_li_xxxxx",
                "resource": "billing_statement_line_item",
                "description": "Line Item 1",
                "billing_statement_id": "bstm_xxxxx",
                "livemode": false,
                "quantity": 1,
                "unit_price": 50000,
                "created_at": 1773799597,
                "updated_at": 1773799597
            }
        ],
        "livemode": false,
        "merchant_id": "merc_xxxxx",
        "statement_descriptor": null,
        "status": "paid",
        "metadata": null,
        "customer": {
            "id": "cus_xxxxx",
            "name": "Test Customer",
            "email": "test@example.com"
        },
        "payment_intent": {
            "id": "pi_xxxxx",
            "resource": "payment_intent",
            "amount": null,
            "amount_received": null,
            "amount_capturable": null,
            "client_secret": "pi_xxxxx_secret_xxxxx",
            "currency": null,
            "description": null,
            "last_payment_error": null,
            "latest_payment": "pay_xxxxx",
            "livemode": false,
            "metadata": null,
            "payment_methods": null,
            "payment_method_id": null,
            "payment_method_options": null,
            "statement_descriptor": null,
            "status": "succeeded",
            "next_action": null,
            "return_url": null,
            "created_at": 1773799632,
            "updated_at": 1773799669
        },
        "payment_settings": {
            "payment_methods": [
                "card"
            ]
        },
        "created_at": 1773799597,
        "updated_at": 1773799669
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {
        "status": "open"
    },
    "created_at": 1773799670,
    "updated_at": 1773799670
}
```

</template>
<template #billing-statement-voided>

## billing_statement.voided

The statement was canceled with `void()` or in the dashboard. Nobody can pay it anymore.

The class is `BillingStatementVoided`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementVoided;

Event::listen(function (BillingStatementVoided $event) {
    $statement = $event->data(); // BillingStatement

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->update(['status' => 'void']);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement.voided",
    "data": {
        "id": "bstm_xxxxx",
        "resource": "billing_statement",
        "amount": 50000,
        "currency": "PHP",
        "customer_id": "cus_xxxxx",
        "description": "Updated description",
        "due_at": 1774405313,
        "finalized_at": 1773800524,
        "billing_statement_merchant_name": null,
        "billing_statement_number": "7Z5VRJUI-0001",
        "billing_statement_url": "https://bill.payrexhq.com/b/…",
        "line_items": [
            {
                "id": "bstm_li_xxxxx",
                "resource": "billing_statement_line_item",
                "description": "Line Item 1",
                "billing_statement_id": "bstm_xxxxx",
                "livemode": false,
                "quantity": 1,
                "unit_price": 50000,
                "created_at": 1773800490,
                "updated_at": 1773800490
            }
        ],
        "livemode": false,
        "merchant_id": "merc_xxxxx",
        "statement_descriptor": null,
        "status": "void",
        "metadata": null,
        "customer": {
            "id": "cus_xxxxx",
            "name": "Test Customer",
            "email": "test@example.com"
        },
        "payment_intent": {
            "id": "pi_xxxxx",
            "resource": "payment_intent",
            "amount": null,
            "amount_received": null,
            "amount_capturable": null,
            "client_secret": "pi_xxxxx_secret_xxxxx",
            "currency": null,
            "description": null,
            "last_payment_error": null,
            "latest_payment": null,
            "livemode": false,
            "metadata": null,
            "payment_methods": null,
            "payment_method_id": null,
            "payment_method_options": null,
            "statement_descriptor": null,
            "status": "canceled",
            "next_action": null,
            "return_url": null,
            "created_at": 1773800524,
            "updated_at": 1773800535
        },
        "payment_settings": {
            "payment_methods": [
                "card"
            ]
        },
        "created_at": 1773800490,
        "updated_at": 1773800535
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {
        "status": "open"
    },
    "created_at": 1773800535,
    "updated_at": 1773800535
}
```

</template>
<template #billing-statement-marked-uncollectible>

## billing_statement.marked_uncollectible

You recorded that the statement won't be paid.

The class is `BillingStatementMarkedUncollectible`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementMarkedUncollectible;

Event::listen(function (BillingStatementMarkedUncollectible $event) {
    $statement = $event->data(); // BillingStatement

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->update(['status' => 'uncollectible']);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement.marked_uncollectible",
    "data": {
        "id": "bstm_xxxxx",
        "resource": "billing_statement",
        "amount": 50000,
        "currency": "PHP",
        "customer_id": "cus_xxxxx",
        "description": "Updated description",
        "due_at": 1774402259,
        "finalized_at": 1773797474,
        "billing_statement_merchant_name": null,
        "billing_statement_number": "9FXNROGO-0001",
        "billing_statement_url": "https://bill.payrexhq.com/b/…",
        "line_items": [
            {
                "id": "bstm_li_xxxxx",
                "resource": "billing_statement_line_item",
                "description": "Line Item 1",
                "billing_statement_id": "bstm_xxxxx",
                "livemode": false,
                "quantity": 1,
                "unit_price": 50000,
                "created_at": 1773797434,
                "updated_at": 1773797434
            }
        ],
        "livemode": false,
        "merchant_id": "merc_xxxxx",
        "statement_descriptor": null,
        "status": "uncollectible",
        "metadata": null,
        "customer": {
            "id": "cus_xxxxx",
            "name": "Test Customer",
            "email": "test@example.com"
        },
        "payment_intent": {
            "id": "pi_xxxxx",
            "resource": "payment_intent",
            "amount": null,
            "amount_received": null,
            "amount_capturable": null,
            "client_secret": "pi_xxxxx_secret_xxxxx",
            "currency": null,
            "description": null,
            "last_payment_error": null,
            "latest_payment": null,
            "livemode": false,
            "metadata": null,
            "payment_methods": null,
            "payment_method_id": null,
            "payment_method_options": null,
            "statement_descriptor": null,
            "status": "canceled",
            "next_action": null,
            "return_url": null,
            "created_at": 1773797474,
            "updated_at": 1773797556
        },
        "payment_settings": {
            "payment_methods": [
                "card"
            ]
        },
        "created_at": 1773797434,
        "updated_at": 1773797556
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {
        "status": "open"
    },
    "created_at": 1773797556,
    "updated_at": 1773797556
}
```

</template>
<template #billing-statement-deleted>

## billing_statement.deleted

A draft was deleted. `data()` still has all its fields.

The class is `BillingStatementDeleted`, and `data()` returns a [`BillingStatement`](/api/billing-statements#billing-statement-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementDeleted;

Event::listen(function (BillingStatementDeleted $event) {
    $statement = $event->data(); // BillingStatement

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->update(['billing_statement_id' => null]);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement.deleted",
    "data": {
        "id": "bstm_xxxxx",
        "resource": "billing_statement",
        "amount": 50000,
        "currency": "PHP",
        "customer_id": "cus_xxxxx",
        "description": "Test billing statement",
        "due_at": 0,
        "finalized_at": 0,
        "billing_statement_merchant_name": null,
        "billing_statement_number": "J2FVW1SV-0001",
        "billing_statement_url": "https://bill.payrexhq.com/b/…",
        "line_items": [
            {
                "id": "bstm_li_xxxxx",
                "resource": "billing_statement_line_item",
                "description": "Line Item 1",
                "billing_statement_id": "bstm_xxxxx",
                "livemode": false,
                "quantity": 1,
                "unit_price": 50000,
                "created_at": 1773797864,
                "updated_at": 1773797864
            }
        ],
        "livemode": false,
        "merchant_id": "merc_xxxxx",
        "statement_descriptor": null,
        "status": "draft",
        "metadata": null,
        "customer": {
            "id": "cus_xxxxx",
            "name": "Test Customer",
            "email": "test@example.com"
        },
        "payment_intent": null,
        "payment_settings": {
            "payment_methods": [
                "card"
            ]
        },
        "created_at": 1773797864,
        "updated_at": 1773797945
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {},
    "created_at": 1773797945,
    "updated_at": 1773797945
}
```

</template>
<template #billing-statement-line-item-created>

## billing_statement_line_item.created

A line item was added to a draft. The event has the line item, not the statement's new total, so the listener retrieves the statement.

The class is `BillingStatementLineItemCreated`, and `data()` returns a [`BillingStatementLineItem`](/api/billing-statement-line-items#billing-statement-line-item-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementLineItemCreated;
use LegionHQ\LaravelPayrex\Events\BillingStatementLineItemDeleted;
use LegionHQ\LaravelPayrex\Events\BillingStatementLineItemUpdated;
use LegionHQ\LaravelPayrex\Facades\Payrex;

Event::listen(function (
    BillingStatementLineItemCreated|BillingStatementLineItemUpdated|BillingStatementLineItemDeleted $event,
) {
    $lineItem = $event->data(); // BillingStatementLineItem

    if ($lineItem->billingStatementId === null) {
        return;
    }

    $statement = Payrex::billingStatements()
        ->retrieve($lineItem->billingStatementId);

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->update(['total' => $statement->amount]);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement_line_item.created",
    "data": {
        "id": "bstm_li_xxxxx",
        "resource": "billing_statement_line_item",
        "description": "Line Item 1",
        "billing_statement_id": "bstm_xxxxx",
        "livemode": false,
        "quantity": 1,
        "unit_price": 50000,
        "created_at": 1773752597,
        "updated_at": 1773752597
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {},
    "created_at": 1773752597,
    "updated_at": 1773752597
}
```

</template>
<template #billing-statement-line-item-updated>

## billing_statement_line_item.updated

A line item changed. Its old values are in `previousAttributes()`, next to fields that [may not have changed](/guide/webhooks#event-methods).

The class is `BillingStatementLineItemUpdated`, and `data()` returns a [`BillingStatementLineItem`](/api/billing-statement-line-items#billing-statement-line-item-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementLineItemCreated;
use LegionHQ\LaravelPayrex\Events\BillingStatementLineItemDeleted;
use LegionHQ\LaravelPayrex\Events\BillingStatementLineItemUpdated;
use LegionHQ\LaravelPayrex\Facades\Payrex;

Event::listen(function (
    BillingStatementLineItemCreated|BillingStatementLineItemUpdated|BillingStatementLineItemDeleted $event,
) {
    $lineItem = $event->data(); // BillingStatementLineItem

    if ($lineItem->billingStatementId === null) {
        return;
    }

    $statement = Payrex::billingStatements()
        ->retrieve($lineItem->billingStatementId);

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->update(['total' => $statement->amount]);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement_line_item.updated",
    "data": {
        "id": "bstm_li_xxxxx",
        "resource": "billing_statement_line_item",
        "description": "Updated Line Item",
        "billing_statement_id": "bstm_xxxxx",
        "livemode": false,
        "quantity": 1,
        "unit_price": 75000,
        "created_at": 1773752597,
        "updated_at": 1773752928
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {
        "quantity": 1,
        "unit_price": 50000,
        "description": "Line Item 1"
    },
    "created_at": 1773752928,
    "updated_at": 1773752928
}
```

</template>
<template #billing-statement-line-item-deleted>

## billing_statement_line_item.deleted

A line item was removed from a draft.

The class is `BillingStatementLineItemDeleted`, and `data()` returns a [`BillingStatementLineItem`](/api/billing-statement-line-items#billing-statement-line-item-resource).

**Listener:**

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementLineItemCreated;
use LegionHQ\LaravelPayrex\Events\BillingStatementLineItemDeleted;
use LegionHQ\LaravelPayrex\Events\BillingStatementLineItemUpdated;
use LegionHQ\LaravelPayrex\Facades\Payrex;

Event::listen(function (
    BillingStatementLineItemCreated|BillingStatementLineItemUpdated|BillingStatementLineItemDeleted $event,
) {
    $lineItem = $event->data(); // BillingStatementLineItem

    if ($lineItem->billingStatementId === null) {
        return;
    }

    $statement = Payrex::billingStatements()
        ->retrieve($lineItem->billingStatementId);

    Invoice::query()
        ->where('billing_statement_id', $statement->id)
        ->update(['total' => $statement->amount]);
});
```

**Payload:**

```json
{
    "id": "evt_xxxxx",
    "resource": "event",
    "type": "billing_statement_line_item.deleted",
    "data": {
        "id": "bstm_li_xxxxx",
        "resource": "billing_statement_line_item",
        "description": "Line Item 1",
        "billing_statement_id": "bstm_xxxxx",
        "livemode": false,
        "quantity": 1,
        "unit_price": 50000,
        "created_at": 1773797789,
        "updated_at": 1773797789
    },
    "livemode": false,
    "pending_webhooks": 1,
    "previous_attributes": {},
    "created_at": 1773797811,
    "updated_at": 1773797811
}
```

</template>
<template #payout-created>

## payout.created

PayRex created a payout to your bank account, but hasn't deposited it yet.

The class is `PayoutCreated`, and `data()` returns a [`Payout`](/api/payout-transactions#payout-object).

**Listener:**

```php
use App\Models\PayoutRecord;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PayoutCreated;

Event::listen(function (PayoutCreated $event) {
    $payout = $event->data(); // Payout

    PayoutRecord::query()->firstOrCreate(
        ['payrex_payout_id' => $payout->id],
        ['net_amount' => $payout->netAmount],
    );
});
```

There is no recorded payload of this event. To run your listener with a sample:

```bash
php artisan payrex:webhook-test payout.created
```

</template>
<template #payout-deposited>

## payout.deposited

PayRex deposited a payout in your bank account.

The class is `PayoutDeposited`, and `data()` returns a [`Payout`](/api/payout-transactions#payout-object).

**Listener:**

```php
use App\Models\PayoutRecord;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PayoutDeposited;

Event::listen(function (PayoutDeposited $event) {
    $payout = $event->data(); // Payout

    PayoutRecord::query()
        ->where('payrex_payout_id', $payout->id)
        ->update(['deposited_at' => $event->createdAt()]);
});
```

[Payout Reconciliation](/guide/production-and-scaling#payout-reconciliation) also finds the orders in the payout.

There is no recorded payload of this event. To run your listener with a sample:

```bash
php artisan payrex:webhook-test payout.deposited
```

</template>
<template #cash-balance-funds-available>

## cash_balance.funds_available

PayRex accepts this type for a webhook, but doesn't document what it contains. Log one before you build on it:

The class is `CashBalanceFundsAvailable`, and `data()` returns a generic `PayrexObject`.

**Listener:**

```php
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\CashBalanceFundsAvailable;

Event::listen(function (CashBalanceFundsAvailable $event) {
    logger()->info('PayRex funds available', $event->payload);
});
```

There is no recorded payload of this event. To run your listener with a sample:

```bash
php artisan payrex:webhook-test cash_balance.funds_available
```

</template>
</WebhookBrowser>

## Further Reading

- [Webhook Handling](/guide/webhooks) — Listeners, custom handling and duplicate deliveries
- [Enums — WebhookEventType](/guide/enums#webhookeventtype) — Every event type
