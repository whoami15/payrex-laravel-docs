---
title: Enums
description: All PHP string-backed enums - PaymentIntentStatus, PaymentMethodType, RefundReason, SetupIntentStatus, ErrorCode, WebhookEventType, and more.
---

# Enums

Every PayRex status and type is a string-backed enum in `LegionHQ\LaravelPayrex\Enums`.

## Using Enums

Pass an enum wherever a parameter takes one of its values; the package sends the string. Plain strings work too, so a value PayRex adds before the package does still goes through:

```php
use LegionHQ\LaravelPayrex\Enums\PaymentMethodType;
use LegionHQ\LaravelPayrex\Enums\RefundReason;
use LegionHQ\LaravelPayrex\Facades\Payrex;

Payrex::paymentIntents()->create(
    amount: 10000,
    paymentMethods: [ // [!code focus:4]
        PaymentMethodType::Card,
        PaymentMethodType::GCash,
    ],
);

Payrex::refunds()->create(
    paymentId: 'pay_xxxxx',
    amount: 5000,
    reason: RefundReason::RequestedByCustomer, // [!code focus]
);
```

Typed properties return enum cases, so compare and `match` on them:

```php
use LegionHQ\LaravelPayrex\Enums\PaymentIntentStatus;

match ($paymentIntent->status) { // [!code focus:5]
    PaymentIntentStatus::Succeeded => $this->fulfill($order),
    PaymentIntentStatus::AwaitingCapture => $this->hold($order),
    default => null,
};
```

A value the package doesn't know yet makes the property `null`; array access still returns the string (`$paymentIntent['status']`).

### Storing Statuses on Your Models

To keep a status on one of your models, cast its column to the enum. Eloquent saves the value and reads back the case:

```php
use LegionHQ\LaravelPayrex\Enums\PaymentIntentStatus;

protected function casts(): array
{
    return [
        'payment_status' => PaymentIntentStatus::class,
    ];
}
```

Then `$order->update(['payment_status' => $paymentIntent->status])` stores it, and `$order->payment_status === PaymentIntentStatus::Succeeded` compares it. Make the column nullable, because the property is `null` for a status the package doesn't know yet. To accept a payment method from a form, validate it with `Rule::enum(PaymentMethodType::class)`.

## Payments

### PaymentMethodType

A payment method. [Supported Payment Methods](/guide/payment-methods) says what each one supports.

| Case | Value |
|---|---|
| `Card` | `card` |
| `GCash` | `gcash` |
| `Maya` | `maya` |
| `BillEase` | `billease` |
| `QrPh` | `qrph` |
| `BdoInstallment` | `bdo_installment` |
| `ShopeePay` | `shopeepay` |

### PaymentIntentStatus

A payment intent's status. See [Payment Intent Statuses](/api/payment-intents#payment-intent-statuses).

| Case | Value |
|---|---|
| `AwaitingPaymentMethod` | `awaiting_payment_method` |
| `AwaitingNextAction` | `awaiting_next_action` |
| `AwaitingCapture` | `awaiting_capture` |
| `Processing` | `processing` |
| `Succeeded` | `succeeded` |
| `Canceled` | `canceled` |

### PaymentStatus

The outcome of a payment.

| Case | Value |
|---|---|
| `Paid` | `paid` |
| `Failed` | `failed` |

### CaptureType

How a card payment is captured, set in `paymentMethodOptions`. See [Hold then Capture](/guide/hold-then-capture).

| Case | Value |
|---|---|
| `Automatic` | `automatic` |
| `Manual` | `manual` |

### InstallmentType

