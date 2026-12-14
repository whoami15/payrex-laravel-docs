---
title: Saved Payment Methods
description: Save a customer's GCash or Maya account with a setup intent and PayRex.js, then charge it later without the customer present.
---

# Saved Payment Methods

Save a customer's payment method once, then charge it later for a subscription, a top-up, or a ride paid after it ends:

1. Your server creates a **setup intent** for the customer.
2. The customer saves a method in the browser with **PayRex.js** and approves it in their wallet app.
3. Later, your server **charges** the saved method.

::: warning Closed beta, GCash and Maya only
PayRex lists the Setup Intents API as a closed beta for GCash and Maya; cards are not supported yet. It works in test mode. For live mode, ask PayRex (`helloworld@payrex.com`) to enable it.
:::

::: danger Ask for consent
PayRex requires the customer's explicit consent, such as a "Save my payment method for future payments" checkbox, and terms that say how and how often you will charge it. PayRex restricts accounts that skip this.
:::

The examples use the [Billable Customer](/guide/billable-customer) trait, which adds the model's PayRex customer ID for you.

## Step 1: Create a Setup Intent

```php
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use LegionHQ\LaravelPayrex\Enums\SetupIntentUsage;

public function store(Request $request): JsonResponse
{
    $user = $request->user();

    // Creates the PayRex customer first when the user has none
    $setupIntent = $user->createPayrexSetupIntent( // [!code focus:4]
        paymentMethods: ['gcash', 'maya'],
        usage: SetupIntentUsage::OffSession, // customer absent
    );

    return response()->json([
        'client_secret' => $setupIntent->clientSecret,
        'return_url' => route('payment-methods.index'),
    ]);
}
```

Without the trait, call `Payrex::setupIntents()->create()` with `customerId`, `paymentMethods` and `usage`.

## Step 2: Save the Method with PayRex.js

Mount the payment form with the setup intent's client secret and call `attachPaymentMethod()`, as for a [payment](/guide/elements#step-2-mount-the-payment-form):

```js
// createSetupIntent() calls your endpoint from step 1
const { client_secret, return_url } = await createSetupIntent();

const payrex = window.Payrex(publicKey);
const elements = payrex.elements({ clientSecret: client_secret });
elements
  .create('payment', { layout: 'accordion' })
  .mount('#payment-element');

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  await payrex.attachPaymentMethod({
    elements,
    options: { return_url },
  });
});
```

PayRex sends the customer to their wallet app to approve, then back to `return_url` with a `setup_intent_client_secret` query parameter:

```js
const params = new URLSearchParams(location.search);
const setupIntent = await payrex.getSetupIntent(
  params.get('setup_intent_client_secret'),
);

// setupIntent.status === 'succeeded': the method is saved
```

PayRex also sends a `setup_intent.succeeded` webhook. The setup intent's `paymentMethodId` is the saved method; this listener keeps it in a `payment_method_id` column of your own:

```php
use App\Models\User;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\SetupIntentSucceeded;

Event::listen(function (SetupIntentSucceeded $event) {
    $setupIntent = $event->data();

    User::findByPayrexCustomerId($setupIntent->customerId)
        ?->update(['payment_method_id' => $setupIntent->paymentMethodId]);
});
```

## Step 3: Charge a Saved Method

```php
$paymentIntent = $user->chargeWithPayrex( // [!code focus:5]
    99900,
    'pm_xxxxx',
    description: 'Pro plan, December',
);

$paymentIntent->status; // usually PaymentIntentStatus::Processing
```

`chargeWithPayrex()` creates a payment intent for the customer and attaches the saved method. The charge is confirmed when the `PaymentIntentSucceeded` [webhook](/guide/webhooks) arrives. If PayRex refuses the saved method, for example because it was removed, `chargeWithPayrex()` cancels the payment intent it just created and throws PayRex's error, so a failed charge leaves no open intent behind. It takes the other [payment intent arguments](/api/payment-intents#create-a-payment-intent) too, such as `metadata:` and `statementDescriptor:`.

Without the trait:

```php
$paymentIntent = Payrex::paymentIntents()->create(
    amount: 99900,
    customerId: $customerId,
);
$paymentIntent = Payrex::paymentIntents()
    ->attach($paymentIntent->id, 'pm_xxxxx');
```

## Charging on a Schedule

For a subscription, a scheduled job charges each saved method once per period. Two things make that harder than it looks: PayRex has no idempotency keys, and a queued job that is retried calls `chargeWithPayrex()` again, which charges again. So record each charge in your database before you send it, and let only one attempt per period through.

This example keeps a `charges` table with `subscription_id`, `period` (such as `2026-12`), `amount`, `status`, a nullable `payment_intent_id` and `payment_id`, and a unique index on `subscription_id` and `period`. Every day, the scheduler queues a job for each subscription that is due:

