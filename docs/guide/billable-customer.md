---
title: Billable Customer
description: Link an Eloquent model to a PayRex customer with the HasPayrexCustomer trait, and charge its saved payment methods.
---

# Billable Customer

The `HasPayrexCustomer` trait links an Eloquent model, usually `User`, to a PayRex customer. It stores the customer's ID on the model and applies it to every call, so you never pass it around yourself.

You need a PayRex customer for [billing statements](/guide/billing-statements-guide) and [saved payment methods](/guide/saved-payment-methods). For one-off payments without accounts, skip this page.

## Setup

Publish and run the migration, which adds a nullable, indexed `payrex_customer_id` column to `users`:

```bash
php artisan vendor:publish --tag="payrex-migrations"
php artisan migrate
```

For another table, such as `teams`, change the table name in the published migration before you run it. Then add the trait:

```php
use LegionHQ\LaravelPayrex\Concerns\HasPayrexCustomer;

class User extends Authenticatable
{
    use HasPayrexCustomer; // [!code focus]
}
```

## Managing the Customer

```php
// Create the customer in PayRex and save its ID on the model
$customer = $user->createAsPayrexCustomer();
$user->payrexCustomerId(); // 'cus_xxxxx'

// Retrieve it, creating it first if the model has none
$customer = $user->createOrGetPayrexCustomer();

// Only need the ID? This sends no request when the model has a customer
$customerId = $user->ensurePayrexCustomerId();

// Update it in PayRex (your model is not touched)
$user->updatePayrexCustomer(name: 'Juan Dela Cruz Jr.');

// Send the model's current name and email to PayRex
$user->syncPayrexCustomerDetails();

// Delete it in PayRex and clear the ID on the model
$user->deleteAsPayrexCustomer();
```

