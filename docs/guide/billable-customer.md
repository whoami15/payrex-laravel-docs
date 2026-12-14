---
title: Billable Customer
description: Link an Eloquent model to a PayRex customer with the HasPayrexCustomer trait, start checkouts, create payment intents and billing statements, and charge saved payment methods.
---

# Billable Customer

The `HasPayrexCustomer` trait links an Eloquent model, usually `User`, to a PayRex customer. It stores the customer's ID on the model and applies it to every call, so you never pass it around yourself.

You need a PayRex customer for [billing statements](/guide/billing-statements-guide) and [saved payment methods](/guide/saved-payment-methods), and the trait can also start checkouts and payment intents for the customer. For one-off payments without accounts, skip this page.

## Setup

Publish and run the migration (or use `php artisan payrex:install`), which adds a nullable, indexed `payrex_customer_id` column to `users`:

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

// Send the model's current name, email and billing details to PayRex
$user->syncPayrexCustomerDetails();

// Delete it in PayRex and clear the ID on the model
$user->deleteAsPayrexCustomer();
```

`createAsPayrexCustomer()` sends the model's `name`, `email`, optional billing details (`payrexCustomerBillingDetails()`), and your default currency. The trait's methods take the same named arguments as the [customer methods](/api/customers#create-a-customer); a `name:`, `email:`, or `billingDetails:` you pass wins over the model's:

```php
$user->createAsPayrexCustomer(
    billingDetails: ['phone' => '+639171234567'],
    billingStatementPrefix: 'ACME',
    metadata: ['plan' => 'premium'],
);
```

### Errors and Edge Cases {#unsaved-model-and-state-guards}

| Situation | What happens |
|---|---|
| The model isn't saved yet | Creating a customer throws a `LogicException`. Save the model first |
| Neither the model nor your arguments have a name or an email | `createAsPayrexCustomer()` throws an `InvalidArgumentException`; PayRex requires both |
| The model already has a customer | `createAsPayrexCustomer()` throws a `CustomerAlreadyCreatedException` |
| The model has no customer yet | Methods that need one, such as `updatePayrexCustomer()` and `chargeWithPayrex()`, throw a `CustomerNotCreatedException` |
| The customer was deleted in PayRex | `deleteAsPayrexCustomer()` throws a [`ResourceNotFoundException`](/guide/error-handling) and the model keeps the ID |

The last case has two causes: the customer is gone, or your secret key belongs to another account or mode. Check the key first. If the customer is really gone, clear the ID yourself:

```php
$user->forceFill(['payrex_customer_id' => null])->save();
```

Three things about the ID column:

- Creating and deleting a customer saves only this column. Other unsaved changes on the model stay unsaved, and no `updated` event fires.
- If you load users with `select()`, include `payrex_customer_id`. Without it, `payrexCustomerId()` runs one extra query per user.
- `replicate()` leaves the ID out, so a copied user doesn't share the original's customer and saved payment methods. If your model has its own `replicate()`, leave the column out there too.

### Keeping Customer Details in Sync

`syncPayrexCustomerDetails()` sends the model's current name, email and billing details. A value the model doesn't have isn't sent, and PayRex keeps the one it has.

To sync whenever a user changes, queue a job from the model's `updated` event. A direct call there would make every save wait for PayRex, and fail when PayRex can't be reached. `afterCommit()` keeps the job from running when the database transaction is rolled back:

```php
// app/Jobs/SyncPayrexCustomer.php
namespace App\Jobs;

use App\Models\User;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

final class SyncPayrexCustomer implements ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    /** @var array<int, int> */
    public array $backoff = [10, 60];

    public function __construct(public User $user) {}

    public function handle(): void
    {
        if (! $this->user->hasPayrexCustomerId()) {
            return;
        }

        $this->user->syncPayrexCustomerDetails();
    }
}
```

```php
// app/Models/User.php
use App\Jobs\SyncPayrexCustomer;
use LegionHQ\LaravelPayrex\Concerns\HasPayrexCustomer;

class User extends Authenticatable
{
    use HasPayrexCustomer;

    protected static function booted(): void // [!code focus:12]
    {
        static::updated(function (User $user) {
            if (! $user->hasPayrexCustomerId()) {
                return;
            }

            if ($user->wasChanged(['name', 'email'])) {
                SyncPayrexCustomer::dispatch($user)->afterCommit();
            }
        });
    }
}
```

## Checkouts & Payment Intents

`payrexCheckout()` and `payrexPaymentIntent()` return the same builders as `Payrex::checkout()` and `Payrex::paymentIntent()`, with the customer filled in. The PayRex customer is created first when the model has none:

::: code-group

```php [Checkout Session]
return $user->payrexCheckout() // [!code focus]
    ->item("Order #{$order->id}", $order->total) // in centavos
    ->paymentMethods(['card', 'gcash'])
    ->successUrl(route('checkout.success'))
    ->cancelUrl(route('checkout.cancel'))
    ->withMetadata('order_id', $order->id)
    ->redirect();
