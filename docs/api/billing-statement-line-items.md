---
title: Billing Statement Line Items API
description: Create, retrieve, update, and delete billing statement line items with PayRex for Laravel.
---

# Billing Statement Line Items

The items on a [billing statement](/api/billing-statements). You can add, change and delete them while the statement is a `draft`; finalizing locks them.

Pass parameters as named arguments in camelCase (`unit_price` → `unitPrice`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Line Item

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$lineItem = Payrex::billingStatementLineItems()->create( // [!code focus:6]
    billingStatementId: 'bstm_xxxxx',
    description: 'Web development, March 2026',
    unitPrice: 2500000, // ₱25,000.00
    quantity: 1,
);
```

**Returns a [Billing Statement Line Item](#billing-statement-line-item-resource) resource.**

**Example Response:**

```json
{
    "id": "bstm_li_xxxxx",
    "resource": "billing_statement_line_item",
    "description": "Web development, March 2026",
    "unit_price": 2500000,
    "quantity": 1,
    "billing_statement_id": "bstm_xxxxx",
    "livemode": false,
    "created_at": 1721726975,
    "updated_at": 1721726975
}
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `billing_statement_id` | `BillingStatement`\|string | Yes | The billing statement, as an object or ID |
| `description` | string | Yes | What the line is for, such as a product or service |
| `unit_price` | integer | Yes | The price of one unit, in centavos |
| `quantity` | integer | Yes | The number of units |

## Retrieve a Line Item

::: warning Not in PayRex's API reference
PayRex's own SDKs use `GET /billing_statement_line_items/:id`, but its API reference doesn't list it, so it may change.
:::

```php
$lineItem = Payrex::billingStatementLineItems()->retrieve('bstm_li_xxxxx');

$lineItem->description;   // 'Web development, March 2026'
$lineItem->totalAmount(); // 2500000
```

**Returns a [Billing Statement Line Item](#billing-statement-line-item-resource) resource.**

## Update a Line Item

```php
$lineItem = Payrex::billingStatementLineItems()->update(
    'bstm_li_xxxxx',
    quantity: 3,
);
```

**Returns a [Billing Statement Line Item](#billing-statement-line-item-resource) resource.**

### Update Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `description` | string | No | Updated line item description |
| `unit_price` | integer | No | Updated price per unit, in centavos |
| `quantity` | integer | No | Updated number of units |

## Delete a Line Item

```php
Payrex::billingStatementLineItems()->delete('bstm_li_xxxxx');
```

**Returns a [Deleted Resource](/api/deleted-resource).**

**Example Response:**

```json
{
    "id": "bstm_li_xxxxx",
    "resource": "billing_statement_line_item",
    "deleted": true
}
```

## Billing Statement Line Item Resource

Read each field as a property, such as `$lineItem->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$lineItem['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`bstm_li_…`) |
| `resource` | `?string` | Always `billing_statement_line_item` |
| `description` | `?string` | Line item description |
| `unitPrice`<br><small>`unit_price`</small> | `?int` | Price per unit in centavos |
| `quantity` | `?int` | Number of units |
| `billingStatementId`<br><small>`billing_statement_id`</small> | `?string` | Parent billing statement ID |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `totalAmount()` | `?int` | `unitPrice` times `quantity`, in centavos |

## Further Reading

- [Billing Statements Guide](/guide/billing-statements-guide) — From draft to paid
- [Webhook Handling](/guide/webhooks) — Line item events
