---
title: Payout Transactions API
description: List the payments, refunds and adjustments in a PayRex payout with PayRex for Laravel.
---

# Payout Transactions

A payout is a transfer from PayRex to your bank account, on your settlement schedule. Its transactions are the payments, refunds and adjustments it contains. The package lists the transactions of a payout; the payouts themselves are in the [dashboard](https://dashboard.payrexhq.com) and arrive as `payout.created` and `payout.deposited` [webhooks](/guide/webhooks) (`data()` is a `Payout`).

## List Payout Transactions

Pass the payout's ID first:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$transactions = Payrex::payoutTransactions()->list('po_xxxxx'); // [!code focus]

foreach ($transactions as $transaction) {
    $transaction->transactionType; // PayoutTransactionType::Payment
    $transaction->amount;          // centavos
    $transaction->netAmount;       // after fees
    $transaction->transactionId;   // the payment or refund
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
            "net_amount": 2664200,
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

For a page with Previous and Next links, `paginate()` takes the payout ID first and returns a Laravel cursor paginator ([Pagination](/guide/pagination#pages-with-paginate)):

```php
$transactions = Payrex::payoutTransactions()->paginate('po_xxxxx', perPage: 25);
```

To go through every transaction of the payout, use `lazy()`, which requests each page as you reach it ([Pagination](/guide/pagination#every-item-with-lazy)):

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
| `amount` | `?int` | Transaction amount in centavos (negative for refunds) |
| `netAmount`<br><small>`net_amount`</small> | `?int` | Net amount after fees in centavos |
| `transactionId`<br><small>`transaction_id`</small> | `?string` | The related payment (`pay_`) or refund (`re_`) ID |
| `transactionType`<br><small>`transaction_type`</small> | `?PayoutTransactionType` | `payment`, `refund`, or `adjustment` (enum) |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | `false` in test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### Transaction Types

| Type | Description | Amount |
|---|---|---|
| `payment` | A successful payment included in the payout | Positive |
| `refund` | A refund deducted from the payout | Negative |
| `adjustment` | A correction by PayRex, such as a fee adjustment | Positive or negative |