```php
// routes/console.php
use App\Jobs\ChargeSubscription;
use App\Models\Subscription;
use Illuminate\Support\Facades\Schedule;

Schedule::call(function () {
    Subscription::query()
        ->where('status', 'active')
        ->where('renews_at', '<=', now())
        ->each(fn (Subscription $subscription) => ChargeSubscription::dispatch($subscription));
})->daily();
```

The job writes the charge first. The unique index turns a second attempt for the same period into an exception, and `$tries = 1` keeps the queue from retrying a charge on its own:

```php
namespace App\Jobs;

use App\Models\Subscription;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Foundation\Queue\Queueable;
use LegionHQ\LaravelPayrex\Exceptions\PayrexApiException;

final class ChargeSubscription implements ShouldQueue
{
    use Queueable;

    // A retry could charge twice: a failed job waits for a person instead
    public int $tries = 1;

    public function __construct(public Subscription $subscription) {}

    public function handle(): void
    {
        $period = $this->subscription->renews_at->format('Y-m');

        try {
            $charge = $this->subscription->charges()->create([
                'period' => $period,
                'amount' => $this->subscription->price,
                'status' => 'charging',
            ]);
        } catch (UniqueConstraintViolationException) {
            return; // This period is already charged, or being charged
        }

        try {
            $user = $this->subscription->user;

            $paymentIntent = $user->chargeWithPayrex(
                $charge->amount,
                $user->payment_method_id, // saved by the listener in step 2
                description: "Pro plan, {$period}",
                metadata: ['charge_id' => $charge->id],
            );
        } catch (PayrexApiException $exception) {
            // PayRex refused the charge, so nothing was taken, and
            // chargeWithPayrex() canceled its payment intent
            $charge->update(['status' => 'failed']);
            report($exception);

            return; // Ask the customer for another payment method
        }

        $charge->update(['payment_intent_id' => $paymentIntent->id]);
    }
}
```

The charge is paid when `PaymentIntentSucceeded` arrives. `charge_id` in the metadata finds the row even when the job stopped before it saved the payment intent's ID:

```php
use App\Models\Charge;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

Event::listen(function (PaymentIntentSucceeded $event) {
    $paymentIntent = $event->data();

    $paid = Charge::query()
        ->whereKey($paymentIntent->metadata['charge_id'] ?? null)
        ->where('status', 'charging')
        ->update([
            'status' => 'paid',
            'payment_intent_id' => $paymentIntent->id,
            'payment_id' => $paymentIntent->latestPaymentId,
        ]);

    if ($paid === 1) {
        // Move the subscription's renews_at to the next period
    }
});
```

`renews_at` moves only when a charge is paid, so the scheduler queues the job again the next day. The unique index stops that job before it reaches PayRex. A listener for orders can listen to the same event: each one finds its own row by its own metadata key.

A charge that is still `charging` a day later needs a person. A failed attempt sends no webhook, so retrieve the payment intent from `payment_intent_id`: `awaiting_payment_method` with a [`lastPaymentError`](/guide/error-handling#debugging-failed-payments) means the charge failed. Without a `payment_intent_id`, the job stopped mid-request, for example on an [`ApiConnectionException`](/guide/error-handling#connection-failures). Look the payment up in the PayRex dashboard before you charge that period again.

## Listing and Removing Saved Methods

```php
$methods = $user->payrexPaymentMethods(); // empty when the user has no customer yet

foreach ($methods as $method) {
    $method->id;   // 'pm_xxxxx'
    $method->type; // PaymentMethodType::GCash
}

$user->deletePayrexPaymentMethod('pm_xxxxx');
```

Without the trait: `Payrex::customers()->paymentMethods($customerId)` and `deletePaymentMethod($customerId, $paymentMethodId)`.

## Customer Sessions

To show a customer their saved methods in PayRex.js, PayRex requires a [customer session](/api/customer-sessions):

```php
$session = $user->createPayrexCustomerSession(
    paymentIntentId: $paymentIntent->id,
    components: ['payment_element' => [
        'payment_method_redisplay' => 'enabled',
        'payment_method_remove' => 'enabled',
    ]],
);
```

PayRex has not yet documented how PayRex.js receives the session's `clientSecret`; ask PayRex before you build on it.

## Testing

`Payrex::fake()` answers every call in this flow:

```php
use App\Models\User;
use LegionHQ\LaravelPayrex\Facades\Payrex;

it('charges the saved method', function () {
    Payrex::fake();
    $user = User::factory()
        ->create(['payrex_customer_id' => 'cus_123']);

    $user->chargeWithPayrex(99900, 'pm_xxxxx');

    Payrex::assertSent('POST payment_intents', ['amount' => 99900, 'customer_id' => 'cus_123']);
    Payrex::assertSent('POST payment_intents/*/attach', ['payment_method_id' => 'pm_xxxxx']);
});
```

The [demo application](/guide/demo-application) shows this flow under **Explore → Saved Payment Methods**.

## Further Reading

- [Setup Intents API](/api/setup-intents) — Parameters and statuses
- [Payment Methods API](/api/payment-methods) — The saved method's fields
