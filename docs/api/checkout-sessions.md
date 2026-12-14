---
title: Checkout Sessions API
description: Create, list, retrieve, and expire checkout sessions with PayRex for Laravel.
---

# Checkout Sessions

A checkout session is a payment page that PayRex hosts. See the [Checkout Sessions guide](/guide/checkout-sessions-guide) for the whole flow.

Pass parameters as named arguments in camelCase (`success_url` → `successUrl`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Checkout Session

```php
use LegionHQ\LaravelPayrex\Enums\BillingDetailsCollection;
use LegionHQ\LaravelPayrex\Enums\SubmitType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$session = Payrex::checkoutSessions()->create( // [!code focus:13]
    lineItems: [
        ['name' => 'Earbuds', 'amount' => 250000, 'quantity' => 2],
        ['name' => 'Charger', 'amount' => 89000, 'quantity' => 1],
    ],
    successUrl: route('checkout.success'),
    cancelUrl: route('checkout.cancel'),
    paymentMethods: ['card', 'gcash'],
    billingDetailsCollection: BillingDetailsCollection::Always,
    submitType: SubmitType::Pay,
    statementDescriptor: 'MYSTORE',
    metadata: ['order_id' => '1042'],
);

return $session->redirect();
```

**Returns a [Checkout Session](#checkout-session-resource) resource.**

**Example Response:**

```json
{
    "id": "cs_xxxxx",
    "resource": "checkout_session",
    "amount": 589000,
    "customer_id": null,
    "customer": null,
    "customer_reference_id": null,
    "client_secret": "cs_xxxxx_secret_xxxxx",
    "status": "active",
    "currency": "PHP",
    "line_items": [
        {
            "id": "cs_li_xxxxx",
            "resource": "checkout_session_line_item",
            "name": "Earbuds",
            "amount": 250000,
            "quantity": 2,
            "description": null,
            "image": null
        },
        {
            "id": "cs_li_yyyyy",
            "resource": "checkout_session_line_item",
            "name": "Charger",
            "amount": 89000,
            "quantity": 1,
            "description": null,
            "image": null
        }
    ],
    "livemode": false,
    "url": "https://checkout.payrexhq.com/c/cs_xxxxx_secret_xxxxx",
    "payment_intent": {
        "id": "pi_xxxxx",
        "amount": 589000,
        "client_secret": "pi_xxxxx_secret_xxxxx",
        "currency": "PHP",
        "description": null,
        "status": "awaiting_payment_method",
        "payment_methods": ["card", "gcash"],
        "payment_method_options": {
            "card": {
                "capture_type": "automatic"
            }
        },
        "livemode": false,
        "created_at": 1721726975,
        "updated_at": 1721726975
    },
    "metadata": {
        "order_id": "1042"
    },
    "success_url": "https://example.com",
    "cancel_url": "https://example.com",
    "payment_methods": ["card", "gcash"],
    "payment_method_options": {
        "card": {
            "capture_type": "automatic"
        }
    },
    "billing_details_collection": "always",
    "description": null,
    "submit_type": "pay",
    "statement_descriptor": "MYSTORE",
    "expires_at": 1721813375,
    "created_at": 1721726975,
    "updated_at": 1721726975
}
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `line_items` | array | Yes | The items, below. Their total must be ₱20.00 to ₱59,999,999.99 |
| `success_url` | string | Yes | Where PayRex sends the customer after paying |
| `cancel_url` | string | Yes | Where PayRex sends the customer if they go back |
| `currency` | string | No | Default: `PAYREX_CURRENCY` |
| `payment_methods` | array | No | The [methods](/guide/payment-methods#available-methods) to offer |
| `customer_id` | string | No | The customer (`cus_…`), also set on the session's payment intent |
| `customer_reference_id` | string | No | Your own reference, such as an order number |
| `description` | string | No | Reference text |
| `expires_at` | integer\|DateTimeInterface | No | When the session expires; default: 24 hours after creation |
| `billing_details_collection` | `BillingDetailsCollection`\|string | No | `always` asks for billing details, `auto` only when the method needs them |
| `submit_type` | `SubmitType`\|string | No | The button label: `pay` (default) or `donate` |
| `statement_descriptor` | string | No | Text on the card statement, up to 22 characters. Accepted by PayRex though missing from its reference |
| `payment_method_options` | object | No | [Per-method options](/api/payment-intents#payment-method-options), such as a card hold |
| `metadata` | object | No | Your own key-value pairs, copied to the payment intent |

### Line Item Fields

| Field | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | Product name |
| `amount` | integer | Yes | Price of one unit, in centavos |
| `quantity` | integer | Yes | Number of units |
| `description` | string | No | Product description |
| `image` | string | No | Product image URL |

## Retrieve a Checkout Session

```php
$session = Payrex::checkoutSessions()->retrieve('cs_xxxxx');

$session->status;          // CheckoutSessionStatus::Active
$session->url;             // 'https://checkout.payrexhq.com/…'
$session->amount;          // 100000
$session->paymentIntentId; // 'pi_xxxxx'
```

**Returns a [Checkout Session](#checkout-session-resource) resource.**

## List Checkout Sessions

::: warning Not in PayRex's API reference
`GET /checkout_sessions` works but PayRex does not document it, so it may change.
:::

```php
$sessions = Payrex::checkoutSessions()->list(limit: 10);

foreach ($sessions as $session) {
    $session->id;     // 'cs_xxxxx'
    $session->status; // CheckoutSessionStatus::Active
}

// a Laravel CursorPaginator
$paginator = Payrex::checkoutSessions()->paginate(perPage: 10);

// every checkout session, requesting the next page as you reach it (a LazyCollection)
$sessions = Payrex::checkoutSessions()->lazy();
```

Takes `limit`, `before` and `after`. See [Pagination](/guide/pagination). **Returns a `PayrexCollection` of [Checkout Session](#checkout-session-resource) resources.**

## Expire a Checkout Session

End an active session so it can't be paid anymore:

```php
$session = Payrex::checkoutSessions()->expire('cs_xxxxx');

$session->status; // CheckoutSessionStatus::Expired
```

**Returns a [Checkout Session](#checkout-session-resource) resource.**

## Checkout Session Resource

Read each field as a property, such as `$session->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$session['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`cs_…`) |
| `resource` | `?string` | Always `checkout_session` |
| `amount` | `?int` | Total amount in centavos |
| `clientSecret`<br><small>`client_secret`</small> | `?string` | Session client secret |
| `currency` | `?string` | Three-letter ISO currency code |
| `customer` | `?Customer` | The customer, when PayRex includes the object (sometimes partial) |
| `customerId`<br><small>`customer`, `customer_id`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `customerReferenceId`<br><small>`customer_reference_id`</small> | `?string` | Your own reference, such as an order number |
| `description` | `?string` | Reference text |
| `status` | `?CheckoutSessionStatus` | See [CheckoutSessionStatus](/guide/enums#checkoutsessionstatus) |
| `url` | `?string` | Checkout page URL (redirect customers here) |
| `lineItems`<br><small>`line_items`</small> | `array` | `CheckoutSessionLineItem` objects (`name`, `description`, `image`, `amount`, `quantity`); `[]` when there are none |
| `successUrl`<br><small>`success_url`</small> | `?string` | Post-payment success redirect |
| `cancelUrl`<br><small>`cancel_url`</small> | `?string` | Payment cancellation redirect |
| `paymentIntent`<br><small>`payment_intent`</small> | `?PaymentIntent` | The payment intent, when PayRex includes the object (sometimes partial) |
| `paymentIntentId`<br><small>`payment_intent`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `paymentMethods`<br><small>`payment_methods`</small> | `array` | Allowed payment methods |
| `paymentMethodOptions`<br><small>`payment_method_options`</small> | `?PaymentMethodOptions` | Payment method configuration |
| `billingDetailsCollection`<br><small>`billing_details_collection`</small> | `?BillingDetailsCollection` | When PayRex asks for billing details |
| `submitType`<br><small>`submit_type`</small> | `?SubmitType` | Pay button label (`pay` or `donate`) |
| `statementDescriptor`<br><small>`statement_descriptor`</small> | `?string` | Bank statement text |
| `expiresAt`<br><small>`expires_at`</small> | `?CarbonImmutable` | Expiration time, in UTC |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

`$session->redirect()` returns a response that sends the customer to `url`: a 303 redirect, or Inertia's external redirect for an Inertia visit. It throws a `LogicException` when the session has no `url`.

### Checkout Session Statuses

<CheckoutSessionStatuses />

| Status | Meaning |
|---|---|
| `active` | Open; the customer can pay at `url` |
| `completed` | Paid |
| `expired` | Ended with `expire()` or at `expiresAt`; can't be paid anymore |

## Further Reading

- [Choosing an Integration](/guide/choosing-an-integration) — Checkout Sessions, Elements or billing statements
- [Webhook Handling](/guide/webhooks) — Fulfill orders from `payment_intent.succeeded`
