---
title: Billing Statements API
description: Create, finalize, send, void and list billing statements with PayRex for Laravel.
---

# Billing Statements

A billing statement is an itemized bill with a due date and a payment link. See the [Billing Statements guide](/guide/billing-statements-guide) for the whole flow.

Pass parameters as named arguments in camelCase (`customer_id` → `customerId`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Billing Statement

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$statement = Payrex::billingStatements()->create( // [!code focus:6]
    customerId: $user->ensurePayrexCustomerId(),
    description: 'February 2026 invoice',
    paymentSettings: ['payment_methods' => ['card', 'gcash']],
    metadata: ['invoice_id' => 'INV-001'],
);
```

A new statement is a `draft` without a due date or payment intent. The customer can pay it once you [finalize](#finalize-a-billing-statement) it. A draft can already have a `billingStatementUrl`; send customers there only once the statement is `open`.

**Returns a [Billing Statement](#billing-statement-resource) resource.**

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `customer_id` | `Customer`\|string | Yes | The customer, as an object or ID |
| `currency` | string | No | Default: `PHP`, the only currency PayRex supports |
| `description` | string | No | Reference text, copied to the payment intent on finalize |
| `billing_details_collection` | `BillingDetailsCollection`\|string | No | `always` (default) or `auto` |
| `metadata` | object | No | Key-value pairs, copied to the payment intent on finalize |
| `payment_settings` | `PaymentSettings`\|array | No | Payment methods and options, below |
| `payment_settings.payment_methods` | array | No | `card`, `gcash`, `maya`, `qrph`. Default: every enabled method |
| `payment_settings.payment_method_options` | object | No | Card options, below |

To save the payment method the customer pays with, pass `setup_future_usage` through `params:`. PayRex accepts it only on create and only as `on_session`, and doesn't list it in its API reference:

```php
$statement = Payrex::billingStatements()->create(
    customerId: $user->ensurePayrexCustomerId(),
    params: ['setup_future_usage' => 'on_session'],
);
```

### Payment Settings

Pass an array, as above, or a [`PaymentSettings`](/guide/response-data#typed-write-input-factories-make) object:

```php
use LegionHQ\LaravelPayrex\Data\CardOptions;
use LegionHQ\LaravelPayrex\Data\PaymentMethodOptions;
use LegionHQ\LaravelPayrex\Data\PaymentSettings;
use LegionHQ\LaravelPayrex\Enums\PaymentMethodType;

paymentSettings: PaymentSettings::make(
    paymentMethods: [
        PaymentMethodType::Card,
        PaymentMethodType::GCash,
        PaymentMethodType::Maya,
    ],
    paymentMethodOptions: PaymentMethodOptions::make(
        card: CardOptions::make(
            allowedBins: ['123456', '654321'],
            allowedFunding: ['credit', 'debit'],
        ),
    ),
),
```

On create, `payment_methods` takes `card`, `gcash`, `maya` and `qrph`; on update, `billease` too. BDO Installment isn't available. The statement's total must be ₱20.00 to ₱59,999,999.99.

## Retrieve a Billing Statement

```php
$statement = Payrex::billingStatements()->retrieve('bstm_xxxxx');

$statement->amount;              // 100000
$statement->status;              // BillingStatementStatus::Open
$statement->isOverdue();         // false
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

### Update Parameters {#parameters-1}

| Parameter | Type | Required | Description |
|---|---|---|---|
| `customer_id` | `Customer`\|string | No | Move the statement to another customer, as an object or ID |
| `description` | string | No | Reference text, copied to the payment intent on finalize |
| `due_at` | DateTimeInterface\|integer | No | The due date. Customers can still pay after it |
| `billing_details_collection` | `BillingDetailsCollection`\|string | No | `always` or `auto` |
| `metadata` | object | No | Key-value pairs, copied to the payment intent on finalize |
| `payment_settings` | `PaymentSettings`\|array | No | Payment methods and options, as on create |
| `payment_settings.payment_methods` | array | No | `card`, `gcash`, `maya`, `billease`, `qrph` |

## List Billing Statements

```php
$statements = Payrex::billingStatements()->list(limit: 10);

foreach ($statements as $statement) {
    $statement->status; // BillingStatementStatus
}

$paginator = Payrex::billingStatements()->paginate(perPage: 10);

// Every billing statement, in a LazyCollection that loads page by page
$statements = Payrex::billingStatements()->lazy();
```

**Returns a `PayrexCollection` of [Billing Statement](#billing-statement-resource) resources.** See [Pagination](/guide/pagination).

### List Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `limit` | int | No | Items per page, 1 to 100 |
| `before` | string | No | Items before this ID |
| `after` | string | No | Items after this ID |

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

Turn a draft into an `open` statement with a payment link and a payment intent. The draft needs a line item and a due date first; set the date with [`update()`](#update-a-billing-statement). The line items are locked afterwards.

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

PayRex answers this request with an empty body, so `send()` makes a second request to retrieve the statement it returns. If only the second one fails, you get an [`UnexpectedResponseException`](/guide/error-handling#unexpected-responses) that says the email was sent. Don't send the statement again; `retrieve()` it later if you need it.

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
    "billing_statement_number": "UAEONUMZ-0001",
    "billing_statement_url": "https://bill.payrexhq.com/b/…",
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

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`bstm_…`) |
| `resource` | `?string` | Always `billing_statement` |
| `amount` | `?int` | Total amount in centavos |
| `currency` | `?string` | Three-letter ISO currency code |
| `status` | `?BillingStatementStatus` | See [BillingStatementStatus](/guide/enums#billingstatementstatus) |
| `description` | `?string` | Reference text |
| `billingStatementUrl`<br><small>`billing_statement_url`</small> | `?string` | The payment page. Send customers there while the statement is `open` |
| `merchantId`<br><small>`merchant_id`</small> | `?string` | The ID of your PayRex account |
| `billingStatementMerchantName`<br><small>`billing_statement_merchant_name`</small> | `?string` | Merchant name on the statement |
| `billingStatementNumber`<br><small>`billing_statement_number`</small> | `?string` | Statement number, such as `A3EAXLGV-0001` |
| `billingDetailsCollection`<br><small>`billing_details_collection`</small> | `?BillingDetailsCollection` | When PayRex asks for billing details |
| `dueAt`<br><small>`due_at`</small> | `?CarbonImmutable` | When the statement is due; `null` until you set it |
| `finalizedAt`<br><small>`finalized_at`</small> | `?CarbonImmutable` | When the statement was finalized; `null` on drafts |
| `statementDescriptor`<br><small>`statement_descriptor`</small> | `?string` | Text on the customer's card statement |
| `lineItems`<br><small>`line_items`</small> | `array` | [BillingStatementLineItem](/api/billing-statement-line-items) objects; `[]` when there are none |
| `customer` | `?Customer` | The customer, when PayRex includes the object (sometimes partial) |
| `customerId`<br><small>`customer`, `customer_id`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `paymentIntent`<br><small>`payment_intent`</small> | `?PaymentIntent` | The payment intent, when PayRex includes the object (sometimes partial) |
| `paymentIntentId`<br><small>`payment_intent`</small> | `?string` | The ID, filled whether PayRex sent the object or only its ID |
| `paymentSettings`<br><small>`payment_settings`</small> | `?PaymentSettings` | [Payment methods and options](#payment-settings) |
| `setupFutureUsage`<br><small>`setup_future_usage`</small> | `?string` | `on_session` when set on create; otherwise `null` |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | `false` in test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `redirect()` | `PayrexRedirect` | Sends the customer to `billingStatementUrl`, from a Blade or an Inertia app. Throws a `LogicException` when there is no URL |
| `isDraft()` | `bool` | `status === BillingStatementStatus::Draft` |
| `isOpen()` | `bool` | `status === BillingStatementStatus::Open` |
| `isPaid()` | `bool` | `status === BillingStatementStatus::Paid` |
| `isVoid()` | `bool` | `status === BillingStatementStatus::Void` |
| `isUncollectible()` | `bool` | `status === BillingStatementStatus::Uncollectible` |
| `isOverdue()` | `bool` | Whether it is `open` and `dueAt` has passed |
| `canBeFinalized()` | `bool` | Whether it is a `draft` with a line item and a due date |
| `canBeVoided()` | `bool` | Whether it is `open` or `uncollectible` |
| `canBeMarkedUncollectible()` | `bool` | Whether it is `open` or `void` |

### Billing Statement Statuses

| Status | Meaning |
|---|---|
| `draft` | Being prepared; everything can change |
| `open` | Finalized, waiting for payment |
| `paid` | Paid |
| `void` | Canceled, no longer payable |
| `uncollectible` | Marked as not going to be paid |

A statement stays `open` after its due date, so the customer can still pay it. PayRex sends `billing_statement.overdue` 5 days after `dueAt`. The [status diagram](/guide/billing-statements-guide#statement-statuses) shows the transitions.

## Further Reading

- [Customers API](/api/customers) — The customer you bill
- [Billable Customer](/guide/billable-customer) — Link your users to PayRex customers
- [Webhook Handling](/guide/webhooks) — Billing statement events