```

```php [Payment Intent]
$paymentIntent = $user // [!code focus:2]
    ->payrexPaymentIntent($order->total) // in centavos
    ->paymentMethods(['card', 'gcash'])
    ->withMetadata('order_id', $order->id)
    ->create();
```

:::

For other PayRex calls, pass the ID yourself:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$statement = Payrex::billingStatements()->create(
    customerId: $user->ensurePayrexCustomerId(), // [!code focus]
    description: 'March 2026 invoice',
    paymentSettings: ['payment_methods' => ['card', 'gcash']],
);
```

## Creating the Customer in Two Requests at Once

If two requests create the customer for the same model at the same moment, for example on a double click, both use the same customer, so you don't need a lock. The trait saves the ID only while the column is still empty. The request that comes second deletes the customer it created and uses the saved one.

If you call `createAsPayrexCustomer()` yourself, the second request gets a `CustomerAlreadyCreatedException`, as for any model that has a customer.

## Finding the Model in a Webhook Listener

`findByPayrexCustomerId()` returns the model that holds a customer ID, or `null`. When no active model has the ID, it returns a soft-deleted one, because a payment can still arrive after an account was deleted:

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

The trait also saves a payment method for the customer and charges it later. [Saved Payment Methods](/guide/saved-payment-methods) has the whole flow, with the payment form and the webhook listeners:

```php
use LegionHQ\LaravelPayrex\Enums\SetupIntentUsage;

// Start saving a wallet; the customer finishes it in the browser
$setupIntent = $user->createPayrexSetupIntent(
    paymentMethods: ['gcash', 'maya'],
    usage: SetupIntentUsage::OffSession,
);

// The saved methods; empty when the model has no customer yet
$method = $user->payrexPaymentMethods()->first();

if ($method !== null) {
    $paymentIntent = $user->chargeWithPayrex( // [!code focus:5]
        99900,
        $method, // or its ID
        description: 'Pro plan, December',
    );

    $user->deletePayrexPaymentMethod($method); // or its ID
}
```

## Customization

Override these methods on your model:

```php
use LegionHQ\LaravelPayrex\Data\Address;
use LegionHQ\LaravelPayrex\Data\BillingDetails;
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

// Optional phone and address sent on create and sync (default: null)
public function payrexCustomerBillingDetails(): BillingDetails|array|null
{
    return BillingDetails::make(
        phone: $this->phone,
        address: Address::make(
            line1: $this->address_line_1,
            city: $this->city,
            country: 'PH',
        ),
    );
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

To use another client for one block of code only, pass it to `withPayrexClient()`:

```php
$session = $user->withPayrexClient(
    Payrex::withSecretKey($tenant->payrex_secret_key),
    fn (User $billable) => $billable->payrexCheckout()
        ->item('Pro Plan', 99900)
        ->successUrl(route('checkout.success'))
        ->cancelUrl(route('checkout.cancel'))
        ->create(),
);
```

[Multi-Tenancy](/guide/multi-tenancy) covers apps where each tenant has its own PayRex account.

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
| `payrexCheckout()` | `CheckoutBuilder` |
| `payrexPaymentIntent(int $amount)` | `PaymentIntentBuilder` |
| `withPayrexClient(PayrexClient $client, Closure $callback)` | What the callback returns |
| `createPayrexSetupIntent(paymentMethods:, usage:, description:, metadata:, params:)` | `SetupIntent` |
| `payrexPaymentMethods(limit:, before:, after:, params:)` | `PayrexCollection<PaymentMethod>` |
| `deletePayrexPaymentMethod(PaymentMethod\|string $paymentMethodId)` | `DeletedResource` |
| `createPayrexCustomerSession(paymentIntentId:, components:, params:)` | `CustomerSession` |
| `chargeWithPayrex(int $amount, PaymentMethod\|string $paymentMethodId, paymentMethods:, currency:, description:, statementDescriptor:, paymentMethodOptions:, metadata:, params:)` | `PaymentIntent` |
| `payrexCustomerName()` | `?string` |
| `payrexCustomerEmail()` | `?string` |
| `payrexCustomerBillingDetails()` | `BillingDetails\|array\|null` |
| `payrexCustomerIdColumn()` | `string` |

Every argument after the required ones is optional. `params:` takes a PayRex parameter that has no argument yet, with PayRex's name.
