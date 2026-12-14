---
title: Customer Sessions API
description: Create and retrieve customer sessions that let PayRex.js show and manage a customer's saved payment methods.
---

# Customer Sessions

A customer session tells PayRex.js what to do with a customer's saved payment methods: offer to save a new one, show the saved ones, let the customer remove them. PayRex requires one to show saved methods.

Pass parameters as named arguments in camelCase (`payment_intent_id` → `paymentIntentId`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Customer Session

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$session = Payrex::customerSessions()->create( // [!code focus:11]
    customerId: 'cus_xxxxx',
    paymentIntentId: 'pi_xxxxx',
    components: [
        'payment_element' => [
            'payment_method_save' => 'enabled',
            'payment_method_redisplay' => 'enabled',
            'payment_method_remove' => 'enabled',
        ],
    ],
);

$session->clientSecret; // for PayRex.js
```

**Returns a [Customer Session](#customer-session-resource) resource.**

**Example Response:**

```json
{
    "id": "cus_s_xxxxx",
    "resource": "customer_session",
    "customer_id": "cus_xxxxx",
    "client_secret": "cus_s_xxxxx_secret_xxxxx",
    "livemode": false,
    "components": [
        {
            "component": "payment_element",
            "feature": "payment_method_edit",
            "value": "disabled"
        },
        {
            "component": "payment_element",
            "feature": "payment_method_redisplay",
            "value": "enabled"
        },
        {
            "component": "payment_element",
            "feature": "payment_method_remove",
            "value": "enabled"
        },
        {
            "component": "payment_element",
            "feature": "payment_method_save",
            "value": "enabled"
        }
    ],
    "expired": false,
    "customer": {
        "id": "cus_xxxxx"
    },
    "expired_at": 1794646027,
    "created_at": 1794559627,
    "updated_at": 1794559627
}
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `customer_id` | `Customer`\|string | Yes | The customer, as an object or ID |
| `payment_intent_id` | `PaymentIntent`\|string | No | The payment intent being paid, as an object or ID |
| `components.payment_element.payment_method_save` | string | No | Offer to save a new method: `enabled` or `disabled` (default) |
| `components.payment_element.payment_method_redisplay` | string | No | Show saved methods: `enabled` or `disabled` (default) |
| `components.payment_element.payment_method_remove` | string | No | Let the customer remove saved methods: `enabled` or `disabled` (default) |

PayRex's reference lists only `customer_id`; the other parameters worked in test mode.

## Retrieve a Customer Session

::: warning Not in PayRex's API reference
`GET /customer_sessions/:id` works but PayRex does not document it, so it may change.
:::

```php
$session = Payrex::customerSessions()->retrieve('cus_s_xxxxx');

$session->isExpired(); // true once expiredAt has passed
$session->expired;     // false
$session->expiredAt;   // CarbonImmutable
```

**Returns a [Customer Session](#customer-session-resource) resource.**

## Customer Session Resource

Read each field as a property, such as `$session->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$session['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`cus_s_…`) |
| `resource` | `?string` | Always `customer_session` |
| `customer` | `?Customer` | The customer, when PayRex includes the object (sometimes partial) |
| `customerId`<br><small>`customer`, `customer_id`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `clientSecret`<br><small>`client_secret`</small> | `?string` | Secret for PayRex.js |
| `components` | `array` | `CustomerSessionComponent` objects (`component`, `feature`, `value`) |
| `expired` | `?bool` | Whether the session has expired |
| `expiredAt`<br><small>`expired_at`</small> | `?CarbonImmutable` | When the session expires |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `isExpired()` | `bool` | Whether the session has expired, also when `expiredAt` has passed since you retrieved it |

## Further Reading

- [Saved Payment Methods](/guide/saved-payment-methods) — The whole flow
- [Billable Customer](/guide/billable-customer#saved-payment-methods) — `createPayrexCustomerSession()`
