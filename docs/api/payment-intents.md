---
title: Payment Intents API
description: Create, retrieve, update, cancel, capture, and attach saved payment methods to payment intents with PayRex for Laravel.
---

# Payment Intents

A payment intent tracks one payment from creation to completion. Create one before the customer pays, with [Elements](/guide/elements) or a [saved payment method](/guide/saved-payment-methods).

Pass parameters as named arguments in camelCase (`payment_methods` → `paymentMethods`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Payment Intent

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create( // [!code focus:6]
    amount: 10000, // ₱100.00
    paymentMethods: ['card', 'gcash'],
    description: 'Order #1042',
    metadata: ['order_id' => '1042'],
);
```

**Returns a [Payment Intent](#payment-intent-resource) resource.**

**Example Response:**

```json
{
    "id": "pi_xxxxx",
    "resource": "payment_intent",
    "amount": 10000,
    "amount_received": 0,
    "amount_capturable": 0,
    "client_secret": "pi_xxxxx_secret_xxxxx",
    "currency": "PHP",
    "description": "Order #1042",
    "last_payment_error": null,
    "latest_payment": null,
    "livemode": false,
    "metadata": {
        "order_id": "1042"
    },
    "next_action": null,
    "payment_method_options": {
        "card": {
            "capture_type": "automatic"
        }
    },
    "payment_methods": ["card", "gcash"],
    "statement_descriptor": null,
    "status": "awaiting_payment_method",
    "payment_method_id": null,
    "return_url": null,
    "capture_before_at": null,
    "customer": null,
    "created_at": 1700407880,
    "updated_at": 1700407880
}
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `amount` | integer | Yes | Amount in centavos, from `2000` (₱20.00) to `5999999999` (₱59,999,999.99) |
| `payment_methods` | array | No | `card`, `gcash`, `maya`, `billease`, `qrph`, `bdo_installment`, `shopeepay`. Default: every method enabled on your account |
| `currency` | string | No | Default: `PAYREX_CURRENCY` |
| `description` | string | No | Reference text |
| `statement_descriptor` | string | No | Text on the customer's card statement, up to 22 characters |
| `metadata` | object | No | Your own key-value pairs |
| `customer_id` | string | No | The customer (`cus_…`) |
| `payment_method_options` | object | No | Per-method options, below |

### Payment Method Options

```php
use LegionHQ\LaravelPayrex\Enums\CaptureType;

paymentMethodOptions: [
    'card' => [
        'capture_type' => CaptureType::Manual,
        'allowed_bins' => ['424242'],
        'allowed_funding' => ['credit'],
        'request_three_d_secure' => 'any',
    ],
],
```

The card options are explained in [Supported Payment Methods](/guide/payment-methods#card-options); BDO Installment takes `installment_types` and `payment_terms` ([details](/guide/payment-methods#bdo-installment-options)).

`capture_type: manual` holds a card payment until you [capture it](#capture-a-payment-intent); see [Hold then Capture](/guide/hold-then-capture).

## Retrieve a Payment Intent

```php
$paymentIntent = Payrex::paymentIntents()->retrieve('pi_xxxxx');

$paymentIntent->amount;          // 10000
$paymentIntent->amountReceived;  // 10000
$paymentIntent->status;          // PaymentIntentStatus::Succeeded
$paymentIntent->clientSecret;    // 'pi_xxxxx_secret_xxxxx'
$paymentIntent->paymentMethodId; // 'pm_xxxxx'
$paymentIntent->latestPaymentId; // 'pay_xxxxx'
```

**Returns a [Payment Intent](#payment-intent-resource) resource.**

## Retrieve by Client Secret

On a [return page](/guide/elements#without-a-saved-id), read the payment intent from the `payment_intent_client_secret` that PayRex adds to your `return_url`:

```php
$paymentIntent = Payrex::paymentIntents()
    ->retrieveByClientSecret('pi_xxxxx_secret_xxxxx');
```

The method takes the ID from the secret, retrieves the payment intent and compares its client secret with the one you passed. A value that isn't a client secret, or one that doesn't match, throws an `InvalidClientSecretException`; a malformed one is refused before any request is sent.

**Returns a [Payment Intent](#payment-intent-resource) resource.**

## Update a Payment Intent

Change the amount, description or customer of a payment intent that hasn't been paid.

```php
$paymentIntent = Payrex::paymentIntents()
    ->update('pi_xxxxx', amount: 15000);
```

**Returns a [Payment Intent](#payment-intent-resource) resource.**

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `amount` | integer | No | The new amount, in centavos |
| `description` | string | No | Reference text |
| `customer_id` | string | No | The customer (`cus_…`) |

## Cancel a Payment Intent

Stop the customer from paying, for example when the order is canceled. PayRex cancels only an intent that is `awaiting_payment_method` or `awaiting_capture`; for the latter it releases the [held funds](/guide/hold-then-capture).

```php
$paymentIntent = Payrex::paymentIntents()->cancel('pi_xxxxx');

$paymentIntent->status; // PaymentIntentStatus::Canceled
```

**Returns a [Payment Intent](#payment-intent-resource) resource.**

## Capture a Payment Intent

Charge a [held](/guide/hold-then-capture) card payment, once, for up to `amountCapturable`.

```php
$paymentIntent = Payrex::paymentIntents()
    ->capture('pi_xxxxx', amount: 10000);
```

Afterwards `amount` is unchanged, `amountReceived` is the captured amount and `amountCapturable` is `0`.

**Returns a [Payment Intent](#payment-intent-resource) resource.**

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `amount` | integer | Yes | Centavos to capture, at most `amountCapturable`; the rest of the hold is released |

## Attach a Saved Payment Method

Charge a payment method the customer [saved earlier](/guide/saved-payment-methods), without them present. The payment intent must belong to the customer who owns the method.

```php
$paymentIntent = Payrex::paymentIntents()->create(
    amount: 15000,
    customerId: $customerId,
);

$paymentIntent = Payrex::paymentIntents()->attach( // [!code focus:4]
    $paymentIntent->id,
    paymentMethodId: 'pm_xxxxx',
);

$paymentIntent->status; // PaymentIntentStatus::Processing
```

The intent is usually still `processing`; `PaymentIntentSucceeded` confirms the charge. The trait's [`chargeWithPayrex()`](/guide/billable-customer#saved-payment-methods) makes both calls.

**Returns a [Payment Intent](#payment-intent-resource) resource.**

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `payment_method_id` | string | Yes | The saved payment method (`pm_…`) |

## Payment Intent Resource

Read each field as a property, such as `$paymentIntent->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$paymentIntent['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`pi_…`) |
| `resource` | `?string` | Always `payment_intent` |
| `amount` | `?int` | The amount to collect, in centavos; a partial capture doesn't change it |
| `amountReceived`<br><small>`amount_received`</small> | `?int` | The amount captured so far, in centavos |
| `amountCapturable`<br><small>`amount_capturable`</small> | `?int` | The held amount you can still capture, in centavos |
| `clientSecret`<br><small>`client_secret`</small> | `?string` | Client secret for frontend use (see [Elements](/guide/elements)) |
| `currency` | `?string` | Three-letter ISO currency code |
| `description` | `?string` | Reference text |
| `status` | `?PaymentIntentStatus` | See [PaymentIntentStatus](/guide/enums#paymentintentstatus) |
| `paymentMethods`<br><small>`payment_methods`</small> | `array` | Allowed payment methods |
| `paymentMethodId`<br><small>`payment_method_id`</small> | `?string` | Attached payment method ID |
| `paymentMethodOptions`<br><small>`payment_method_options`</small> | `?PaymentMethodOptions` | Payment method configuration |
| `statementDescriptor`<br><small>`statement_descriptor`</small> | `?string` | Bank statement text |
| `customer` | `?Customer` | The customer, when PayRex includes the object |
| `customerId`<br><small>`customer`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `lastPaymentError`<br><small>`last_payment_error`</small> | `?PaymentError` | Failed payment details (`code`, `detail`) |
| `latestPayment`<br><small>`latest_payment`</small> | `?Payment` | The latest payment, when PayRex includes the object |
| `latestPaymentId`<br><small>`latest_payment`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `nextAction`<br><small>`next_action`</small> | `?NextAction` | Required action (`type`, `redirectUrl`) |
| `returnUrl`<br><small>`return_url`</small> | `?string` | Post-authentication redirect URL |
| `captureBeforeAt`<br><small>`capture_before_at`</small> | `?CarbonImmutable` | Deadline for capturing a held payment; after it, PayRex releases the hold |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Payment Intent Statuses

<PaymentIntentStatuses />

A card payment created with manual capture goes to `awaiting_capture` instead of `processing` and waits for [`capture()`](#capture-a-payment-intent); see [Hold then Capture](/guide/hold-then-capture).

| Status | Meaning |
|---|---|
| `awaiting_payment_method` | Created, or the last attempt failed; [`lastPaymentError`](/guide/error-handling#debugging-failed-payments) says why |
| `awaiting_next_action` | The customer has to authenticate or authorize in their wallet |
| `processing` | PayRex is completing the payment |
| `awaiting_capture` | A [held](/guide/hold-then-capture) card payment, waiting for `capture()` |
| `succeeded` | Paid |
| `canceled` | Canceled with `cancel()` |

## Further Reading

- [Choosing an Integration](/guide/choosing-an-integration) — The payment flow and its statuses
- [Webhook Handling](/guide/webhooks) — Fulfill orders from `payment_intent.succeeded`
