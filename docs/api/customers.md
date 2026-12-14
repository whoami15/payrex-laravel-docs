---
title: Customers API
description: Create, list, retrieve, update, and delete customers, and manage their saved payment methods, with PayRex for Laravel.
---

# Customers

A customer is the person you bill. You need one for [billing statements](/guide/billing-statements-guide) and [saved payment methods](/guide/saved-payment-methods); the [Billable Customer](/guide/billable-customer) trait links one to your `User` model.

Pass parameters as named arguments in camelCase (`billing_details` → `billingDetails`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Customer

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$customer = Payrex::customers()->create( // [!code focus:5]
    name: 'Juan Dela Cruz',
    email: 'juan@example.com',
    metadata: ['user_id' => '42'],
);
```

**Returns a [Customer](#customer-resource) resource.**

**Example Response:**

```json
{
    "id": "cus_xxxxx",
    "resource": "customer",
    "billing_statement_prefix": "PKYG9MA2",
    "billing": null,
    "email": "juan@example.com",
    "currency": "PHP",
    "livemode": false,
    "metadata": {
        "user_id": "42"
    },
    "name": "Juan Dela Cruz",
    "next_billing_statement_sequence_number": "1",
    "created_at": 1721726975,
    "updated_at": 1721726975
}
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `name` | string | Yes | Customer name |
| `email` | string | Yes | Customer email |
| `currency` | string | No | Default: `PAYREX_CURRENCY` |
| `billing_details` | `BillingDetails`\|array | No | Phone and address, below |
| `billing_statement_prefix` | string | No | Prefix of the customer's statement numbers (`ACME-0001`): 3 to 15 uppercase letters or digits. Default: random, such as `PKYG9MA2` |
| `next_billing_statement_sequence_number` | integer | No | The number of the customer's next statement |
| `metadata` | object | No | Your own key-value pairs |

### Billing Details Object

Pass an array, or a [`BillingDetails`](/guide/response-data#typed-write-input-factories-make) object. For a customer it holds only the phone and address, because `name` and `email` are parameters of their own:

```php
use LegionHQ\LaravelPayrex\Data\Address;
use LegionHQ\LaravelPayrex\Data\BillingDetails;

billingDetails: BillingDetails::make(
    phone: '+639171234567',
    address: Address::make(
        line1: '123 Main St',
        line2: 'Suite 456',
        city: 'Manila',
        state: 'NCR',
        postalCode: '1000',
        country: 'PH', // two-letter code
    ),
),
```

## Retrieve a Customer

```php
$customer = Payrex::customers()->retrieve('cus_xxxxx');

$customer->name;                   // 'Juan Dela Cruz'
$customer->email;                  // 'juan@example.com'
$customer->billingStatementPrefix; // 'PKYG9MA2'
```

**Returns a [Customer](#customer-resource) resource.**

## Update a Customer

```php
$customer = Payrex::customers()->update(
    'cus_xxxxx',
    name: 'Juan Dela Cruz Jr.',
    metadata: ['tier' => 'premium'],
);
```

**Returns a [Customer](#customer-resource) resource.**

### Update Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `name` | string | No | Updated customer name |
| `email` | string | No | Updated customer email |
| `currency` | string | No | Updated three-letter ISO currency code |
| `billing_details` | `BillingDetails`\|array | No | Updated phone and address |
| `billing_statement_prefix` | string | No | Updated statement number prefix (3 to 15 uppercase letters or digits) |
| `next_billing_statement_sequence_number` | integer | No | Updated sequence number for the next billing statement |
| `metadata` | object | No | Updated key-value pairs |

## List Customers

```php
$customers = Payrex::customers()->list(limit: 10);

// Filter by name, email or metadata, for example to find a customer
// whose PayRex ID you don't have
$customers = Payrex::customers()
    ->list(email: 'juan@example.com');
$customer = $customers->first();

// A Laravel CursorPaginator
$paginator = Payrex::customers()->paginate(perPage: 10);

// Every customer, in a LazyCollection that loads page by page
$customers = Payrex::customers()->lazy();
```

**Returns a `PayrexCollection` of [Customer](#customer-resource) resources.** See [Pagination](/guide/pagination).

### List Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `limit` | int | No | Items per page, 1 to 100 |
| `before` | string | No | Items before this ID |
| `after` | string | No | Items after this ID |
| `name` | string | No | Filter by name |
| `email` | string | No | Filter by email |
| `metadata` | object | No | Filter by metadata, such as `['internal_id' => '12345']` |

## Delete a Customer

```php
Payrex::customers()->delete('cus_xxxxx');
```

**Returns a [Deleted Resource](/api/deleted-resource).**

**Example Response:**

```json
{
    "id": "cus_xxxxx",
    "resource": "customer",
    "deleted": true
}
```

::: info Deleted customers
A deleted customer can still appear inside older resources, such as the `customer` of a payment, with `created_at: 0` (its `createdAt` is `null`).
:::

## List Saved Payment Methods

The payment methods a customer saved with a [setup intent](/api/setup-intents):

```php
$methods = Payrex::customers()->paymentMethods('cus_xxxxx');

foreach ($methods as $method) {
    $method->id;   // 'pm_xxxxx'
    $method->type; // PaymentMethodType::GCash
}

// A Laravel CursorPaginator
$paginator = Payrex::customers()
    ->paginatePaymentMethods('cus_xxxxx', perPage: 10);

// Every method, in a LazyCollection that loads page by page
$methods = Payrex::customers()->lazyPaymentMethods('cus_xxxxx');
```

`paymentMethods()` also takes `limit`, `before` and `after`. See [Pagination](/guide/pagination).

**Returns a `PayrexCollection` of [Payment Method](/api/payment-methods) resources.**

**Example Response (test mode):**

```json
{
    "resource": "list",
    "has_more": false,
    "data": [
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
    ]
}
```

## Delete a Saved Payment Method

```php
$deleted = Payrex::customers()
    ->deletePaymentMethod('cus_xxxxx', 'pm_xxxxx');

$deleted->deleted; // true
```

**Returns a [Deleted Resource](/api/deleted-resource).**

## Customer Resource

Read each field as a property, such as `$customer->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$customer['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`cus_…`) |
| `resource` | `?string` | Always `customer` |
| `name` | `?string` | Customer name |
| `email` | `?string` | Customer email |
| `currency` | `?string` | Three-letter ISO currency code |
| `billingStatementPrefix`<br><small>`billing_statement_prefix`</small> | `?string` | Billing statement number prefix |
| `nextBillingStatementSequenceNumber`<br><small>`next_billing_statement_sequence_number`</small> | `?string` | Next sequence number |
| `billing` | `?BillingDetails` | Phone and address details |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

## Further Reading

- [Billable Customer](/guide/billable-customer) — Link your users to PayRex customers
- [Billing Statements API](/api/billing-statements) — Bill a customer
