---
title: Key Concepts
description: The PayRex terms the docs use - test and live mode, centavos, payment intents, checkout sessions, client secrets, webhooks, metadata, holds and saved payment methods - explained in plain words.
---

# Key Concepts

New to PayRex or to online payments? These are the words the rest of the docs use. Each one links to the page that goes deeper.

## Test Mode and Live Mode

PayRex gives you two sets of [API keys](/guide/configuration#api-keys). With **test keys** nothing is charged: you pay with [test cards](/guide/test-cards) and fake wallet approvals, so you can build and break things safely. With **live keys** real money moves. Your code is the same in both; [Going Live](/guide/going-live) lists what changes.

## Amounts in Centavos

Every amount is a whole number of **centavos**, the smallest unit of the peso: ₱1.00 is `100`, ₱999.00 is `99900`. This avoids rounding errors with decimals.

To show an amount, divide it by 100 and let Laravel format it (this needs PHP's `intl` extension):

```php
use Illuminate\Support\Number;

Number::currency($paymentIntent->amount / 100, in: 'PHP'); // '₱999.00'
```

To turn pesos from a form into centavos, validate them with the `decimal:0,2` rule, then round before you cast: `(int) round($pesos * 100)`. Without `round()`, `(int) (19.99 * 100)` is `1998`, because `19.99` has no exact binary form.

## Payment Intent

A **payment intent** is one payment you want to collect: an amount, the payment methods you accept, and a status that changes as the customer pays (from `awaiting_payment_method`, through `awaiting_next_action` while they approve in a wallet app or with 3D Secure, to `succeeded`). You create it on your server before the customer pays. See the [Payment Intents API](/api/payment-intents).

## Payment

A **payment** is one attempt to pay a payment intent with a card, GCash, Maya or another method. PayRex creates it when the customer pays; you read it, for example to [refund](/guide/refunds) it.

## Checkout Session

A **checkout session** is a payment page that PayRex hosts for you. You create the session, send the customer to its URL, and they pay there. It's the easiest way to start. See [Checkout Sessions](/guide/checkout-sessions-guide).

## PayRex.js, Elements and the Client Secret

To show the payment form inside your own page instead, you load **PayRex.js**, PayRex's JavaScript library, which draws the form (called **Elements**). Each payment intent has a **client secret**: a value your server sends to the browser so PayRex.js can finish that one payment. It's safe in the browser, unlike your secret API key. See [Elements](/guide/elements).

## Webhooks

A **webhook** is a message PayRex sends to your app when something happens, such as "this payment succeeded". You tell PayRex where to send it by creating a **webhook endpoint**: your URL plus the events you want. Each endpoint has a **secret** that PayRex uses to sign its messages, so your app can tell real webhooks from fake ones.

Webhooks are how you learn that a payment went through, even if the customer closes the browser before returning to your site. Fulfill orders from them, not from the page the customer lands on. The package receives them and turns each one into a Laravel event; see [Webhook Handling](/guide/webhooks).

A webhook's body is called its **payload**: JSON describing the event and the object it's about.

## Metadata

**Metadata** is your own data attached to a PayRex object, as text keys and values, such as `['order_id' => '1042']`. A number or boolean you pass is sent as text, so `['order_id' => $order->id]` works as it is. PayRex stores it and sends it back in responses and webhooks, which is how you connect a payment to an order in your database.

## Hold then Capture

Normally a card is charged right away. With a **hold**, the card is only **authorized**: the money is reserved on the customer's card but not taken. Later you **capture** it (take it) or cancel the hold. Useful when you charge only after shipping or after a hotel stay. See [Hold then Capture](/guide/hold-then-capture).

## Customers and Saved Payment Methods

A **customer** is a person stored in PayRex, needed for [billing statements](/guide/billing-statements-guide) and saved payment methods. The [Billable Customer](/guide/billable-customer) trait links one to your `User` model.

A **saved payment method** is a customer's GCash or Maya account that they allowed you to charge later. You save it with a **setup intent**. "Off-session" means you'll charge it while the customer isn't on your site, such as a monthly subscription; "on-session" means they'll be there. See [Saved Payment Methods](/guide/saved-payment-methods).

## Billing Statement

A **billing statement** is an itemized bill that PayRex emails to a customer with a link to pay it. See [Billing Statements](/guide/billing-statements-guide).

## Calling PayRex from Laravel

The package talks to PayRex for you:

- You call it through the `Payrex` facade, as in `Payrex::paymentIntents()->create(amount: 10000)`. The parameter names after the method name are PHP's **named arguments**, and your editor can suggest them.
- It answers with PHP objects instead of raw JSON: `$paymentIntent->status`, `$paymentIntent->createdAt`. Fixed values such as statuses are **enums** (`PaymentIntentStatus::Succeeded`), and dates are Carbon dates. See [Response Data](/guide/response-data).
- When something goes wrong it throws an exception you can catch. See [Error Handling](/guide/error-handling).

## Further Reading

- [Getting Started](/guide/getting-started) — Install the package and take your first payment
- [Choosing an Integration](/guide/choosing-an-integration) — Checkout Sessions, Elements or billing statements
