---
title: Payment Intents API
description: Create, retrieve, update, cancel and capture payment intents, and charge saved payment methods, with PayRex for Laravel.
---

# Payment Intents

A payment intent tracks one payment from creation to completion. Create one before the customer pays, with [Elements](/guide/elements) or a [saved payment method](/guide/saved-payment-methods).

Pass parameters as named arguments in camelCase (`payment_methods` → `paymentMethods`), or use the [builder](#fluent-payment-intent-builder). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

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

### Payment Intent Builder {#fluent-payment-intent-builder}

`Payrex::paymentIntent($amount)` builds the same request step by step, which helps when some options depend on a condition. On a [Billable Customer](/guide/billable-customer), use `$user->payrexPaymentIntent($amount)`:

```php
use LegionHQ\LaravelPayrex\Enums\InstallmentType;
use LegionHQ\LaravelPayrex\Enums\PaymentMethodType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntent(10000) // ₱100.00 // [!code focus:9]
    ->paymentMethods([PaymentMethodType::Card, PaymentMethodType::GCash])
    ->forCustomer($user)
    ->description('Order #1042')
    ->statementDescriptor('MYSTORE')
    ->when($holdFunds, fn ($builder) => $builder->manualCapture())
    ->bdoInstallment([InstallmentType::Regular], [3, 6, 12])
    ->withMetadata('order_id', $order->id)
    ->create();
```

| Builder method | Purpose |
|---|---|
| `paymentMethods(iterable $paymentMethods)` | The [methods](/guide/payment-methods#available-methods) to offer, as an array or `Collection` |
| `currency(string $currency)` | Another currency than `PAYREX_CURRENCY` |
| `description(string $description)` | Reference text |
| `statementDescriptor(string $descriptor)` | Text on the card statement: 5 to 22 Latin characters with at least one letter, and none of `< > \ ' " *` |
| `forCustomer(Customer\|Model\|string $customer)` | The customer: a [billable model](/guide/billable-customer), a `Customer` or its ID. `create()` first creates the PayRex customer when the model has none |
| `paymentMethodOptions(PaymentMethodOptions\|array $options)` | [Options per method](/api/payment-intents#payment-method-options), added to the ones already set |
| `manualCapture()` | [Hold](/guide/hold-then-capture) card payments instead of charging them right away |
| `allowedBins(array $bins)` | Accept only cards that start with these digits |
| `allowedFunding(array $funding)` | Accept only `credit` or `debit` cards |
| `bdoInstallment(?array $installmentTypes = null, ?array $paymentTerms = null)` | The BDO [installment types and terms](/guide/payment-methods#bdo-installment-options) to offer |
| `metadata(array $metadata)` / `withMetadata(string $key, scalar $value)` | Add your own key-value pairs |
| `withParam(string $key, mixed $value)` | Add a PayRex parameter that has no method here, by PayRex's name |
| `toArray()` | The parameters so far, without sending a request |
| `create()` | Create the payment intent and return it |

The builder also has Laravel's `when()`, `unless()`, `dump()` and `dd()`. An amount with a decimal point, or an empty customer ID, throws an `InvalidArgumentException`.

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
| `statement_descriptor` | string | No | Text on the customer's card statement: 5 to 22 Latin characters with at least one letter, and none of `< > \ ' " *` |
| `metadata` | object | No | Your own key-value pairs |
| `customer_id` | `Customer`\|string | No | The customer, as an object or ID |
| `payment_method_options` | `PaymentMethodOptions`\|array | No | Options per method, below |

### Payment Method Options

Pass an array with the keys below, or a [`PaymentMethodOptions`](/guide/response-data#typed-write-input-factories-make) object:

```php
use LegionHQ\LaravelPayrex\Data\BdoInstallmentOptions;
use LegionHQ\LaravelPayrex\Data\CardOptions;
use LegionHQ\LaravelPayrex\Data\PaymentMethodOptions;
use LegionHQ\LaravelPayrex\Enums\CaptureType;
use LegionHQ\LaravelPayrex\Enums\InstallmentType;

paymentMethodOptions: PaymentMethodOptions::make(
    card: CardOptions::make(
        captureType: CaptureType::Manual,
        allowedBins: ['424242'],
        allowedFunding: ['credit', 'debit'],
    ),
    bdoInstallment: BdoInstallmentOptions::make(
        installmentTypes: [InstallmentType::Regular, InstallmentType::Zero],
        paymentTerms: [3, 6, 12],
    ),
),
```

| Nested option | Type | Description |
|---|---|---|
| `card.capture_type` | `CaptureType`\|string | `automatic` (default) or `manual` ([Hold then Capture](/guide/hold-then-capture)) |
| `card.allowed_bins` | array of strings | Accept only cards that start with these digits |
| `card.allowed_funding` | array of strings | Accept only `credit` or `debit` cards |
| `bdo_installment.installment_types` | array of `InstallmentType`\|string | `regular`, `zero`, `regular_holiday`, `zero_holiday` |
| `bdo_installment.payment_terms` | array of integers | Months: `3`, `6`, `9`, `12`, `18`, `24`, `36` |

[Payment Methods](/guide/payment-methods#card-options) explains each option. On the payment intent you get back, read them from `$paymentIntent->paymentMethodOptions?->card` and `?->bdoInstallment`.

## Retrieve a Payment Intent

```php
$paymentIntent = Payrex::paymentIntents()->retrieve('pi_xxxxx');

$paymentIntent->amount;          // 10000
$paymentIntent->amountReceived;  // 10000
$paymentIntent->isSucceeded();   // true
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

The secret comes from the URL, so anyone can change it. A value that isn't the client secret of one of your payment intents throws an `InvalidClientSecretException`.

**Returns a [Payment Intent](#payment-intent-resource) resource.**

## Update a Payment Intent

Change the amount, description or customer of a payment intent that hasn't been paid.

```php
$paymentIntent = Payrex::paymentIntents()
    ->update('pi_xxxxx', amount: 15000);
```

**Returns a [Payment Intent](#payment-intent-resource) resource.**

### Update Parameters {#parameters-1}

| Parameter | Type | Required | Description |
|---|---|---|---|
| `amount` | integer | No | The new amount, in centavos |
| `description` | string | No | Reference text |
| `customer_id` | `Customer`\|string | No | The customer, as an object or ID |

## Cancel a Payment Intent

Stop the customer from paying, for example when the order is canceled. PayRex cancels only an intent that is `awaiting_payment_method` or `awaiting_capture`; for the latter it releases the [held funds](/guide/hold-then-capture).

```php
$paymentIntent = Payrex::paymentIntents()->cancel('pi_xxxxx');

$paymentIntent->isCanceled(); // true
```

**Returns a [Payment Intent](#payment-intent-resource) resource.**

## Capture a Payment Intent

Charge a [held](/guide/hold-then-capture) card payment. You can capture once, for the whole held amount or for less; PayRex releases the rest:

```php
// The whole held amount
$paymentIntent = Payrex::paymentIntents()->capture('pi_xxxxx');

// ₱50.00 of it
$paymentIntent = Payrex::paymentIntents()
    ->capture('pi_xxxxx', amount: 5000);
```

Without `amount:`, the package first retrieves the payment intent to read `amountCapturable`, and throws an [`InvalidStateException`](/guide/error-handling#invalid-state) when there is nothing to capture. Afterwards `amount` is unchanged, `amountReceived` is the captured amount and `amountCapturable` is `0`.

**Returns a [Payment Intent](#payment-intent-resource) resource.**

### Capture Parameters {#parameters-2}

| Parameter | Type | Required | Description |
|---|---|---|---|
| `amount` | integer | No | Centavos to capture, at most `amountCapturable`. Default: all of it |

## Attach a Saved Payment Method

Charge a payment method the customer [saved earlier](/guide/saved-payment-methods), without them present. Take its ID from your own database, not from the request: PayRex doesn't say whether it refuses a method that belongs to another customer.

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

### Attach Parameters {#parameters-3}

| Parameter | Type | Required | Description |
|---|---|---|---|
| `payment_method_id` | `PaymentMethod`\|string | Yes | The saved payment method, as an object or ID |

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
| `paymentMethodOptions`<br><small>`payment_method_options`</small> | `?PaymentMethodOptions` | [Options per method](#payment-method-options) (`card`, `bdoInstallment`) |
| `statementDescriptor`<br><small>`statement_descriptor`</small> | `?string` | Bank statement text |
| `customer` | `?Customer` | The customer, when PayRex includes the object |
| `customerId`<br><small>`customer`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `lastPaymentError`<br><small>`last_payment_error`</small> | `?PaymentError` | Failed payment details (`code`, `detail`) |
| `latestPayment`<br><small>`latest_payment`</small> | `?Payment` | The latest payment, when PayRex includes the object |
| `latestPaymentId`<br><small>`latest_payment`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `nextAction`<br><small>`next_action`</small> | `?NextAction` | What the customer has to do next. `nextAction?->redirectUrl` is where they approve the payment |
| `returnUrl`<br><small>`return_url`</small> | `?string` | Post-authentication redirect URL |
| `captureBeforeAt`<br><small>`capture_before_at`</small> | `?CarbonImmutable` | Deadline for capturing a held payment; after it, PayRex releases the hold |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `isSucceeded()` | `bool` | `status === PaymentIntentStatus::Succeeded` |
| `isCanceled()` | `bool` | `status === PaymentIntentStatus::Canceled` |
| `isAwaitingPaymentMethod()` | `bool` | `status === PaymentIntentStatus::AwaitingPaymentMethod` |
| `isAwaitingCapture()` | `bool` | `status === PaymentIntentStatus::AwaitingCapture` |
| `isProcessing()` | `bool` | `status === PaymentIntentStatus::Processing` |
| `requiresAction()` | `bool` | `status === PaymentIntentStatus::AwaitingNextAction` |
| `hasFailed()` | `bool` | Whether the last attempt failed and the intent waits for another one; `lastPaymentError` says why |
| `canBeCaptured()` | `bool` | Whether there is a held amount and `captureBeforeAt` hasn't passed |
| `canBeCanceled()` | `bool` | Whether the status is one PayRex cancels: `awaiting_payment_method` or `awaiting_capture` |
| `paymentMethodTypes()` | `list<PaymentMethodType>` | `paymentMethods` as enum cases |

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
