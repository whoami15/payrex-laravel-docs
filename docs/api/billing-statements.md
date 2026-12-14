---
title: Billing Statements API
description: Create, manage, and send billing statements with PayRex for Laravel.
---

# Billing Statements

A billing statement is an itemized bill with a due date and a payment link. See the [Billing Statements guide](/guide/billing-statements-guide) for the whole flow.

Pass parameters as named arguments in camelCase (`customer_id` → `customerId`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Billing Statement

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$statement = Payrex::billingStatements()->create( // [!code focus:6]
    customerId: $user->payrexCustomerId(),
    description: 'February 2026 invoice',
    paymentSettings: ['payment_methods' => ['card', 'gcash']],
    metadata: ['invoice_id' => 'INV-001'],
);
```

A new statement is a `draft`: `billingStatementUrl` and `paymentIntent` stay `null` until you [finalize](#finalize-a-billing-statement) it.

**Returns a [Billing Statement](#billing-statement-resource) resource.**

**Example Response:**

```json
{
    "id": "bstm_xxxxx",
    "resource": "billing_statement",
    "amount": 0,
    "currency": "PHP",
    "customer_id": "cus_xxxxx",
    "description": "February 2026 invoice",
    "status": "draft",
    "line_items": [],
    "livemode": false,
    "billing_statement_merchant_name": null,
    "billing_statement_number": null,
    "billing_statement_url": null,
    "finalized_at": null,
    "statement_descriptor": null,
    "customer": {
        "id": "cus_xxxxx",
        "name": "Juan Dela Cruz",
        "email": "juan@example.com"
    },
    "payment_intent": null,
    "metadata": {
        "invoice_id": "INV-001"
    },
    "payment_settings": {
        "payment_methods": ["card", "gcash"]
    },
    "setup_future_usage": null,
    "billing_details_collection": "always",
    "due_at": null,
    "created_at": 1721726975,
    "updated_at": 1721726975
}
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `customer_id` | string | Yes | The customer (`cus_…`) |
| `currency` | string | No | Default: `PAYREX_CURRENCY` |
| `description` | string | No | Reference text, copied to the payment intent on finalize |
| `billing_details_collection` | `BillingDetailsCollection`\|string | No | `always` (default) or `auto` |
| `metadata` | object | No | Key-value pairs, copied to the payment intent on finalize |
| `payment_settings` | object | No | Payment methods and options, below |
| `payment_settings.payment_methods` | array | No | `card`, `gcash`, `maya`, `qrph`. Default: every enabled method |
| `payment_settings.payment_method_options` | object | No | Card options, below |

### Payment Settings

```php
paymentSettings: [
    'payment_methods' => ['card', 'gcash', 'maya'],
    'payment_method_options' => [
        'card' => [
            'allowed_bins' => ['123456', '654321'],
            'allowed_funding' => ['credit', 'debit'],
        ],
    ],
],
```

On create, `payment_methods` takes `card`, `gcash`, `maya` and `qrph`; on update, `billease` too. BDO Installment isn't available. The statement's total must be ₱20.00 to ₱59,999,999.99.

## Retrieve a Billing Statement

```php
$statement = Payrex::billingStatements()->retrieve('bstm_xxxxx');

$statement->amount;              // 100000
$statement->status;              // BillingStatementStatus::Open
$statement->customerId;          // 'cus_xxxxx'
$statement->customer?->name;     // 'Juan Dela Cruz'
$statement->billingStatementUrl; // 'https://bill.payrexhq.com/b/…'
```

**Returns a [Billing Statement](#billing-statement-resource) resource.**

## Update a Billing Statement

```php
$statement = Payrex::billingStatements()->update(
    'bstm_xxxxx',
    description: 'Website maintenance, March 2026',
    dueAt: now()->addDays(45),
);
```

**Returns a [Billing Statement](#billing-statement-resource) resource.**

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `customer_id` | string | No | Move the statement to another customer (`cus_…`) |
| `description` | string | No | Reference text, copied to the payment intent on finalize |
| `due_at` | DateTimeInterface\|integer | No | The due date. Customers can still pay after it |
| `billing_details_collection` | `BillingDetailsCollection`\|string | No | `always` or `auto` |
| `metadata` | object | No | Key-value pairs, copied to the payment intent on finalize |
| `payment_settings` | object | No | Payment methods and options, as on create |
| `payment_settings.payment_methods` | array | No | `card`, `gcash`, `maya`, `billease`, `qrph` |

## List Billing Statements

```php
$statements = Payrex::billingStatements()->list(limit: 10);

foreach ($statements as $statement) {
    $statement->status; // BillingStatementStatus
}

$paginator = Payrex::billingStatements()->paginate(perPage: 10);

// Every billing statement, requesting the next page as you reach it (a LazyCollection)
$statements = Payrex::billingStatements()->lazy();
```

**Returns a `PayrexCollection` of [Billing Statement](#billing-statement-resource) resources.** See [Pagination](/guide/pagination).

## Delete a Billing Statement

```php
Payrex::billingStatements()->delete('bstm_xxxxx');
```

**Returns a [Deleted Resource](/api/deleted-resource).**

**Example Response:**

```json
{
    "id": "bstm_xxxxx",
    "resource": "billing_statement",
    "deleted": true
}
```

## Finalize a Billing Statement

Turn a draft into an `open` statement with a payment link and a payment intent. The line items are locked afterwards.

```php
$statement = Payrex::billingStatements()->finalize('bstm_xxxxx'); // [!code focus]

$statement->status;              // BillingStatementStatus::Open
$statement->billingStatementUrl; // 'https://bill.payrexhq.com/b/…'
```

**Returns a [Billing Statement](#billing-statement-resource) resource.**

## Send a Billing Statement

Email the payment link to the customer:

```php
$statement = Payrex::billingStatements()->send('bstm_xxxxx');
```

**Returns a [Billing Statement](#billing-statement-resource) resource.**

## Void a Billing Statement

Cancel a statement issued by mistake. Only `open` and `uncollectible` statements can be voided.

```php
$statement = Payrex::billingStatements()->void('bstm_xxxxx');

$statement->status; // BillingStatementStatus::Void
```

**Returns a [Billing Statement](#billing-statement-resource) resource.**

## Mark a Billing Statement Uncollectible

Record that a statement won't be paid. Only `open` and `void` statements qualify.

```php
$statement = Payrex::billingStatements()
    ->markUncollectible('bstm_xxxxx');

$statement->status; // BillingStatementStatus::Uncollectible
```

**Returns a [Billing Statement](#billing-statement-resource) resource.**

## Billing Statement Resource

Read each field as a property, such as `$statement->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$statement['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`bstm_…`) |
| `resource` | `?string` | Always `billing_statement` |
| `amount` | `?int` | Total amount in centavos |
| `currency` | `?string` | Three-letter ISO currency code |
| `status` | `?BillingStatementStatus` | See [BillingStatementStatus](/guide/enums#billingstatementstatus) |
| `description` | `?string` | Reference text |
| `billingStatementUrl`<br><small>`billing_statement_url`</small> | `?string` | Customer payment link (available when status is `open`) |
| `billingStatementMerchantName`<br><small>`billing_statement_merchant_name`</small> | `?string` | Merchant name on the statement |
| `billingStatementNumber`<br><small>`billing_statement_number`</small> | `?string` | Statement number, such as `A3EAXLGV-0001` |
| `billingDetailsCollection`<br><small>`billing_details_collection`</small> | `?BillingDetailsCollection` | When PayRex asks for billing details |
| `dueAt`<br><small>`due_at`</small> | `?CarbonImmutable` | Payment deadline; `null` on drafts |
| `finalizedAt`<br><small>`finalized_at`</small> | `?CarbonImmutable` | When the statement was finalized; `null` on drafts |
| `statementDescriptor`<br><small>`statement_descriptor`</small> | `?string` | Statement descriptor |
| `lineItems`<br><small>`line_items`</small> | `array` | [BillingStatementLineItem](/api/billing-statement-line-items) objects; `[]` when there are none |
| `customer` | `?Customer` | The customer, when PayRex includes the object (sometimes partial) |
| `customerId`<br><small>`customer`, `customer_id`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `paymentIntent`<br><small>`payment_intent`</small> | `?PaymentIntent` | The payment intent, when PayRex includes the object (sometimes partial) |
| `paymentIntentId`<br><small>`payment_intent`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `paymentSettings`<br><small>`payment_settings`</small> | `?PaymentSettings` | Payment method configuration |
| `setupFutureUsage`<br><small>`setup_future_usage`</small> | `?string` | `on_session` when set on create; otherwise `null` |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | `false` in test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Billing Statement Statuses

| Status | Meaning |
|---|---|
| `draft` | Being prepared; everything can change |
| `open` | Finalized, waiting for payment |
| `paid` | Paid |
| `void` | Canceled, no longer payable |
| `uncollectible` | Marked as not going to be paid |

A statement past its due date stays `open`, and the customer can still pay it. PayRex sends `billing_statement.overdue` 5 days after the due date.

The [status diagram](/guide/billing-statements-guide#statement-statuses) shows the transitions.

## Further Reading

- [Customers API](/api/customers) — The customer you bill
- [Billable Customer](/guide/billable-customer) — Link your users to PayRex customers
- [Webhook Handling](/guide/webhooks) — Billing statement events
