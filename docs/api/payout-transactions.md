---
title: Payout Transactions API
description: List the payments, refunds and adjustments in a PayRex payout, and read the payout from its webhooks, in Laravel.
---

# Payout Transactions

A payout is a transfer from PayRex to your bank account, on your settlement schedule. Its transactions are the payments, refunds and adjustments it contains. The package lists the transactions of a payout; the payouts themselves are in the [dashboard](https://dashboard.payrexhq.com) and arrive as `payout.created` and `payout.deposited` [webhooks](/guide/webhooks) (`data()` returns a [`Payout`](#payout-object)).

## List Payout Transactions

Pass the payout's ID, or the [`Payout`](#payout-object) you get from a webhook:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$transactions = Payrex::payoutTransactions()->list('po_xxxxx'); // [!code focus]

foreach ($transactions as $transaction) {
    $transaction->transactionType; // PayoutTransactionType::Payment
    $transaction->amount;          // centavos
    $transaction->netAmount;       // after fees
    $transaction->transactionId;   // the payment or refund ID
}
```

**Returns a `PayrexCollection` of [Payout Transaction](#payout-transaction-resource) resources.**

**Example Response:**

```json
{
    "resource": "list",
    "has_more": false,
    "data": [
        {
            "id": "po_txn_xxxxx",
            "resource": "payout_transaction",
            "amount": 4569600,
            "net_amount": 4567100,
            "transaction_id": "pay_xxxxx",
            "transaction_type": "payment",
            "created_at": 1747235098,
            "updated_at": 1747263620
        },
        {
            "id": "po_txn_yyyyy",
            "resource": "payout_transaction",
            "amount": -500000,
            "net_amount": -500000,
            "transaction_id": "re_xxxxx",
            "transaction_type": "refund",
            "created_at": 1747235200,
            "updated_at": 1747263700
        }
    ]
}
```

### Pagination Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `limit` | int | No | Items per page, 1 to 100 |
| `before` | string | No | Items before this ID |
| `after` | string | No | Items after this ID |

For a page with Previous and Next links, use [`paginate()`](/guide/pagination#pages-with-paginate):

```php
$transactions = Payrex::payoutTransactions()
    ->paginate('po_xxxxx', perPage: 25);
```

To go through every transaction of the payout, use [`lazy()`](/guide/pagination#every-item-with-lazy):

```php
use LegionHQ\LaravelPayrex\Data\PayoutTransaction;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$net = Payrex::payoutTransactions()
    ->lazy('po_xxxxx')
    ->sum(fn (PayoutTransaction $transaction) => $transaction->netAmount);
```

## Payout Transaction Resource

Read each field as a property, such as `$transaction->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$transaction['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`po_txn_…`) |
| `resource` | `?string` | Always `payout_transaction` |
| `amount` | `?int` | The amount in centavos; negative when PayRex takes money back, such as for a refund |
| `netAmount`<br><small>`net_amount`</small> | `?int` | The amount after fees, in centavos |
| `transactionId`<br><small>`transaction_id`</small> | `?string` | The ID of the payment (`pay_…`), refund (`re_…`) or adjustment |
| `transactionType`<br><small>`transaction_type`</small> | `?PayoutTransactionType` | See [Transaction Types](#transaction-types) |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | `false` in test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `isPayment()` | `bool` | `transactionType === PayoutTransactionType::Payment` |
| `isRefund()` | `bool` | `transactionType === PayoutTransactionType::Refund` |
| `isAdjustment()` | `bool` | `transactionType === PayoutTransactionType::Adjustment` |

### Transaction Types

| Type | Description | Amount |
|---|---|---|
| `payment` | A successful payment included in the payout | Positive |
| `refund` | A refund deducted from the payout | Negative |
| `adjustment` | A correction by PayRex, such as a fee adjustment | Positive or negative |

## Payout Object {#payout-object}

PayRex has no API to retrieve a payout. You get the object from `$event->data()` in a listener for the `PayoutCreated` or `PayoutDeposited` [webhook](/guide/webhooks#event-classes):

```php
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PayoutDeposited;

Event::listen(function (PayoutDeposited $event) {
    $payout = $event->data(); // Payout

    $payout->id;                     // 'po_xxxxx'
    $payout->isSuccessful();         // true
    $payout->amount;                 // 1520294
    $payout->netAmount;              // 1500000
    $payout->destination?->bankName; // 'My Test Bank'
});
```

[Payout Reconciliation](/guide/production-and-scaling#payout-reconciliation) shows how to match its transactions with your orders.

**Example Payload (`data` of `payout.deposited`):**

```json
{
    "id": "po_xxxxx",
    "resource": "payout",
    "amount": 1520294,
    "destination": {
        "account_name": "My Company XYZ",
        "account_number": "123123217362122",
        "bank_name": "My Test Bank"
    },
    "livemode": false,
    "net_amount": 1500000,
    "status": "successful",
    "created_at": 1747235098,
    "updated_at": 1747263620
}
```

### Properties

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`po_…`) |
| `resource` | `?string` | Always `payout` |
| `amount` | `?int` | The payout before deductions, in centavos |
| `netAmount`<br><small>`net_amount`</small> | `?int` | What PayRex deposits to your bank account, in centavos |
| `status` | `?PayoutStatus` | `pending`, `in_transit`, `successful`, or `failed` (see [PayoutStatus](/guide/enums#payoutstatus)) |
| `destination` | `?PayoutDestination` | Your bank account (`accountName`, `accountNumber`, `bankName`) |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | `false` in test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `isPending()` | `bool` | `status === PayoutStatus::Pending` |
| `isInTransit()` | `bool` | `status === PayoutStatus::InTransit` |
| `isSuccessful()` | `bool` | `status === PayoutStatus::Successful` |
| `isFailed()` | `bool` | `status === PayoutStatus::Failed` |

## Further Reading

- [Payout Reconciliation](/guide/production-and-scaling#payout-reconciliation) — Match a payout with your orders
- [Webhook Handling](/guide/webhooks#event-classes) — `PayoutCreated` and `PayoutDeposited` events
