---
title: Response Data
description: Read PayRex responses as typed objects in Laravel - properties, enums, dates, related objects, nested data, and amounts in centavos.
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
$paymentIntent->toJson();       // the same as JSON
```

Use the properties in your code. You can also read the original JSON values with square brackets and PayRex's own field names (`$paymentIntent['status']`), which is handy for logging or for a field the package has no property for yet. The objects can't be changed: setting a property throws PHP's own `Error`, and setting a value with square brackets throws a `LogicException`.

## Common Helpers on Data Objects

```php
$paymentIntent->isLiveMode();             // from live mode
$paymentIntent->isTestMode();             // from test mode
$paymentIntent->metadata('order_id');     // '1042', or null when not set
$paymentIntent->metadata('tier', 'free'); // with a default

$paymentIntent->toArray();
$paymentIntent->toJson(JSON_PRETTY_PRINT);
$paymentIntent->dump();                   // print it and continue
$paymentIntent->dd();                     // print it and stop
```

You can return a data object or a list from a controller, and Laravel sends it as JSON. The secret of a [webhook endpoint](/api/webhooks-resource#secret-key-redaction) is left out.

## Amounts {#amounts}

Every PayRex amount is an integer in **centavos**: ₱999.00 is `99900`. Store your own prices and totals the same way, in an integer column, and there is nothing to convert:

```php
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

Schema::create('orders', function (Blueprint $table) {
    $table->id();
    $table->unsignedBigInteger('total'); // 99900 is ₱999.00 // [!code focus]
    // ...
});
```

Methods that take an amount throw an `InvalidArgumentException` for one with a decimal point, such as `999.00`, because it looks like pesos.

To show an amount, use Laravel's `Number::currency()`, which takes pesos and needs PHP's `intl` extension:

```php
use Illuminate\Support\Number;

Number::currency($payment->amount / 100, 'PHP'); // '₱999.50'
```

### Columns in Pesos {#columns-in-pesos}

If your app stores pesos, convert the total when you send it, and PayRex's amount when you compare the two:

```php
use App\Models\Order;
use LegionHQ\LaravelPayrex\Facades\Payrex;

// Where you create the payment
$paymentIntent = Payrex::paymentIntents()->create(
    amount: (int) round($order->total * 100), // [!code focus]
    metadata: ['order_id' => $order->id],
);

// In the webhook listener
$updated = Order::query()
    ->whereKey($paymentIntent->metadata('order_id'))
    ->where('status', 'pending')
    ->where('total', $paymentIntent->amountReceived / 100) // [!code focus]
    ->update(['status' => 'paid']);
