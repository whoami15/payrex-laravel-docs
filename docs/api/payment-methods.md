---
title: Payment Methods API
description: The saved payment method resource, and how to list and remove a customer's saved payment methods.
---

# Payment Methods

A payment method is a customer's saved GCash or Maya account, created when a [setup intent](/api/setup-intents) succeeds. PayRex can't retrieve one by ID; list them through the customer:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$methods = Payrex::customers()->paymentMethods('cus_xxxxx');

Payrex::customers()->deletePaymentMethod('cus_xxxxx', 'pm_xxxxx');
```

The [Customers API](/api/customers#list-saved-payment-methods) shows how to page through them. To charge one, [attach it](/api/payment-intents#attach-a-saved-payment-method) to a payment intent, or use the trait's [`chargeWithPayrex()`](/guide/saved-payment-methods).

**Example (test mode):**

```json
{
    "id": "pm_xxxxx",
    "resource": "payment_method",
    "type": "gcash",
    "details": {
        "status": "authorized",
        "phone": null
    },
    "billing_details": {
        "name": "Juan Dela Cruz",
        "email": "juan@example.com",
        "phone": null,
        "address": {
            "line1": null,
            "line2": null,
            "city": null,
            "state": null,
            "postal_code": null,
            "country": null
        }
    },
    "livemode": false,
    "metadata": null,
    "allow_redisplay": "unspecified",
    "created_at": 1794648689,
    "updated_at": 1794648690
}
```

## Payment Method Resource

Read each field as a property, such as `$method->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$method['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`pm_…`) |
| `resource` | `?string` | Always `payment_method` |
| `type` | `?PaymentMethodType` | `gcash`, `maya`, … |
| `details` | `array` | Method-specific details (for GCash: `status`, `phone`); `[]` when empty |
| `billingDetails`<br><small>`billing_details`</small> | `?BillingDetails` | Name, email, phone and address |
| `allowRedisplay`<br><small>`allow_redisplay`</small> | `?string` | Whether PayRex.js may show the method again (`unspecified`, …) |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `isCard()` | `bool` | Whether it is a card |
| `phone()` | `?string` | The phone number of a wallet, when PayRex includes it |
| `card()` | `?CardDetails` | The card's [details](/guide/response-data#nested-data); `null` for other methods |

PayRex saves only GCash and Maya accounts for now, so `card()` has nothing to return yet.

## Further Reading

- [Saved Payment Methods](/guide/saved-payment-methods) — The whole flow
