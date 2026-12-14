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

Mount the payment form with the setup intent's client secret and call `attachPaymentMethod()`, as for a [payment](/guide/elements#step-2-mount-the-payment-form). The browser doesn't submit the form until the customer ticks the consent box:

```blade
<form id="setup-form">
    <div id="payment-element"></div>

    <label>
        <input type="checkbox" required>
        Save this account and charge it ₱999.00 every month until I cancel.
    </label>

    <p id="error-message"></p>
    <button type="submit" disabled>Save</button>
</form>

<script src="https://js.payrexhq.com"></script>
<script type="module">
    const form = document.getElementById('setup-form');
    const button = form.querySelector('button');
    const error = document.getElementById('error-message');

    // The route of the controller in step 1
    const response = await fetch(@js(route('payment-methods.store')), {
        method: 'POST',
        headers: {
            'X-CSRF-TOKEN': @js(csrf_token()),
            Accept: 'application/json',
        },
    });

    if (!response.ok) {
        error.textContent = 'The form did not load. Reload the page.';
        throw new Error(`The request failed: ${response.status}`);
    }

    const { client_secret, return_url } = await response.json();

    const payrex = window.Payrex(@js(Payrex::publicKey()));
    const elements = payrex.elements({ clientSecret: client_secret });
    elements
        .create('payment', { layout: 'accordion' })
        .mount('#payment-element');

    button.disabled = false;

    form.addEventListener('submit', async (event) => {
        event.preventDefault();
        button.disabled = true;
        error.textContent = '';

        await payrex.attachPaymentMethod({ // [!code highlight:4]
            elements,
            options: { return_url },
        });

        // Only reached when the account wasn't saved
        error.textContent =
            'Your account was not saved. Check the form and try again.';
        button.disabled = false;
    });
</script>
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

Pass a [`PaymentMethod`](/api/payment-methods) or its ID to `chargeWithPayrex()`:

::: code-group

```php [With a PaymentMethod]
$method = $user->payrexPaymentMethods()->first();

if ($method === null) {
    return to_route('payment-methods.create');
}

$paymentIntent = $user->chargeWithPayrex( // [!code focus:5]
    99900,
    $method,
    description: 'Pro plan, December',
);

$paymentIntent->status; // usually PaymentIntentStatus::Processing
```

```php [With a Payment Method ID]
use LegionHQ\LaravelPayrex\Enums\PaymentMethodType;

$paymentIntent = $user->chargeWithPayrex( // [!code focus:6]
    99900,
    'pm_xxxxx',
    paymentMethods: [PaymentMethodType::GCash],
    description: 'Pro plan, December',
);

$paymentIntent->status; // usually PaymentIntentStatus::Processing
```

:::

`chargeWithPayrex()` creates a payment intent for the customer and attaches the saved method:

- **Wait for the webhook.** The charge is confirmed when `PaymentIntentSucceeded` arrives, not when the method returns.
- **Name the method's type when you pass an ID.** The payment intent has to allow it. With a `PaymentMethod` the trait fills in `paymentMethods:` for you; with an ID and no `paymentMethods:`, PayRex uses the methods enabled in your account's settings.
- **When PayRex refuses the charge,** you get its error, an `InvalidRequestException` or a `ResourceNotFoundException`. The customer was not charged, and the trait has canceled the new payment intent.
- **When the result is unknown,** such as after a timeout, you get a `ChargeUnconfirmedException`: the customer may have been charged. Save the ID of its `paymentIntent`, and retrieve that payment intent before you charge the customer again. [Charging on a Schedule](#charging-on-a-schedule) does this.
- **Any other `PayrexException`** comes from creating the payment intent, before the charge itself. The customer was not charged.
- **It takes the other [payment intent arguments](/api/payment-intents#create-a-payment-intent)** too, such as `metadata:` and `statementDescriptor:`.

Without the trait:

```php
$paymentIntent = Payrex::paymentIntents()->create(
    amount: 99900,
    paymentMethods: ['gcash'],
    customerId: $customerId,
);
$paymentIntent = Payrex::paymentIntents()
    ->attach($paymentIntent->id, 'pm_xxxxx');