```

Keep the `round()`: `(int) (19.99 * 100)` is `1998` in PHP. When customers type an amount in pesos, validate it with Laravel's `decimal:0,2` rule and convert it the same way.

Also cast the column as `decimal:2` on your model, even if it is an integer column:

```php
protected function casts(): array
{
    return [
        'total' => 'decimal:2', // '3000.00' // [!code focus]
    ];
}
```

A plain number doesn't say which unit it is in. Without the cast, an integer column gives you `3000` for ₱3,000.00. If you forget to convert it, PayRex charges ₱30.00. A `decimal` column does the same on SQLite. With the cast, the total you forget to convert is `'3000.00'`, which throws an exception.

## Related Objects

Some objects point to others: a payment intent has a customer, for example. You get two properties for each: the ID, and the full object, which is only there when PayRex included it in the answer (sometimes it sends just the ID). Both are `null` when there is no related object.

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
| `CustomerSession` | `customer` / `customerId` |

Some related objects are partial: a billing statement's `customer` has only `id`, `name` and `email`, and the rest of its properties are `null`.

## Dates

Every timestamp (`createdAt`, `updatedAt`, `expiresAt`, `dueAt`, `finalizedAt`, `captureBeforeAt`, `expiredAt`) is a `CarbonImmutable` in UTC, or `null` when PayRex sent nothing or `0`:

```php
$session->expiresAt?->isPast();
$statement->dueAt?->setTimezone('Asia/Manila')->toDateString();
$paymentIntent->createdAt?->getTimestamp(); // the raw Unix time
```

## Nested Data {#nested-data}

Fields that contain several values, such as a billing address or card details, are typed objects too. The `?->` operator returns `null` instead of failing when a part is missing:

```php
$paymentIntent->nextAction?->redirectUrl; // [!code focus:6]
$paymentIntent->paymentMethodOptions?->card?->captureType;
$paymentIntent->paymentMethodOptions?->bdoInstallment?->paymentTerms;
$payment->billing?->address?->city;
$payment->paymentMethod?->type;        // PaymentMethodType::Card
$payment->paymentMethod?->card?->last4; // '4242'
```

| Class | Properties | Found on |
|---|---|---|
| `NextAction` | `type`, `redirectUrl` | `PaymentIntent::$nextAction`, `SetupIntent::$nextAction` |
| `PaymentError` | `code`, `detail` | `PaymentIntent::$lastPaymentError` |
| `PaymentMethodOptions` | `card` (`?CardOptions`), `bdoInstallment` (`?BdoInstallmentOptions`) | payment intents, checkout sessions, payment settings |
| `CardOptions` | `captureType`, `allowedBins`, `allowedFunding`, `requestThreeDSecure` (read-only from responses) | `PaymentMethodOptions::$card` |
| `BdoInstallmentOptions` | `installmentTypes`, `paymentTerms` | `PaymentMethodOptions::$bdoInstallment` |
| `PaymentSettings` | `paymentMethods`, `paymentMethodOptions` (+ `paymentMethodTypes()`) | `BillingStatement::$paymentSettings` |
| `BillingDetails` | `name`, `email`, `phone`, `address` (`?Address`) | `Payment::$billing`, `Customer::$billing`, `PaymentMethod::$billingDetails` |
| `Address` | `line1`, `line2`, `city`, `state`, `postalCode`, `country` | `BillingDetails::$address` |
| `PaymentMethodDetails` | `type` (`?PaymentMethodType`), `card` (`?CardDetails`), `qrph` (`?QrPhDetails`); other methods by array access | `Payment::$paymentMethod` |
| `CardDetails` | `first6`, `last4`, `brand`, `approvalCode` | `PaymentMethodDetails::$card`, `Payment::card()`, `PaymentMethod::card()` |
| `QrPhDetails` | `accountName`, `last4AccountNumber`, `accountInstitution`, `accountInstitutionName` | `PaymentMethodDetails::$qrph`, `Payment::qrph()` |
| `PageSessionCustomField` | `id`, `name`, `value` | `Payment::pageSessionCustomFields()` |
| `PageSessionLineItem` | `id`, `priceId`, `priceAmount`, `priceDescription`, `productId`, `productName`, `productDescription`, `quantity`, `totalAmount` | `Payment::pageSessionLineItems()` |
| `PayoutDestination` | `accountName`, `accountNumber`, `bankName` | [`Payout::$destination`](/api/payout-transactions#payout-object) |
| `CustomerSessionComponent` | `component`, `feature`, `value` | `CustomerSession::$components` |

### Building Nested Data for a Request {#typed-write-input-factories-make}

Where a method takes an array of billing details or payment method options, you can pass one of these objects instead, so your editor completes the field names. `Address`, `BillingDetails`, `CardOptions`, `BdoInstallmentOptions`, `PaymentMethodOptions` and `PaymentSettings` have a `make()` method for it:

```php
use LegionHQ\LaravelPayrex\Data\Address;
use LegionHQ\LaravelPayrex\Data\BdoInstallmentOptions;
use LegionHQ\LaravelPayrex\Data\BillingDetails;
use LegionHQ\LaravelPayrex\Data\CardOptions;
use LegionHQ\LaravelPayrex\Data\PaymentMethodOptions;
use LegionHQ\LaravelPayrex\Enums\CaptureType;
use LegionHQ\LaravelPayrex\Enums\InstallmentType;

$billing = BillingDetails::make(
    phone: '+639171234567',
    address: Address::make(
        line1: '123 Ayala Ave',
        city: 'Makati',
        country: 'PH',
    ),
);

$options = PaymentMethodOptions::make(
    card: CardOptions::make(
        captureType: CaptureType::Manual,
        allowedFunding: ['credit'],
    ),
    bdoInstallment: BdoInstallmentOptions::make(
        installmentTypes: [InstallmentType::Regular, InstallmentType::Zero],
        paymentTerms: [3, 6, 12],
    ),
);
```

## Unexpected Values

If PayRex sends something the package doesn't expect, your code keeps working. A number sent as text is converted to a number. Any other surprise, such as a new status the package doesn't know yet, makes the property `null`, and the original value is still available with square brackets (`$paymentIntent['status']`).

The one thing a resource can't do without is its `id`. When a method such as `retrieve()` gets a successful response without one, it throws an [`UnexpectedResponseException`](/guide/error-handling#unexpected-responses). Building a data object yourself from an array without an `id`, as in `Customer::from([])`, throws an `InvalidArgumentException`.

Lists of values PayRex can extend, such as `paymentMethods` (`['card', 'gcash']`) and a webhook endpoint's `events`, stay plain strings rather than enums, so a payment method PayRex adds later still shows up in the list instead of being dropped. When you want enum cases for the recognized values, call `paymentMethodTypes()` or `eventTypes()`.

## Further Reading

- [Enums](/guide/enums) — Every status and type value
- [Pagination](/guide/pagination) — Lists and paginators
