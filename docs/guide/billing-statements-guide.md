---
title: Billing Statements
description: Bill a customer with an itemized PayRex billing statement and a payment link, from draft to paid, in Laravel.
---

# Billing Statements

A billing statement is an itemized bill with a payment link. You create it for a customer, add line items, finalize it, and PayRex emails the customer a link to pay by the due date. For payments the customer makes right away, use [Checkout Sessions](/guide/checkout-sessions-guide) or [Elements](/guide/elements).

## Steps to Bill a Customer

1. **Create a draft** for a customer, with line items and a due date.
2. **Finalize and send it.** Finalizing makes it `open` and gives it a payment link; sending emails the link to the customer.
3. **Confirm payment from the webhook.** PayRex sends `billing_statement.paid` when the customer pays.

## Step 1: Create a Draft

A statement needs a PayRex customer; the [Billable Customer](/guide/billable-customer) trait gives you `$user->payrexCustomerId()`.

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$statement = Payrex::billingStatements()->create( // [!code focus:5]
    customerId: $user->payrexCustomerId(),
    paymentSettings: ['payment_methods' => ['card', 'gcash']],
    metadata: ['invoice_id' => $invoice->id],
);

Payrex::billingStatementLineItems()->create( // [!code focus:6]
    billingStatementId: $statement->id,
    description: 'Consulting, February 2026',
    unitPrice: 500000, // centavos, per unit
    quantity: 2,
);

$statement = Payrex::billingStatements()->update(
    $statement->id,
    dueAt: now()->addDays(30),
);
```

While the statement is a draft you can change it and its [line items](/api/billing-statement-line-items) freely.

## Step 2: Finalize and Send

```php
$statement = Payrex::billingStatements()->finalize($statement->id); // [!code focus]

$statement->status;              // BillingStatementStatus::Open
$statement->billingStatementUrl; // 'https://bill.payrexhq.com/b/…'

Payrex::billingStatements()->send($statement->id); // [!code focus]
```

Finalizing locks the line items and creates the statement's payment intent. `send()` emails the customer the payment link; you can also share `billingStatementUrl` yourself.

## Step 3: Confirm Payment from the Webhook

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementPaid;

Event::listen(function (BillingStatementPaid $event) { // [!code focus:9]
    $statement = $event->data();

    Invoice::query()
        ->whereKey($statement->metadata['invoice_id'] ?? null)
        ->where('status', 'open')
        ->where('total', $statement->amount)
        ->update(['status' => 'paid']);
});
```

The query changes the invoice only while it is `open` and only when the statement's amount matches its total, so a repeated webhook does nothing.

PayRex also sends `BillingStatementWillBeDue` 5 days before the due date and `BillingStatementOverdue` 5 days after it, useful for reminders. All billing statement events are listed in [Webhook Handling](/guide/webhooks#event-classes).

## Statement Statuses

<BillingStatementStatuses />

There is no overdue status: a statement past its due date stays `open`, and the customer can still pay it.

```php
// Cancel a statement issued by mistake
Payrex::billingStatements()->void($statement->id);

// Record that it will not be paid
Payrex::billingStatements()->markUncollectible($statement->id);

// A draft can be deleted instead
Payrex::billingStatements()->delete($statement->id);
```

PayRex voids only `open` or `uncollectible` statements, and marks only `open` or `void` ones uncollectible. Anything else throws an `InvalidRequestException` with `ErrorCode::ResourceInvalidState`.

## Further Reading

- [Billing Statements API](/api/billing-statements) — Every parameter and field
