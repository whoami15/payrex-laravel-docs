---
title: Webhook Payloads
description: Real PayRex webhook payloads captured in test mode, for payment intents, refunds, setup intents, checkout sessions, billing statements and line items.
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

There are no samples for `payment.refunded` (PayRex didn't send it in a test-mode check), `payout.*`, `cash_balance.funds_available`, `billing_statement.will_be_due` and `billing_statement.overdue`. [`WebhookPayload::make()`](/guide/testing#building-payloads) builds any of them for your tests.

## Payment Intent Events

::: code-group

```json [payment_intent.succeeded]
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

```json [payment_intent.amount_capturable]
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

:::

## Refund Events

::: code-group

```json [refund.created]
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

```json [refund.updated]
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

:::

## Setup Intent Events

::: code-group

```json [setup_intent.succeeded]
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

:::

## Checkout Session Events

::: code-group

```json [checkout_session.expired]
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

:::

## Billing Statement Events

::: code-group

```json [billing_statement.created]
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

```json [billing_statement.updated]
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

```json [billing_statement.finalized]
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

```json [billing_statement.sent]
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

```json [billing_statement.paid]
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

```json [billing_statement.voided]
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

```json [billing_statement.marked_uncollectible]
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

```json [billing_statement.deleted]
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

:::

## Billing Statement Line Item Events

::: code-group

```json [billing_statement_line_item.created]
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

```json [billing_statement_line_item.updated]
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

```json [billing_statement_line_item.deleted]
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

:::

## Further Reading

- [Webhook Handling](/guide/webhooks) — Listeners, custom handling and duplicate deliveries
- [Enums — WebhookEventType](/guide/enums#webhookeventtype) — Every event type
