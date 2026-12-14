---
title: API Reference
description: Every PayRex resource in PayRex for Laravel - its facade accessor, methods, parameters and the typed object each method returns.
---

# API Reference

Each PayRex resource has an accessor on the `Payrex` facade, or on a `PayrexClient` you inject. The pages in this section list each resource's methods, their parameters and the object they return.

## Resources

| Resource | Accessor | Methods |
|---|---|---|
| [Payment Intents](/api/payment-intents) | `paymentIntents()` | `create`, `retrieve`, `retrieveByClientSecret`, `update`, `cancel`, `capture`, `attach` |
| [Payments](/api/payments) | `payments()` | `retrieve`, `update` |
| [Checkout Sessions](/api/checkout-sessions) | `checkoutSessions()` | `create`, `retrieve`, `list`, `paginate`, `lazy`, `expire` |
| [Refunds](/api/refunds) | `refunds()` | `create`, `full`, `update` |
| [Customers](/api/customers) | `customers()` | `create`, `retrieve`, `update`, `list`, `paginate`, `lazy`, `delete`, `paymentMethods`, `paginatePaymentMethods`, `lazyPaymentMethods`, `deletePaymentMethod` |
| [Billing Statements](/api/billing-statements) | `billingStatements()` | `create`, `retrieve`, `update`, `list`, `paginate`, `lazy`, `delete`, `finalize`, `send`, `void`, `markUncollectible` |
| [Billing Statement Line Items](/api/billing-statement-line-items) | `billingStatementLineItems()` | `create`, `retrieve`, `update`, `delete` |
| [Setup Intents](/api/setup-intents) | `setupIntents()` | `create`, `retrieve`, `retrieveByClientSecret`, `cancel` |
| [Payment Methods](/api/payment-methods) | `customers()` | `paymentMethods`, `paginatePaymentMethods`, `lazyPaymentMethods`, `deletePaymentMethod` |
| [Customer Sessions](/api/customer-sessions) | `customerSessions()` | `create`, `retrieve` |
| [Payout Transactions](/api/payout-transactions) | `payoutTransactions()` | `list`, `paginate`, `lazy` (by payout ID), plus the [`Payout`](/api/payout-transactions#payout-object) webhook object |
| [Webhook Endpoints](/api/webhooks-resource) | `webhooks()` | `create`, `retrieve`, `update`, `list`, `paginate`, `lazy`, `delete`, `enable`, `disable` |

The facade also has:

- Two builders, for a payment you put together step by step: [`Payrex::checkout()`](/api/checkout-sessions#fluent-checkout-builder) and [`Payrex::paymentIntent($amount)`](/api/payment-intents#fluent-payment-intent-builder).
- [`publicKey()`, `isLiveMode()` and `isTestMode()`](/guide/configuration#api-keys), and `isFake()`, which is `true` after [`Payrex::fake()`](/guide/testing).

Deleting anything returns a [Deleted Resource](/api/deleted-resource). For an endpoint without a method, use [`Payrex::request()`](/guide/raw-requests).

## Passing Parameters

Pass parameters as named arguments, in camelCase. The parameters PayRex requires come first and can't be left out; every other argument is optional:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

Payrex::paymentIntents()->create(10000, paymentMethods: ['card']);

Payrex::refunds()->create(
    paymentId: 'pay_xxxxx',
    amount: 10000,
    reason: 'requested_by_customer',
);
```

Methods that act on one resource take its ID or the object first: `retrieve('pi_xxxxx')`, `update($customer, name: 'Ana')`, `finalize($statement)`. The same goes for parameters that name another resource, such as `customerId:`. An empty ID throws an `InvalidArgumentException` before any request is sent.

Methods that take parameters also have `params:`, for a PayRex parameter without an argument of its own. Use PayRex's name for it. If you pass both, the named argument wins:

```php
Payrex::paymentIntents()->create(
    amount: 10000,
    params: ['new_parameter' => 'value'],
);
```

Values can be strings, numbers, booleans, enums, dates, the package's data objects and arrays of these; a `null` isn't sent. These throw an `InvalidArgumentException` before any request is sent:

| Value | Instead |
|---|---|
| An amount with a decimal point. In centavos, `999.00` is ₱9.99 | [Convert pesos](/guide/response-data#columns-in-pesos) with `(int) round($pesos * 100)` |
| A `quantity` with a fraction, such as `2.5` | Send one item with its total amount |
| An empty list, such as `paymentMethods: []` | Leave the argument out |
| A Laravel `Collection` or an Eloquent model | Pass `$items->all()`, or the attribute you mean, such as `$user->email` |

The [fluent builders](/api/checkout-sessions#fluent-checkout-builder) also take a `Collection` for `lineItems()` and `paymentMethods()`.

The parameter tables use PayRex's names, because that is what `params:` takes and what PayRex's own reference shows. The argument is the camelCase form: `payment_methods` is `paymentMethods:`.

## Reading the Resource Tables

Each page ends with a table of the returned object's properties:

| Property | Type | Description |
|---|---|---|
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |

The property is what you read in PHP (`$paymentIntent->createdAt`). The small grey name under it is the field's name in PayRex's JSON; `$paymentIntent['created_at']` gives you that raw value. A `?` before the type means the property can be `null`. [Response Data](/guide/response-data) explains the types, related objects and nested objects.

## Errors

When a request fails, every method throws a `PayrexException`: an API error, a connection failure, or a successful response that isn't the requested resource. [Error Handling](/guide/error-handling) lists the subclasses and what they carry.
