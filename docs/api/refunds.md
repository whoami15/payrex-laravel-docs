---
title: Refunds API
description: Create and update refunds with PayRex for Laravel.
---

# Refunds

A refund returns money from a payment to the customer's payment method, in full or in part. See the [Refunds guide](/guide/refunds).

Pass parameters as named arguments in camelCase (`payment_id` → `paymentId`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

::: warning QR Ph Payments
QR Ph (`qrph`) payments can't be refunded. See [which methods support refunds](/guide/payment-methods#available-methods).
:::

## Create a Refund

```php
use LegionHQ\LaravelPayrex\Enums\RefundReason;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$refund = Payrex::refunds()->create( // [!code focus:7]
    paymentId: 'pay_xxxxx',
    amount: 10000,
    reason: RefundReason::RequestedByCustomer,
    remarks: 'Customer changed their mind.',
    metadata: ['ticket_id' => 'SUP-001'],
);
```

**Returns a [Refund](#refund-resource) resource.**

**Example Response:**

```json
{
    "id": "re_xxxxx",
    "resource": "refund",
    "amount": 10000,
    "status": "succeeded",
    "currency": "PHP",
    "description": "",
    "reason": "requested_by_customer",
    "remarks": "Customer changed their mind.",
    "livemode": false,
    "metadata": {
        "ticket_id": "SUP-001"
    },
    "payment_id": "pay_xxxxx",
    "created_at": 1700407880,
    "updated_at": 1700407880
}
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `payment_id` | string | Yes | The payment to refund (`pay_…`) |
| `amount` | integer | Yes | Centavos to refund, up to what's left of the payment |
| `reason` | `RefundReason`\|string | Yes | Why you refund, below |
| `currency` | string | No | Default: `PAYREX_CURRENCY` |
| `description` | string | No | Reference text |
| `remarks` | string | No | A note, shown in the PayRex dashboard |
| `metadata` | object | No | Your own key-value pairs |

### Available Reasons

`reason` takes a `RefundReason` case or its value:

| Enum | Value |
|---|---|
| `RefundReason::Fraudulent` | `fraudulent` |
| `RefundReason::RequestedByCustomer` | `requested_by_customer` |
| `RefundReason::ProductOutOfStock` | `product_out_of_stock` |
| `RefundReason::ServiceNotProvided` | `service_not_provided` |
| `RefundReason::ProductWasDamaged` | `product_was_damaged` |
| `RefundReason::ServiceMisaligned` | `service_misaligned` |
| `RefundReason::WrongProductReceived` | `wrong_product_received` |
| `RefundReason::Others` | `others` |

## Update a Refund

Only `metadata` can change:

```php
$refund = Payrex::refunds()->update(
    're_xxxxx',
    metadata: ['ticket_id' => 'SUP-001'],
);
```

**Returns a [Refund](#refund-resource) resource.**

## Refund Resource

Read each field as a property, such as `$refund->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$refund['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`re_…`) |
| `resource` | `?string` | Always `refund` |
| `amount` | `?int` | Refund amount in centavos |
| `currency` | `?string` | Three-letter ISO currency code |
| `status` | `?RefundStatus` | See [RefundStatus](/guide/enums#refundstatus) |
| `paymentId`<br><small>`payment_id`</small> | `?string` | Associated payment ID |
| `reason` | `?RefundReason` | Refund reason |
| `description` | `?string` | Reference text |
| `remarks` | `?string` | Dashboard notes |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Refund Statuses

| Status | Description |
|---|---|
| `succeeded` | The money is back with the customer |
| `pending` | Still processing; `refund.updated` brings the final status |
| `failed` | Not processed, for example because the payment method is no longer valid |

## Further Reading

- [Payments API](/api/payments) — `amountRefunded` and `refunded`
- [Webhook Handling](/guide/webhooks) — Refund events
