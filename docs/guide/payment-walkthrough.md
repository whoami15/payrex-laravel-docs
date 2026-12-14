---
title: Step Through a Payment
description: Follow a PayRex payment from your code to a paid order - the request, PayRex's response, the webhook and the listener, for paid, expired, refunded, held and canceled payments.
aside: false
---

# Step Through a Payment

Choose how the customer pays and how it ends, then go through the steps. Each one shows the code in your app or what PayRex sends, and the status of the payment and of your order at that point.

<!--@include: ../parts/payment-flow.md-->

The responses and webhooks are ones PayRex sent in test mode, shortened to the fields that matter here. IDs are placeholders, and the amounts and metadata are those of one example order. [Webhook Payloads](/guide/webhook-payloads) has the full ones.

## What Your Orders Table Needs

The steps change an order with a `status` and an integer `total` in centavos. To refund, capture or cancel later, it also keeps what PayRex sent back:

| Column | Holds | Used for |
|---|---|---|
| `payment_id` | The payment's ID (`pay_…`) | [Refunds](/guide/refunds) |
| `payment_intent_id` | The payment intent's ID (`pi_…`) | [Capturing or canceling](/guide/hold-then-capture) a held payment |
| `capture_before` | When a hold ends | Finding holds that expire soon |
| `amount_paid` | What you captured | A capture of less than the total |

All four are nullable, and the last three are only for held payments.

## Further Reading

- [Getting Started](/guide/getting-started) — Install the package and build the first of these flows
- [Choosing an Integration](/guide/choosing-an-integration) — PayRex's page, your own form or billing statements
- [Payment Intent Statuses](/api/payment-intents#payment-intent-statuses) — Every status and how a payment moves between them