```

## Charging on a Schedule

A subscription charges its saved method once per period. PayRex has no idempotency keys, so a job that runs twice charges twice unless your database stops it. This example keeps one row per subscription and month in a `charges` table, and a job may only charge a row that it moves from `due` to `charging`:

| Status | Meaning |
|---|---|
| `due` | Not charged yet, or ready for another attempt |
| `charging` | Sent to PayRex; the result isn't known yet |
| `paid` | PayRex confirmed the payment |
| `failed` | PayRex refused the charge, or the payment failed |

```php
// database/migrations/xxxx_xx_xx_xxxxxx_create_charges_table.php
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

Schema::create('charges', function (Blueprint $table) {
    $table->id();
    $table->foreignId('subscription_id')->constrained();
    $table->string('period', 7); // '2026-12'
    $table->unsignedBigInteger('amount'); // in centavos
    $table->string('status')->default('due');
    $table->string('payment_intent_id')->nullable();
    $table->string('payment_id')->nullable();
    $table->timestamps();

    $table->unique(['subscription_id', 'period']);
});
```

### The Charge Model

`markPaid()` moves the subscription to its next month, and `markFailed()` stops it until the customer saves another method. Both change only a charge that is still `charging`, so a repeated webhook can't renew a subscription twice:

```php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Facades\DB;
use LegionHQ\LaravelPayrex\Data\PaymentIntent;

final class Charge extends Model
{
    protected $fillable = [
        'period',
        'amount',
        'status',
        'payment_intent_id',
        'payment_id',
    ];

    /** @return BelongsTo<Subscription, $this> */
    public function subscription(): BelongsTo
    {
        return $this->belongsTo(Subscription::class);
    }

    public function moveStatus(string $from, string $to): bool
    {
        return self::query()
            ->whereKey($this->id)
            ->where('status', $from)
            ->update(['status' => $to]) === 1;
    }

    public function markPaid(PaymentIntent $paymentIntent): void
    {
        DB::transaction(function () use ($paymentIntent): void {
            if (! $this->moveStatus('charging', 'paid')) {
                return;
            }

            $this->update([
                'payment_intent_id' => $paymentIntent->id,
                'payment_id' => $paymentIntent->latestPaymentId,
            ]);

            $this->subscription->update([
                'renews_at' => $this->subscription->renews_at
                    ->addMonthNoOverflow(),
            ]);
        });
    }

    public function markFailed(): void
    {
        DB::transaction(function (): void {
            if ($this->moveStatus('charging', 'failed')) {
                $this->subscription->update(['status' => 'past_due']);
            }
        });
    }
}
```

### The Charge Job

`$tries = 1` keeps the queue from running the job again on its own:

```php
namespace App\Jobs;

use App\Models\Subscription;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use LegionHQ\LaravelPayrex\Exceptions\ChargeUnconfirmedException;
use LegionHQ\LaravelPayrex\Exceptions\InvalidRequestException;
use LegionHQ\LaravelPayrex\Exceptions\PayrexException;
use LegionHQ\LaravelPayrex\Exceptions\ResourceNotFoundException;

final class ChargeSubscription implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public function __construct(public Subscription $subscription) {}

    public function handle(): void
    {
        $user = $this->subscription->user;

        if (blank($user->payment_method_id)) {
            $this->subscription->update(['status' => 'past_due']);

            return;
        }

        $charge = $this->subscription->charges()->firstOrCreate( // [!code focus:12]
            ['period' => $this->subscription->renews_at->format('Y-m')],
            [
                'amount' => $this->subscription->price, // in centavos
                'status' => 'due',
            ],
        );

        // Another job is charging this month, or has charged it already
        if (! $charge->moveStatus('due', 'charging')) {
            return;
        }

        try {
            $paymentIntent = $user->chargeWithPayrex(
                $charge->amount,
                $user->payment_method_id, // saved in step 2
                paymentMethods: ['gcash', 'maya'],
                description: "Pro plan, {$charge->period}",
                metadata: ['charge_id' => $charge->id],
            );
        } catch (ChargeUnconfirmedException $exception) {
            // The hourly check below asks PayRex for the result
            $paymentIntent = $exception->paymentIntent;
        } catch (
            InvalidRequestException|ResourceNotFoundException $exception
        ) {
            // PayRex refused the charge, so the customer wasn't charged
            $charge->markFailed();
            report($exception);

            return;
        } catch (PayrexException $exception) {
            // The charge itself was never sent: charge again tomorrow
            $charge->moveStatus('charging', 'due');

            throw $exception;
        }

        $charge->update(['payment_intent_id' => $paymentIntent->id]);
    }
}
```

A charge without a confirmed result stays `charging` and has its payment intent's ID, so the next daily run doesn't charge the customer a second time.

### The Result of a Charge

A successful charge sends `payment_intent.succeeded`. `charge_id` in the metadata finds the row, even when the job stopped before it saved the payment intent's ID:

```php
use App\Models\Charge;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

