---
title: Response Data
description: Work with typed, immutable data objects - camelCase properties, enums, dates, related objects, value objects, and array access.
---

# Response Data

PayRex answers in JSON. The package turns each answer into a PHP object, such as a `PaymentIntent` or a `Customer`, so you write `$paymentIntent->status` instead of digging through arrays. Property names are camelCase versions of PayRex's field names (`created_at` becomes `createdAt`), and each one has a fixed type your editor knows:

```php
$paymentIntent = Payrex::paymentIntents()->retrieve('pi_xxxxx');

$paymentIntent->id;             // 'pi_xxxxx', always a string // [!code focus:6]
$paymentIntent->amount;         // 10000
$paymentIntent->status;         // PaymentIntentStatus::Succeeded
$paymentIntent->paymentMethods; // ['card'], never null
$paymentIntent->metadata;       // [], never null
$paymentIntent->createdAt;      // CarbonImmutable, in UTC

$paymentIntent['status'];       // 'succeeded', the raw value
$paymentIntent->toArray();      // the raw response
```

Use the properties in your code. You can also read the original JSON values with square brackets and PayRex's own field names (`$paymentIntent['status']`), which is handy for logging or for a field the package has no property for yet. The objects can't be changed; assigning a value throws a `LogicException`.

## Related Objects

Some objects point to others: a payment intent has a customer, for example. You get two properties for each: the ID, which is always there, and the full object, which is only there when PayRex included it in the answer (sometimes it sends just the ID).

```php
$paymentIntent->customerId;      // 'cus_xxxxx' // [!code focus:2]
$paymentIntent->customer;        // ?Customer

$paymentIntent->latestPaymentId; // 'pay_xxxxx'
$paymentIntent->latestPayment;   // ?Payment
```

| Data object | Pairs |
|---|---|
| `PaymentIntent` | `customer` / `customerId`, `latestPayment` / `latestPaymentId` |
| `Payment` | `customer` / `customerId` |
| `CheckoutSession` | `customer` / `customerId`, `paymentIntent` / `paymentIntentId` |
| `BillingStatement` | `customer` / `customerId`, `paymentIntent` / `paymentIntentId` |
| `SetupIntent` | `customer` / `customerId` |

Some related objects are partial: a billing statement's `customer` has only `id`, `name` and `email`, and the rest of its properties are `null`.

## Dates

Every timestamp (`createdAt`, `updatedAt`, `expiresAt`, `dueAt`, `finalizedAt`, `captureBeforeAt`, `expiredAt`) is a `CarbonImmutable` in UTC, or `null` when PayRex sent nothing or `0`:

```php
$session->expiresAt?->isPast();
$statement->dueAt?->setTimezone('Asia/Manila')->toDateString();
$paymentIntent->createdAt?->getTimestamp(); // the raw Unix time
```

## Nested Data

Fields that contain several values, such as a billing address, are objects too. The `?->` operator returns `null` instead of failing when a part is missing:

```php
$paymentIntent->nextAction?->redirectUrl; // [!code focus:4]
$paymentIntent->paymentMethodOptions?->card?->captureType;
$payment->billing?->address?->city;
$payment->paymentMethod?->type;           // PaymentMethodType::Card

$payment->paymentMethod['card']['last4'] ?? null; // by method
```

| Class | Properties | Found on |
|---|---|---|
| `NextAction` | `type`, `redirectUrl` | `PaymentIntent::$nextAction`, `SetupIntent::$nextAction` |
| `PaymentError` | `code`, `detail` | `PaymentIntent::$lastPaymentError` |
| `PaymentMethodOptions` | `card` (`CardOptions`) | payment intents, checkout sessions, payment settings |
| `CardOptions` | `captureType`, `allowedBins`, `allowedFunding`, `requestThreeDSecure` | `PaymentMethodOptions::$card` |
| `PaymentSettings` | `paymentMethods`, `paymentMethodOptions` | `BillingStatement::$paymentSettings` |
| `BillingDetails` | `name`, `email`, `phone`, `address` (`Address`) | `Payment::$billing`, `Customer::$billing`, `PaymentMethod::$billingDetails` |
| `Address` | `line1`, `line2`, `city`, `state`, `postalCode`, `country` | `BillingDetails::$address` |
| `PaymentMethodDetails` | `type`; the rest by array access | `Payment::$paymentMethod` |
| `PayoutDestination` | `accountName`, `accountNumber`, `bankName` | `Payout::$destination` |
| `CustomerSessionComponent` | `component`, `feature`, `value` | `CustomerSession::$components` |

## Unexpected Values

If PayRex sends something the package doesn't expect, your code keeps working. A number sent as text is converted to a number. Any other surprise, such as a new status the package doesn't know yet, makes the property `null`, and the original value is still available with square brackets (`$paymentIntent['status']`).

The one thing a resource can't do without is its `id`. When a method such as `retrieve()` gets a successful response without one, it throws an [`UnexpectedResponseException`](/guide/error-handling#unexpected-responses). Building a data object yourself from an array without an `id`, as in `Customer::from([])`, throws an `InvalidArgumentException`.

Lists of values PayRex can extend, such as `paymentMethods` (`['card', 'gcash']`) and a webhook endpoint's `events`, stay plain strings rather than enums, so a payment method PayRex adds later still shows up in the list instead of being dropped.

## Further Reading

- [Enums](/guide/enums) — Every status and type value
- [Pagination](/guide/pagination) — Lists and paginators
