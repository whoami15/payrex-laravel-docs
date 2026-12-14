---
title: Choosing an Integration
description: Compare Checkout Sessions, Payment Intents with Elements, and billing statements to decide how to accept payments with PayRex in Laravel.
---

# Choosing an Integration

PayRex offers three ways to get paid. They differ in where the payment page lives and who starts the payment. All three report the result through [webhooks](/guide/webhooks).

::: tip Start with Checkout Sessions if you're unsure
They need no frontend code. If you move to Elements later, your webhook listeners stay the same.
:::

## Checkout Sessions

You create a session on your server and redirect the customer to a payment page that PayRex hosts. They pay there and come back to your site.

**Best for:** getting started, storefronts, and keeping card forms off your pages entirely. See [Checkout Sessions](/guide/checkout-sessions-guide).

## Payment Intents + Elements

You create a payment intent on your server, pass its client secret to the browser, and mount PayRex's payment form (Elements) in your own page with PayRex.js. Card details go straight from the form to PayRex and never touch your server.

**Best for:** a checkout in your own design, and single-page apps where a redirect would break the flow. See [Elements](/guide/elements) for Blade, Livewire, Vue and React examples.

## Billing Statements

You create an itemized statement for a [customer](/guide/billable-customer), finalize it, and PayRex emails them a payment link to pay by the due date.

**Best for:** invoices and payment on terms. See [Billing Statements](/guide/billing-statements-guide).

## The Three Integrations Side by Side

| | Checkout Sessions | Payment Intents + Elements | Billing Statements |
|---|---|---|---|
| **Payment page** | Hosted by PayRex | Your page | Hosted by PayRex, link sent by email |
| **Frontend code** | None | PayRex.js | None |
| **UI control** | Limited | Full | Limited |
| **Hold then capture** | Yes | Yes | No |
| **Save the payment method** | No | Yes, with a [setup intent](/guide/saved-payment-methods) (closed beta) | Yes, with [`setup_future_usage`](/api/billing-statements#create-a-billing-statement) |

## What Happens After the Customer Pays

Every integration ends the same way:

1. The customer pays. Cards may go through 3D Secure, which PayRex handles.
2. PayRex captures the payment (unless you [hold it](/guide/hold-then-capture)) and sends a `payment_intent.succeeded` webhook, or `billing_statement.paid` for a statement.
3. Your listener fulfills the order. [Webhook Handling](/guide/webhooks#listener-classes) shows one that checks the order and the amount first.

::: warning Don't fulfill on the redirect
The success URL (Checkout Sessions) or return URL (Elements) brings the customer back to show a message. They may close the tab before it loads, so fulfill orders from the webhook.
:::

A failed attempt sends no webhook. The payment intent goes back to `awaiting_payment_method`, and [`lastPaymentError`](/guide/error-handling#debugging-failed-payments) says why. [Payment Intent Statuses](/api/payment-intents#payment-intent-statuses) shows every status and how an intent moves between them.

## Further Reading

- [Supported Payment Methods](/guide/payment-methods) — What each method supports
- [Test Cards](/guide/test-cards) — Card numbers for test mode