Event::listen(function (PaymentIntentSucceeded $event) {
    $paymentIntent = $event->data();

    Charge::query()
        ->find($paymentIntent->metadata('charge_id'))
        ?->markPaid($paymentIntent);
});
```

If you also have a listener that marks orders paid, let it [skip payments without an order](/guide/webhooks#listener-classes).

PayRex sends no webhook for a payment that fails, so ask for the result of charges that stay `charging`. The scheduler does both: it queues the subscriptions that are due, and checks the open charges:

```php
// routes/console.php
use App\Jobs\ChargeSubscription;
use App\Models\Charge;
use App\Models\Subscription;
use Illuminate\Support\Facades\Schedule;
use LegionHQ\LaravelPayrex\Facades\Payrex;

Schedule::call(function (): void {
    Subscription::query()
        ->where('status', 'active')
        ->where('renews_at', '<=', now())
        ->each(function (Subscription $subscription): void {
            ChargeSubscription::dispatch($subscription);
        });
})->daily();

Schedule::call(function (): void {
    Charge::query()
        ->where('status', 'charging')
        ->whereNotNull('payment_intent_id')
        ->where('updated_at', '<=', now()->subHour())
        ->lazyById()
        ->each(fn (Charge $charge) => rescue(function () use ($charge) {
            $paymentIntent = Payrex::paymentIntents()
                ->retrieve($charge->payment_intent_id);

            match (true) {
                $paymentIntent->isSucceeded() => $charge
                    ->markPaid($paymentIntent),
                $paymentIntent->hasFailed() => $charge->markFailed(),
                // The charge never reached PayRex: charge again tomorrow
                $paymentIntent->isAwaitingPaymentMethod() => $charge
                    ->moveStatus('charging', 'due'),
                default => null, // still processing
            };
        }));
})->hourly();
```

`rescue()` reports a request that fails and moves on to the next charge.

A charge that is `charging` without a `payment_intent_id` needs a person: the worker stopped in the middle of the request. Look for the payment in the PayRex dashboard, then set the charge to `due` if there is none.

### Charging Again after a Failure

A failed charge makes the subscription `past_due`. When the customer saves another method, make the charge `due` and the subscription `active` again; the next daily run charges the same row. Extend the `SetupIntentSucceeded` listener from [step 2](#step-2-save-the-method-with-payrex-js):

```php
use App\Models\User;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\SetupIntentSucceeded;

Event::listen(function (SetupIntentSucceeded $event) {
    $setupIntent = $event->data();
    $user = User::findByPayrexCustomerId($setupIntent->customerId);

    if ($user === null) {
        return;
    }

    $user->update(['payment_method_id' => $setupIntent->paymentMethodId]);

    $pastDue = $user->subscriptions()->where('status', 'past_due')->get();

    foreach ($pastDue as $subscription) {
        $subscription->charges()
            ->where('status', 'failed')
            ->update(['status' => 'due']);
        $subscription->update(['status' => 'active']);
    }
});
```

## Listing and Removing Saved Methods

```php
// Empty when the user has no PayRex customer yet
$methods = $user->payrexPaymentMethods();

foreach ($methods as $method) {
    $method->id;      // 'pm_xxxxx'
    $method->type;    // PaymentMethodType::GCash
    $method->phone(); // the wallet's number, when PayRex includes it
}

$user->deletePayrexPaymentMethod('pm_xxxxx'); // or pass $method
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

    $user->chargeWithPayrex(99900, 'pm_xxxxx', paymentMethods: ['gcash']);

    Payrex::assertSent('POST payment_intents', [
        'amount' => 99900,
        'customer_id' => 'cus_123',
    ]);
    Payrex::assertSent('POST payment_intents/*/attach', [
        'payment_method_id' => 'pm_xxxxx',
    ]);
});
```

The [demo application](/guide/demo-application) shows this flow under **Explore → Saved Payment Methods**.

## Further Reading

- [Setup Intents API](/api/setup-intents) — Parameters and statuses
- [Payment Methods API](/api/payment-methods) — The saved method's fields and helpers
