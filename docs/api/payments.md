---
title: Payments API
description: Retrieve a PayRex payment in Laravel - its amount, fee, card or wallet details and what is left to refund - and update its metadata.
---

# Payments

A payment is one attempt to charge a payment method. PayRex creates it when the customer pays a payment intent; you never create one yourself.

Pass parameters as named arguments (`description:`, `metadata:`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Retrieve a Payment

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$payment = Payrex::payments()->retrieve('pay_xxxxx'); // [!code focus]

$payment->amount;              // 4569600 // [!code focus:9]
$payment->fee;                 // 2500
$payment->netAmount;           // 4567100
$payment->isPaid();            // true
$payment->refundableAmount();  // 4569600
$payment->billing?->name;      // 'Juan Dela Cruz'
$payment->paymentMethodType(); // PaymentMethodType::Card
$payment->card()?->brand;      // 'visa'
$payment->card()?->last4;      // '4242'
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
    "net_amount": 4567100,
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

`$payment->paymentMethod` says how the customer paid. Card and QR Ph details have their own objects; read the details of other methods as an array:

```php
$payment->paymentMethodType(); // PaymentMethodType::GCash

// Also first6, brand and approvalCode
$payment->card()?->last4;

// Also accountName, last4AccountNumber and accountInstitution
$payment->qrph()?->accountInstitutionName;

// Any other method
$payment->paymentMethod['gcash']['account_number'] ?? null;
```

PayRex sends these fields for each method:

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

**QR Ph payment:**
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

PayRex Pages are payment pages you make in the dashboard. A payment from one has the page's custom fields and line items in `pageSession`; for other payments it is an empty array.

```php
foreach ($payment->pageSessionCustomFields() as $field) {
    $field->name;  // 'Company Name'
    $field->value; // 'Acme Corp'
}

foreach ($payment->pageSessionLineItems() as $item) {
    $item->productName; // 'Pro Plan'
    $item->quantity;    // 1
    $item->totalAmount; // 99900
}
```

In PayRex's JSON:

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

### Update Parameters {#parameters}

| Parameter | Type | Required | Description |
|---|---|---|---|
| `description` | string | No | Reference text |
| `metadata` | object | No | Your own key-value pairs |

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
| `consolidatedNetAmount`<br><small>`consolidated_net_amount`</small> | `?int` | Sent with some payments, in centavos. PayRex doesn't document it |
| `consolidatedStatus`<br><small>`consolidated_status`</small> | `?string` | Sent with some payments. PayRex doesn't document it |
| `paymentIntentId`<br><small>`payment_intent_id`</small> | `?string` | Associated payment intent ID |
| `paymentMethod`<br><small>`payment_method`</small> | `?PaymentMethodDetails` | How the customer paid ([see above](#payment-method-object)) |
| `status` | `?PaymentStatus` | `paid` or `failed` (see [PaymentStatus](/guide/enums#paymentstatus)) |
| `customer` | `?Customer` | The customer, when PayRex includes the object (sometimes partial) |
| `customerId`<br><small>`customer`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `pageSession`<br><small>`page_session`</small> | `array` | Details when the payment came from PayRex Pages ([see above](#page-session-object)); `[]` otherwise |
| `refunded` | `?bool` | Whether any part is refunded. PayRex sets it to `true` for a partial refund too |
| `origin` | `?PaymentOrigin` | Where the payment came from (`api`, `billing_statement`, `pages`, …) |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `isPaid()` | `bool` | `status === PaymentStatus::Paid` |
| `isFailed()` | `bool` | `status === PaymentStatus::Failed` |
| `isRefunded()` | `bool` | Whether any part is refunded |
| `isFullyRefunded()` | `bool` | Whether the whole amount is refunded |
| `isPartiallyRefunded()` | `bool` | Whether a part is refunded, but not all of it |
| `refundableAmount()` | `int` | What is left to refund, in centavos; `0` when the payment isn't paid. It doesn't check whether the [payment method](/guide/payment-methods#available-methods) supports refunds |
| `paymentMethodType()` | `?PaymentMethodType` | The method the customer paid with |
| `card()` | `?CardDetails` | The card's details, for a card payment |
| `qrph()` | `?QrPhDetails` | The bank account's details, for a QR Ph payment |
| `pageSessionCustomFields()` | `array` | The [custom fields](#page-session-object) of a PayRex Pages payment, as `PageSessionCustomField` objects |
| `pageSessionLineItems()` | `array` | The [line items](#page-session-object) of a PayRex Pages payment, as `PageSessionLineItem` objects |

## Further Reading

- [Payment Intents API](/api/payment-intents) — The payment intent behind a payment
- [Refunds API](/api/refunds) — Refund a payment
- [Webhook Handling](/guide/webhooks) — Payment events
