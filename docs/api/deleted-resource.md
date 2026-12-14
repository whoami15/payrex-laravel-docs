---
title: Deleted Resource
description: The DeletedResource object that PayRex for Laravel returns when you delete a customer, billing statement, line item, webhook endpoint or saved payment method.
---

# Deleted Resource

Deleting a customer, billing statement, line item, webhook endpoint or saved payment method returns a `DeletedResource`.

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$deleted = Payrex::customers()->delete('cus_xxxxx');

$deleted->id;       // 'cus_xxxxx'
$deleted->resource; // 'customer'
$deleted->deleted;  // true
```

**Example Response:**

```json
{
    "id": "cus_xxxxx",
    "resource": "customer",
    "deleted": true
}
```

## Deleted Resource Object

| Property | Type | Description |
|---|---|---|
| `id` | `string` | The ID of the deleted resource |
| `resource` | `?string` | The resource type, such as `customer` or `billing_statement` |
| `deleted` | `bool` | `true` when PayRex confirms the deletion |

## Further Reading

- [Customers API](/api/customers#delete-a-customer) — Delete a customer
- [Billing Statements API](/api/billing-statements#delete-a-billing-statement) — Delete a draft statement
- [Webhook Endpoints API](/api/webhooks-resource#delete-a-webhook-endpoint) — Delete a webhook endpoint
