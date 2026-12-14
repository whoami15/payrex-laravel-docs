---
title: Payments API
description: Retrieve payment details including billing info, fees, net amount, and payment method. Update description and metadata.
---

# Payments

A payment is one attempt to charge a payment method. PayRex creates it when the customer pays a payment intent; you never create one yourself.

Pass parameters as named arguments (`description:`, `metadata:`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Retrieve a Payment

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$payment = Payrex::payments()->retrieve('pay_xxxxx'); // [!code focus]

$payment->amount;                         // 4569600 // [!code focus:5]
$payment->fee;                            // 2500
$payment->netAmount;                      // 4549257
$payment->status;                         // PaymentStatus::Paid
$payment->refunded;                       // false
$payment->billing?->name;                 // 'Juan Dela Cruz'
$payment->paymentMethod?->type;           // PaymentMethodType::Card
$payment->paymentMethod['card']['brand']; // 'visa'
```

**Returns a [Payment](#payment-resource) resource.**

**Example Response:**

```json
{
    "id": "pay_xxxxx",
    "resource": "payment",
    "amount": 4569600,
    "amount_refunded": 0,
    "billing": {
        "name": "Juan Dela Cruz",
        "email": "juan@example.com",
        "phone": null,
        "address": {
            "line1": "123453",
            "line2": null,
            "city": "Pasay",
            "state": "Metro Manila",
            "postal_code": "1829",
            "country": "PH"
        }
    },
    "currency": "PHP",
    "description": null,
    "fee": 2500,
    "livemode": false,
    "metadata": null,
    "net_amount": 4549257,
    "payment_intent_id": "pi_xxxxx",
    "payment_method": {
        "type": "card",
        "card": {
            "first6": "424242",
            "last4": "4242",
            "brand": "visa"
        }
    },
    "status": "paid",
    "customer": null,
    "page_session": null,
    "refunded": false,
    "created_at": 1747235098,
    "updated_at": 1747263620
}
```

### Payment Method Object

`paymentMethod->type` is typed; the rest depends on the method and is read by array access (`$payment->paymentMethod['card']['last4']`).

**Card payment:**
```json
{
    "type": "card",
    "card": {
        "first6": "424242",
        "last4": "4242",
        "brand": "visa"
    }
}
```

**QR PH payment:**
```json
{
    "type": "qrph",
    "qrph": {
        "account_name": "Juan Dela Cruz",
        "last4_account_number": "7890",
        "account_institution": "BPIXXXXX",
        "account_institution_name": "BPI"
    }
}
```

**GCash payment:**
```json
{
    "type": "gcash",
    "gcash": {
        "account_name": "Juan Dela Cruz",
        "account_number": "09171234567"
    }
}
```

**Maya payment:**
```json
{
    "type": "maya",
    "maya": {
        "account_name": "Juan Dela Cruz",
        "account_number": "09171234567"
    }
}
```

### Page Session Object

Set when the payment came through PayRex Pages, with the custom fields and line items from that page; an empty array otherwise.

```json
{
    "custom_fields": [
        {
            "id": "cf_xxxxx",
            "name": "Company Name",
            "value": "Acme Corp"
        }
    ],
    "line_items": [
        {
            "id": "li_xxxxx",
            "price_id": "price_xxxxx",
            "price_amount": 99900,
            "price_description": "Monthly subscription",
            "product_id": "prod_xxxxx",
            "product_name": "Pro Plan",
            "product_description": "Full access to all features",
            "quantity": "1",
            "total_amount": 99900
        }
    ]
}
```

| Field | Type | Description |
|---|---|---|
| `custom_fields` | array | Custom fields collected from the customer during checkout |
| `custom_fields[].id` | string | Unique identifier of the custom field |
| `custom_fields[].name` | string | Name of the custom field |
| `custom_fields[].value` | string | Value provided by the customer |
| `line_items` | array | Products purchased (only for Pages with storefront template) |
| `line_items[].id` | string | Unique identifier of the line item |
| `line_items[].price_id` | string | Unique identifier of the Price resource |
| `line_items[].price_amount` | integer | Base amount of the Price resource in centavos |
| `line_items[].price_description` | string | Description of the Price resource |
| `line_items[].product_id` | string | ID of the Product resource |
| `line_items[].product_name` | string | Name of the Product resource |
| `line_items[].product_description` | string | Description of the Product resource |
| `line_items[].quantity` | string | Quantity selected by the customer |
| `line_items[].total_amount` | number | Quantity multiplied by price amount |

`pageSession` is a plain array, empty when the payment didn't come from PayRex Pages: `$payment->pageSession['custom_fields'] ?? []`.

## Update a Payment

Only `description` and `metadata` can change:

```php
$payment = Payrex::payments()->update(
    'pay_xxxxx',
    description: 'Order #1042',
    metadata: ['order_id' => '1042'],
);
```

**Returns a [Payment](#payment-resource) resource.**

## Payment Resource

Read each field as a property, such as `$payment->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$payment['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`pay_…`) |
| `resource` | `?string` | Always `payment` |
| `amount` | `?int` | Payment amount in centavos |
| `amountRefunded`<br><small>`amount_refunded`</small> | `?int` | Total refunded amount in centavos |
| `billing` | `?BillingDetails` | The billing details collected during payment |
| `currency` | `?string` | Three-letter ISO currency code |
| `description` | `?string` | Reference text |
| `fee` | `?int` | PayRex's fee, in centavos |
| `netAmount`<br><small>`net_amount`</small> | `?int` | What you receive after PayRex's deductions, in centavos |
| `paymentIntentId`<br><small>`payment_intent_id`</small> | `?string` | Associated payment intent ID |
| `paymentMethod`<br><small>`payment_method`</small> | `?PaymentMethodDetails` | Payment method details ([see below](#payment-method-object)); `type` is typed, the rest by array access |
| `status` | `?PaymentStatus` | `paid` or `failed` (see [PaymentStatus](/guide/enums#paymentstatus)) |
| `customer` | `?Customer` | The customer, when PayRex includes the object (sometimes partial) |
| `customerId`<br><small>`customer`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `pageSession`<br><small>`page_session`</small> | `array` | Details when the payment came from PayRex Pages ([see below](#page-session-object)); `[]` otherwise |
| `refunded` | `?bool` | Whether the payment has been refunded |
| `origin` | `?PaymentOrigin` | Where the payment came from (`api`, `billing_statement`, `pages`, …) |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

## Further Reading

- [Payment Intents API](/api/payment-intents) — The payment intent behind a payment
- [Refunds API](/api/refunds) — Refund a payment
- [Webhook Handling](/guide/webhooks) — Payment events
