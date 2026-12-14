---
title: Setup Intents API
description: Create, retrieve, and cancel setup intents to save a customer's GCash or Maya account for future payments.
---

# Setup Intents

A setup intent saves a customer's payment method for later. You create it on your server, the customer completes it with PayRex.js, and the result is a [payment method](/api/payment-methods) on the [customer](/api/customers). The [Saved Payment Methods guide](/guide/saved-payment-methods) walks through it.

::: warning Closed beta
PayRex lists setup intents as a closed beta for GCash and Maya; cards aren't supported yet. Test mode works; for live mode, ask PayRex (`helloworld@payrex.com`).
:::

Pass parameters as named arguments in camelCase (`payment_methods` → `paymentMethods`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Setup Intent

```php
use LegionHQ\LaravelPayrex\Enums\PaymentMethodType;
use LegionHQ\LaravelPayrex\Enums\SetupIntentUsage;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$setupIntent = Payrex::setupIntents()->create( // [!code focus:10]
    customerId: 'cus_xxxxx',
    paymentMethods: [
        PaymentMethodType::GCash,
        PaymentMethodType::Maya,
    ],
    usage: SetupIntentUsage::OffSession,
    description: 'Save for later',
    metadata: ['plan' => 'pro'],
);

return ['client_secret' => $setupIntent->clientSecret];
```

**Returns a [Setup Intent](#setup-intent-resource) resource.**

**Example Response:**

```json
{
    "id": "si_xxxxx",
    "resource": "setup_intent",
    "livemode": false,
    "client_secret": "si_xxxxx_secret_xxxxx",
    "next_action": null,
    "payment_methods": [
        "gcash",
        "maya"
    ],
    "return_url": null,
    "status": "awaiting_payment_method",
    "usage": "off_session",
    "customer": {
        "id": "cus_xxxxx",
        "resource": "customer",
        "billing": null,
        "billing_statement_prefix": "A3SXOAW5",
        "currency": "PHP",
        "email": "juan@example.com",
        "livemode": false,
        "name": "Juan Dela Cruz",
        "next_billing_statement_sequence_number": "1",
        "metadata": {
            "internal_id": "42"
        },
        "created_at": 1794559626,
        "updated_at": 1794559626
    },
    "description": "Save for later",
    "metadata": {
        "plan": "pro"
    },
    "payment_method_id": null,
    "created_at": 1794559626,
    "updated_at": 1794559626
}
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `customer_id` | `Customer`\|string | Yes | The customer to save the method for, as an object or ID |
| `payment_methods` | array | No | Methods the customer may save: `gcash`, `maya` |
| `usage` | `SetupIntentUsage`\|string | No | `on_session` (default): the customer is present for future payments. `off_session`: you charge without the customer present |
| `description` | string | No | Reference text |
| `metadata` | object | No | Key-value pairs |

## Retrieve a Setup Intent

```php
$setupIntent = Payrex::setupIntents()->retrieve('si_xxxxx');

$setupIntent->status;          // SetupIntentStatus::Succeeded
$setupIntent->paymentMethodId; // 'pm_xxxxx' once a method is saved
```

**Returns a [Setup Intent](#setup-intent-resource) resource.**

## Retrieve by Client Secret

On your return page, read the setup intent from the `setup_intent_client_secret` that PayRex adds to your `return_url`:

```php
$setupIntent = Payrex::setupIntents()
    ->retrieveByClientSecret('si_xxxxx_secret_xxxxx');
```

Like [the payment intent method](/api/payment-intents#retrieve-by-client-secret), it throws an `InvalidClientSecretException` for a value that isn't the client secret of one of your setup intents.

**Returns a [Setup Intent](#setup-intent-resource) resource.**

## Cancel a Setup Intent

```php
$setupIntent = Payrex::setupIntents()->cancel('si_xxxxx');

$setupIntent->status; // SetupIntentStatus::Canceled
```

**Returns a [Setup Intent](#setup-intent-resource) resource.**

**Example Response:**

```json
{
    "id": "si_xxxxx",
    "resource": "setup_intent",
    "livemode": false,
    "client_secret": "si_xxxxx_secret_xxxxx",
    "next_action": null,
    "payment_methods": [
        "gcash",
        "maya"
    ],
    "return_url": null,
    "status": "canceled",
    "usage": "off_session",
    "customer": {
        "id": "cus_xxxxx",
        "resource": "customer",
        "billing": null,
        "billing_statement_prefix": "A3SXOAW5",
        "currency": "PHP",
        "email": "juan@example.com",
        "livemode": false,
        "name": "Juan Dela Cruz",
        "next_billing_statement_sequence_number": "1",
        "metadata": {
            "internal_id": "42"
        },
        "created_at": 1794559626,
        "updated_at": 1794559626
    },
    "description": "Save for later",
    "metadata": {
        "plan": "pro"
    },
    "payment_method_id": null,
    "created_at": 1794559626,
    "updated_at": 1794559631
}
```

## Setup Intent Resource

Read each field as a property, such as `$setupIntent->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$setupIntent['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`si_…`) |
| `resource` | `?string` | Always `setup_intent` |
| `clientSecret`<br><small>`client_secret`</small> | `?string` | Secret for PayRex.js |
| `status` | `?SetupIntentStatus` | See [Setup Intent Statuses](#setup-intent-statuses) |
| `usage` | `?SetupIntentUsage` | `on_session` or `off_session` |
| `paymentMethods`<br><small>`payment_methods`</small> | `array` | Methods the customer may save |
| `paymentMethodId`<br><small>`payment_method_id`</small> | `?string` | The saved payment method, once saving succeeded |
| `nextAction`<br><small>`next_action`</small> | `?NextAction` | What the customer has to do next. `nextAction?->redirectUrl` is where they approve it |
| `returnUrl`<br><small>`return_url`</small> | `?string` | Where the customer returns after authorizing |
| `customer` | `?Customer` | The customer |
| `customerId`<br><small>`customer`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `description` | `?string` | Reference text |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `isSucceeded()` | `bool` | `status === SetupIntentStatus::Succeeded` |
| `isCanceled()` | `bool` | `status === SetupIntentStatus::Canceled` |
| `isAwaitingPaymentMethod()` | `bool` | `status === SetupIntentStatus::AwaitingPaymentMethod` |
| `isProcessing()` | `bool` | `status === SetupIntentStatus::Processing` |
| `requiresAction()` | `bool` | `status` is `AwaitingAction` or `AwaitingNextAction` |
| `canBeCanceled()` | `bool` | Whether the status is `awaiting_payment_method`, the only one PayRex cancels |
| `paymentMethodTypes()` | `list<PaymentMethodType>` | `paymentMethods` as enum cases |

### Setup Intent Statuses

| Status | Meaning |
|---|---|
| `awaiting_payment_method` | Created, or the last attempt failed |
| `awaiting_action` | The customer has to approve in their wallet. PayRex's docs call it `awaiting_next_action`; `requiresAction()` covers both |
| `processing` | PayRex is saving the payment method |
| `succeeded` | Saved; PayRex also sends a `setup_intent.succeeded` [webhook](/guide/webhooks) |
| `canceled` | Canceled with `cancel()` |

## Further Reading

- [Billable Customer](/guide/billable-customer#saved-payment-methods) — Create a setup intent for a user