BDO installment types, set in `paymentMethodOptions`. See [Supported Payment Methods](/guide/payment-methods#bdo-installment-options).

| Case | Value |
|---|---|
| `Regular` | `regular` |
| `Zero` | `zero` |
| `RegularHoliday` | `regular_holiday` |
| `ZeroHoliday` | `zero_holiday` |

### PaymentOrigin

Where a payment came from, on `Payment::$origin`.

| Case | Value |
|---|---|
| `Api` | `api` |
| `BillingStatement` | `billing_statement` |
| `QrphStandee` | `qrph_standee` |
| `Pages` | `pages` |
| `Shopify` | `shopify` |

### CheckoutSessionStatus

A checkout session's status.

| Case | Value |
|---|---|
| `Active` | `active` |
| `Completed` | `completed` |
| `Expired` | `expired` |

### BillingDetailsCollection

When PayRex asks the customer for billing details, on checkout sessions and billing statements.

| Case | Value |
|---|---|
| `Always` | `always` |
| `Auto` | `auto` |

### RefundStatus

A refund's status.

| Case | Value |
|---|---|
| `Succeeded` | `succeeded` |
| `Failed` | `failed` |
| `Pending` | `pending` |

### RefundReason

Why you refund. Required when you create a refund.

| Case | Value |
|---|---|
| `Fraudulent` | `fraudulent` |
| `RequestedByCustomer` | `requested_by_customer` |
| `ProductOutOfStock` | `product_out_of_stock` |
| `ServiceNotProvided` | `service_not_provided` |
| `ProductWasDamaged` | `product_was_damaged` |
| `ServiceMisaligned` | `service_misaligned` |
| `WrongProductReceived` | `wrong_product_received` |
| `Others` | `others` |

## Saved Payment Methods

### SetupIntentStatus

A setup intent's status. PayRex returns `awaiting_action` while the customer approves, although its docs say `awaiting_next_action`.

| Case | Value |
|---|---|
| `AwaitingPaymentMethod` | `awaiting_payment_method` |
| `AwaitingAction` | `awaiting_action` |
| `AwaitingNextAction` | `awaiting_next_action` |
| `Processing` | `processing` |
| `Succeeded` | `succeeded` |
| `Canceled` | `canceled` |

### SetupIntentUsage

When you will charge the saved method: with the customer present (`OnSession`) or without (`OffSession`).

| Case | Value |
|---|---|
| `OnSession` | `on_session` |
| `OffSession` | `off_session` |

## Billing and Payouts

### BillingStatementStatus

A billing statement's status. See the [lifecycle](/guide/billing-statements-guide#statement-statuses).

| Case | Value |
|---|---|
| `Draft` | `draft` |
| `Open` | `open` |
| `Paid` | `paid` |
| `Void` | `void` |
| `Uncollectible` | `uncollectible` |

::: info Checking overdue statements
PayRex keeps past-due statements in the `open` status so customers can still pay them (and sends the `billing_statement.overdue` webhook 5 days after `dueAt`). Use `$statement->isOverdue()`, which returns `true` when `status` is `BillingStatementStatus::Open` and `dueAt` is in the past.
:::

### PayoutStatus

A payout's status.

| Case | Value |
|---|---|
| `Pending` | `pending` |
| `InTransit` | `in_transit` |
| `Failed` | `failed` |
| `Successful` | `successful` |

### PayoutTransactionType

What a payout transaction is.

| Case | Value |
|---|---|
| `Payment` | `payment` |
| `Refund` | `refund` |
| `Adjustment` | `adjustment` |

## Webhooks and Errors

### WebhookEventType

Every event type PayRex's API accepts for a webhook endpoint. `eventClass()` returns the [event class](/guide/webhooks#event-classes).

| Case | Value |
|---|---|
| `PaymentIntentSucceeded` | `payment_intent.succeeded` |
| `PaymentIntentAmountCapturable` | `payment_intent.amount_capturable` |
| `PaymentRefunded` | `payment.refunded` |
| `SetupIntentSucceeded` | `setup_intent.succeeded` |
| `CashBalanceFundsAvailable` | `cash_balance.funds_available` |
| `CheckoutSessionExpired` | `checkout_session.expired` |
| `PayoutCreated` | `payout.created` |
| `PayoutDeposited` | `payout.deposited` |
| `RefundCreated` | `refund.created` |
| `RefundUpdated` | `refund.updated` |
| `BillingStatementCreated` | `billing_statement.created` |
| `BillingStatementUpdated` | `billing_statement.updated` |
| `BillingStatementDeleted` | `billing_statement.deleted` |
| `BillingStatementFinalized` | `billing_statement.finalized` |
| `BillingStatementSent` | `billing_statement.sent` |
| `BillingStatementMarkedUncollectible` | `billing_statement.marked_uncollectible` |
| `BillingStatementVoided` | `billing_statement.voided` |
| `BillingStatementPaid` | `billing_statement.paid` |
| `BillingStatementWillBeDue` | `billing_statement.will_be_due` |
| `BillingStatementOverdue` | `billing_statement.overdue` |
| `BillingStatementLineItemCreated` | `billing_statement_line_item.created` |
| `BillingStatementLineItemUpdated` | `billing_statement_line_item.updated` |
| `BillingStatementLineItemDeleted` | `billing_statement_line_item.deleted` |

### WebhookEndpointStatus

A webhook endpoint's status.

| Case | Value |
|---|---|
| `Enabled` | `enabled` |
| `Disabled` | `disabled` |

### ErrorCode

The `code` of an `ApiError`. Meanings are in [Error Handling](/guide/error-handling#error-codes).

| Case | Value |
|---|---|
| `AccountActivationRequired` | `account_activation_required` |
| `ActionNotAllowed` | `action_not_allowed` |
| `AuthInvalid` | `auth_invalid` |
| `ModeMismatched` | `mode_mismatched` |
| `InternalSystemError` | `internal_system_error` |
| `ResourceNotFound` | `resource_not_found` |
| `ResourceInvalidState` | `resource_invalid_state` |
| `RouteNotFound` | `route_not_found` |
| `ParameterInvalid` | `parameter_invalid` |
| `ParameterTypeInvalid` | `parameter_type_invalid` |
| `ParameterRequired` | `parameter_required` |
| `ParameterAboveMaximum` | `parameter_above_maximum` |
| `ParameterBelowMinimum` | `parameter_below_minimum` |

## Further Reading

- [Response Data](/guide/response-data) — Where the typed properties come from