`createAsPayrexCustomer()` sends the model's `name` and `email` and your default currency. The trait's methods take the same named arguments as the [customer methods](/api/customers#create-a-customer); a `name:` or `email:` you pass wins over the model's:

```php
$user->createAsPayrexCustomer(
    billingDetails: ['phone' => '+639171234567'],
    billingStatementPrefix: 'ACME',
    metadata: ['plan' => 'premium'],
);
```

PayRex requires a name and an email. When neither your arguments nor the model have one, `createAsPayrexCustomer()` throws an `InvalidArgumentException` before sending anything.

`createAsPayrexCustomer()` throws a `CustomerAlreadyCreatedException` when the model already has a customer. `asPayrexCustomer()`, `updatePayrexCustomer()`, `syncPayrexCustomerDetails()`, `deleteAsPayrexCustomer()`, `deletePayrexPaymentMethod()` and `chargeWithPayrex()` throw a `CustomerNotCreatedException` when it has none. Both are `LogicException`s from `LegionHQ\LaravelPayrex\Exceptions`: a mistake in your code, not a failed request.

To link a payment intent, checkout session or billing statement to the customer, pass `customerId: $user->payrexCustomerId()`.

`syncPayrexCustomerDetails()` reads the name and email the same way `createAsPayrexCustomer()` does, so a [custom `payrexCustomerName()`](#customization) applies. A value the model doesn't have isn't sent, and PayRex keeps the one it has. To keep PayRex in step when a user changes their details, call it from a model event:

```php
use LegionHQ\LaravelPayrex\Concerns\HasPayrexCustomer;

class User extends Authenticatable
{
    use HasPayrexCustomer;

    protected static function booted(): void // [!code focus:8]
    {
        static::updated(function (User $user) {
            if ($user->hasPayrexCustomerId() && $user->wasChanged(['name', 'email'])) {
                $user->syncPayrexCustomerDetails();
            }
        });
    }
}
```

## Creating the Customer in Two Requests at Once

Two requests that create the customer for the same model at the same moment each create one: the ID saved last wins and the other customer is left unused in PayRex. Where that can happen, hold a lock and reload the model inside it, so the request that waited sees the customer the first one created:

```php
use Illuminate\Support\Facades\Cache;

$customerId = Cache::lock("payrex-customer:{$user->getKey()}", 10)->block(5, function () use ($user) {
    $user->refresh();

    return $user->ensurePayrexCustomerId();
});
```

## Finding the Model in a Webhook Listener

`findByPayrexCustomerId()` returns the model that holds a customer ID, or `null`:

```php
use App\Models\User;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

Event::listen(function (PaymentIntentSucceeded $event) {
    $user = User::findByPayrexCustomerId($event->data()->customerId);

    // ...
});
```

## Saved Payment Methods

The trait also saves a payment method for the customer and charges it later. Each method sets the model's customer ID itself, so a `customer_id` in `params:` can't point it at someone else. `createPayrexSetupIntent()` and `createPayrexCustomerSession()` create the PayRex customer first when the model has none.

```php
use LegionHQ\LaravelPayrex\Enums\SetupIntentUsage;

// Start saving a GCash or Maya account (finished in PayRex.js)
$setupIntent = $user->createPayrexSetupIntent(
    paymentMethods: ['gcash', 'maya'],
    usage: SetupIntentUsage::OffSession,
);

// List and remove saved methods (an empty list when the model has no customer yet)
$methods = $user->payrexPaymentMethods(); // PayrexCollection
$user->deletePayrexPaymentMethod('pm_xxxxx');

// Charge a saved method without the customer present
$paymentIntent = $user->chargeWithPayrex(
    99900,
    'pm_xxxxx',
    description: 'Pro plan, December',
);
```

`chargeWithPayrex()` creates a payment intent and attaches the method. The intent is usually still `processing`; `PaymentIntentSucceeded` confirms the charge. If PayRex refuses the method, the intent is canceled and the error is thrown. The full flow, PayRex.js included, is in [Saved Payment Methods](/guide/saved-payment-methods).

## Customization

Override these methods on your model:

```php
use LegionHQ\LaravelPayrex\PayrexClient;

// The name and email sent to PayRex (default: name, email)
public function payrexCustomerName(): ?string
{
    return $this->full_name;
}

public function payrexCustomerEmail(): ?string
{
    return $this->contact_email;
}

// The column with the customer ID (default: payrex_customer_id)
public function payrexCustomerIdColumn(): string
{
    return 'prx_customer_id';
}

// The client the trait uses, for example another PayRex account per team
protected function payrexClient(): PayrexClient
{
    return app(PayrexClient::class)
        ->withSecretKey($this->team->payrex_secret_key);
}
```

If your model has no `name` attribute, override `payrexCustomerName()`. Otherwise, with `Model::preventAccessingMissingAttributes()` turned on, creating the customer throws.

`withSecretKey()` keeps your other settings and works with `Payrex::fake()`; see [Several PayRex Accounts](/guide/configuration#several-payrex-accounts).

## Methods

| Method | Returns |
|---|---|
| `payrexCustomerId()` | `?string` |
| `hasPayrexCustomerId()` | `bool` |
| `findByPayrexCustomerId(?string $customerId)` (static) | `?static` |
| `createAsPayrexCustomer(name:, email:, currency:, billingDetails:, billingStatementPrefix:, nextBillingStatementSequenceNumber:, metadata:, params:)` | `Customer` |
| `createOrGetPayrexCustomer(…)`, same arguments | `Customer` |
| `ensurePayrexCustomerId(…)`, same arguments | `string` |
| `asPayrexCustomer()` | `Customer` |
| `updatePayrexCustomer(…)`, same arguments | `Customer` |
| `syncPayrexCustomerDetails()` | `Customer` |
| `deleteAsPayrexCustomer()` | `DeletedResource` |
| `createPayrexSetupIntent(paymentMethods:, usage:, description:, metadata:, params:)` | `SetupIntent` |
| `payrexPaymentMethods(limit:, before:, after:, params:)` | `PayrexCollection<PaymentMethod>` |
| `deletePayrexPaymentMethod(string $paymentMethodId)` | `DeletedResource` |
| `createPayrexCustomerSession(paymentIntentId:, components:, params:)` | `CustomerSession` |
| `chargeWithPayrex(int $amount, string $paymentMethodId, paymentMethods:, currency:, description:, statementDescriptor:, paymentMethodOptions:, metadata:, params:)` | `PaymentIntent` |

Every argument after the required ones is optional. `params:` takes a PayRex parameter that has no argument yet, with PayRex's name.
