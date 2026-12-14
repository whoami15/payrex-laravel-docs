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

A statement needs a PayRex customer. With the [Billable Customer](/guide/billable-customer) trait, `$user->ensurePayrexCustomerId()` returns the user's customer ID and creates the customer when there is none. Keep the statement's ID on your invoice, so you can find it again:

```php
use LegionHQ\LaravelPayrex\Data\PaymentSettings;
use LegionHQ\LaravelPayrex\Enums\PaymentMethodType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$statement = Payrex::billingStatements()->create( // [!code focus:9]
    customerId: $user->ensurePayrexCustomerId(),
    description: 'February 2026 invoice',
    paymentSettings: PaymentSettings::make(paymentMethods: [
        PaymentMethodType::Card,
        PaymentMethodType::GCash,
    ]),
    metadata: ['invoice_id' => $invoice->id],
);

Payrex::billingStatementLineItems()->create( // [!code focus:6]
    billingStatementId: $statement,
    description: 'Consulting, February 2026',
    unitPrice: 500000, // centavos, per unit
    quantity: 2,
);

$statement = Payrex::billingStatements()->update(
    $statement,
    dueAt: now()->addDays(30),
);

$invoice->update(['billing_statement_id' => $statement->id]);
```

While the statement is a draft you can change it and its [line items](/api/billing-statement-line-items) freely.

## Step 2: Finalize, Send, or Redirect

```php
$statement = Payrex::billingStatements()->finalize($statement->id); // [!code focus]

$statement->status;              // BillingStatementStatus::Open
$statement->billingStatementUrl; // 'https://bill.payrexhq.com/b/…'
$statement->amount;              // 1000000

$invoice->update(['status' => 'open']); // [!code focus:3]

Payrex::billingStatements()->send($statement->id);
```

Finalizing locks the line items and creates the statement's payment intent. Set your invoice to `open` before you send the statement, because the listener in [step 3](#step-3-confirm-payment-from-the-webhook) only marks `open` invoices as paid. `send()` emails the customer the payment link. If PayRex sent the email but the statement can't be retrieved afterwards, it throws an [`UnexpectedResponseException`](/guide/error-handling#unexpected-responses) that says so: don't send it again.

To let a signed-in customer pay from your own site, redirect them to the statement's page. Check first that the invoice is theirs:

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Gate;
use LegionHQ\LaravelPayrex\Facades\Payrex;
use LegionHQ\LaravelPayrex\Http\PayrexRedirect;

public function pay(Invoice $invoice): PayrexRedirect
{
    Gate::authorize('view', $invoice); // your InvoicePolicy

    return Payrex::billingStatements()
        ->retrieve($invoice->billing_statement_id)
        ->redirect();
}
```

Redirect only to an `open` statement; a customer can't pay a draft. `redirect()` works for Blade and Inertia, as [for a checkout session](/guide/checkout-sessions-guide#step-1-create-a-checkout-session).

## Step 3: Confirm Payment from the Webhook

```php
use App\Models\Invoice;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\BillingStatementPaid;

Event::listen(function (BillingStatementPaid $event) { // [!code focus:9]
    $statement = $event->data();

    Invoice::query()
        ->whereKey($statement->metadata('invoice_id'))
        ->where('status', 'open')
        ->where('total', $statement->amount)
        ->update(['status' => 'paid']);
});
```

The query changes the invoice only while it is `open` and only when the statement's amount matches its total, so a repeated webhook does nothing.

PayRex sends `payment_intent.succeeded` for a paid statement too. If you also have a listener that marks orders paid, let it [skip payments without an order](/guide/webhooks#listener-classes).

PayRex also sends `BillingStatementWillBeDue` 5 days before the due date and `BillingStatementOverdue` 5 days after it, useful for reminders. All billing statement events are listed in [Webhook Handling](/guide/webhooks#event-classes).

## Statement Statuses

<BillingStatementStatuses />

A statement stays `open` after its due date, so the customer can still pay it. `$statement->isOverdue()` tells you whether an open statement is past its due date.

```php
$statement->isDraft();
$statement->isOpen();
$statement->isPaid();
$statement->isOverdue();               // open + past dueAt
$statement->isVoid();
$statement->isUncollectible();
$statement->canBeFinalized();          // draft with a line item and a due date
$statement->canBeVoided();             // open or uncollectible
$statement->canBeMarkedUncollectible(); // open or void

// Cancel a statement issued by mistake
if ($statement->canBeVoided()) {
    Payrex::billingStatements()->void($statement->id);
}

// Record that it will not be paid
if ($statement->canBeMarkedUncollectible()) {
    Payrex::billingStatements()->markUncollectible($statement->id);
}

// A draft can be deleted instead
Payrex::billingStatements()->delete($statement->id);
```

PayRex voids only `open` or `uncollectible` statements, and marks only `open` or `void` ones uncollectible. Anything else throws an `InvalidRequestException` with `ErrorCode::ResourceInvalidState`.

## Further Reading

- [Billing Statements API](/api/billing-statements) — Every parameter, field and helper
