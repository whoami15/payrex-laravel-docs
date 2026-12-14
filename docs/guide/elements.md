---
title: Elements
description: Build a custom payment form with PayRex Elements and PayRex.js in a Laravel application, with Blade, Livewire, Vue and React examples.
---

# Elements

Elements is a payment form that PayRex draws inside your own page, so the customer never leaves your site to pay. It works in three steps:

1. Your server creates a [payment intent](/guide/concepts#payment-intent) and sends its client secret to the browser.
2. PayRex.js, PayRex's JavaScript library, shows the form. The customer's card or wallet details go straight to PayRex, never through your server.
3. PayRex sends the customer back to a page of yours, and a [webhook](/guide/webhooks) tells your server the payment succeeded.

To send customers to a page PayRex hosts instead, see [Checkout Sessions](/guide/checkout-sessions-guide).

<ElementsPaymentFlow />

## Step 1: Create a Payment Intent

Add a route that gives the browser what it needs to pay for an order: the `client_secret` of the order's payment intent, which lets the browser complete this one payment, and the URL PayRex should send the customer back to afterwards. The amount comes from your database:

```php
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use LegionHQ\LaravelPayrex\Data\PaymentIntent;
use LegionHQ\LaravelPayrex\Facades\Payrex;

final class OrderPaymentController
{
    public function __invoke(Order $order): JsonResponse
    {
        $lock = Cache::lock("payment:{$order->id}", 60); // [!code focus:8]

        $paymentIntent = $lock->block(10, function () use ($order) {
            $order->refresh(); // another request may have saved an intent

            return $this->reusableIntent($order)
                ?? $this->createIntent($order);
        });

        return response()->json([ // [!code highlight:4]
            'client_secret' => $paymentIntent->clientSecret,
            'return_url' => route('orders.return', $order),
        ]);
    }

    protected function reusableIntent(Order $order): ?PaymentIntent
    {
        if ($order->payment_intent_id === null) {
            return null;
        }

        $paymentIntent = Payrex::paymentIntents()
            ->retrieve($order->payment_intent_id);

        // Already paid, being confirmed, or held on the card // [!code focus:8]
        if (
            $paymentIntent->isSucceeded()
            || $paymentIntent->isProcessing()
            || $paymentIntent->isAwaitingCapture()
        ) {
            abort(409, 'This order is already paid or being paid.');
        }

        // A canceled intent can't be paid; make a new one instead
        if ($paymentIntent->isCanceled()) {
            return null;
        }

        // The total may have changed since the intent was created
        return $paymentIntent->amount === $order->total
            ? $paymentIntent
            : Payrex::paymentIntents()
                ->update($paymentIntent, amount: $order->total);
    }

    protected function createIntent(Order $order): PaymentIntent
    {
        $paymentIntent = Payrex::paymentIntents()->create( // [!code highlight:6]
            amount: $order->total, // in centavos
            paymentMethods: ['card', 'gcash', 'maya', 'qrph'],
            description: "Order #{$order->id}",
            metadata: ['order_id' => $order->id],
        );

        $order->update(['payment_intent_id' => $paymentIntent->id]);

        return $paymentIntent;
    }
}
```

Each order gets one payment intent, kept in a nullable `payment_intent_id` column on your `orders` table, so reloading the page doesn't create another one. A customer can pay and reload the page before the webhook has marked the order paid; the three status checks answer `409` then, so they can't pay twice. A new intent is made only when the previous one was canceled.

If the order's total has changed, loading the page also updates the intent's `amount`. A form that is already open still charges the old total, so [update the amount](/api/payment-intents#update-a-payment-intent) where your app changes the total as well.

The lock is for two requests at the same moment, for example from two tabs: the second waits for the first and then gets the same payment intent. If your app runs on several servers, they have to share the cache store.

The routes below only let the order's owner pay a pending order:

```php
// routes/web.php
use App\Http\Controllers\OrderPaymentController;
use App\Http\Controllers\OrderReturnController;
use Illuminate\Support\Facades\Route;

Route::post('orders/{order}/pay', OrderPaymentController::class)
    ->can('pay', 'order') // [!code highlight]
    ->name('orders.pay');

Route::get('orders/{order}/return', OrderReturnController::class)
    ->can('view', 'order') // [!code highlight]
    ->name('orders.return');
```

`can()` runs your `OrderPolicy` before the controller, so nobody gets the client secret of another customer's order, or sees its result:

```php
// app/Policies/OrderPolicy.php
public function pay(User $user, Order $order): bool
{
    return $order->user()->is($user) && $order->status === 'pending';
}

public function view(User $user, Order $order): bool
{
    return $order->user()->is($user);
}
```

For a guest checkout without accounts, use a [signed URL](https://laravel.com/docs/urls#signed-urls) for the order's payment page instead.

::: warning Never let the browser set the amount
Compute the amount on your server. Only the `client_secret` and your public key reach the browser.
:::

To authorize a card now and capture later, create the intent as shown in [Hold then Capture](/guide/hold-then-capture); the frontend stays the same. Every parameter is in the [Payment Intents API](/api/payment-intents).

## Exposing the Public Key

`Payrex::publicKey()` returns `PAYREX_PUBLIC_KEY`, which is safe to pass to the browser:

::: code-group

```php [Blade]
use LegionHQ\LaravelPayrex\Facades\Payrex;

return view('checkout', [
    'order' => $order,
    'payrexPublicKey' => Payrex::publicKey(),
]);
```

```php [Inertia]
use LegionHQ\LaravelPayrex\Facades\Payrex;

// HandleInertiaRequests::share()
return [
    ...parent::share($request),
    'payrex' => ['publicKey' => Payrex::publicKey()],
];
```

:::

## Step 2: Mount the Payment Form

Load PayRex.js with a `<script>` tag. For the Vue and React examples, put it in the `<head>` of your app's Blade layout:

```blade
<script src="https://js.payrexhq.com"></script>

{{-- When your Content Security Policy uses a nonce: --}}
<script src="https://js.payrexhq.com" nonce="{{ $cspNonce }}"></script>
```

::: danger Do not self-host PayRex.js
PayRex requires you to load it from `https://js.payrexhq.com` and not to keep a copy on your own server or in your bundle, which helps you stay within the card-security rules (PCI DSS). To `import` it instead, the [`payrex-js`](https://github.com/payrexhq/payrex-js) npm package loads the same script: `const payrex = await loadPayrex('pk_test_...')`.
:::

Then ask your route for a client secret, show the form, and call `attachPaymentMethod()` when the customer clicks Pay. If PayRex accepts the payment method, it sends the customer to `return_url`. The call only returns when the payment didn't go through. PayRex's form shows the reason, such as a declined card, and what the call returns differs from error to error, so the examples show a message of their own.

`mount()` takes a CSS selector, not an element, so give the container an `id`:

::: code-group

```blade [Blade]
<form id="payment-form">
  <div id="payment-element"></div>
  <p id="error-message"></p>
  <button type="submit" disabled>Pay</button>
</form>

<script src="https://js.payrexhq.com"></script>
<script type="module">
  const payrex = window.Payrex(@js($payrexPublicKey));
  const form = document.getElementById('payment-form');
  const button = form.querySelector('button');
  const error = document.getElementById('error-message');

  const response = await fetch(@js(route('orders.pay', $order)), {
    method: 'POST',
    headers: {
      'X-CSRF-TOKEN': @js(csrf_token()),
      Accept: 'application/json',
    },
  });

  if (!response.ok) {
    error.textContent = 'The form did not load. Reload the page.';
    throw new Error(`orders.pay answered ${response.status}`);
  }

  const { client_secret, return_url } = await response.json();

  const elements = payrex.elements({ clientSecret: client_secret }); // [!code highlight:2]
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

    // Only reached when the payment didn't go through
    error.textContent = 'Payment failed. Check the form and try again.';
    button.disabled = false;
  });
</script>
```

```vue [Vue]
<script setup>
import { onMounted, shallowRef } from 'vue';
import axios from 'axios';

const props = defineProps({
  publicKey: { type: String, required: true },
  intentUrl: { type: String, required: true },
});

const ready = shallowRef(false);
const busy = shallowRef(false);
const error = shallowRef(null);

let payrex;
let elements;
let returnUrl;

onMounted(async () => {
  try {
    const { data } = await axios.post(props.intentUrl);

    returnUrl = data.return_url;
    payrex = window.Payrex(props.publicKey);
    elements = payrex.elements({ clientSecret: data.client_secret }); // [!code highlight:4]
    elements
      .create('payment', { layout: 'accordion' })
      .mount('#payment-element');
    ready.value = true;
  } catch {
    error.value = 'The form did not load. Reload the page.';
  }
});

async function pay() {
  busy.value = true;
  error.value = null;

  await payrex.attachPaymentMethod({ // [!code highlight:4]
    elements,
    options: { return_url: returnUrl },
  });

  // Only reached when the payment didn't go through
  error.value = 'Payment failed. Check the form and try again.';
  busy.value = false;
}
</script>

<template>
  <form @submit.prevent="pay">
    <div id="payment-element" />
    <p v-if="error">{{ error }}</p>
    <button type="submit" :disabled="!ready || busy">Pay</button>
  </form>
</template>
```

```jsx [React]
import { useEffect, useRef, useState } from 'react';
import axios from 'axios';

export default function CheckoutForm({ publicKey, intentUrl }) {
  const payment = useRef(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // In development, StrictMode runs this effect twice. The first run's
    // request still answers, so it must not mount a second form.
    let cancelled = false;

    axios
      .post(intentUrl)
      .then(({ data }) => {
        if (cancelled) {
          return;
        }

        const payrex = window.Payrex(publicKey);
        const clientSecret = data.client_secret;
        const elements = payrex.elements({ clientSecret }); // [!code highlight:4]
        elements
          .create('payment', { layout: 'accordion' })
          .mount('#payment-element');

        payment.current = { payrex, elements, returnUrl: data.return_url };
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setError('The form did not load. Reload the page.');
        }
      });

    return () => {
      cancelled = true;
      payment.current = null;
      setReady(false);
    };
  }, [publicKey, intentUrl]);

  async function pay(event) {
    event.preventDefault();
    setBusy(true);
    setError(null);

    const { payrex, elements, returnUrl } = payment.current;
    await payrex.attachPaymentMethod({ // [!code highlight:4]
      elements,
      options: { return_url: returnUrl },
    });

    // Only reached when the payment didn't go through
    setError('Payment failed. Check the form and try again.');
    setBusy(false);
  }

  return (
    <form onSubmit={pay}>
      <div id="payment-element" />
      {error && <p>{error}</p>}
      <button type="submit" disabled={!ready || busy}>Pay</button>
    </form>
  );
}
```

:::

The Pay button stays disabled until the form is mounted. If the request for the client secret fails, for example with the `403` that `can()` answers for someone else's order or a `409` for an order that is already paid, the page shows a message instead of an empty form.

PayRex.js has no method for removing the form. When your Vue or React component goes away, its container goes with it, and so does the form inside. If you mount the form again without a page reload, PayRex.js logs a `postMessage` error about the old form in the console; the new form works.

::: info axios and the CSRF token
The Vue and React examples use axios, which new Laravel 13 apps don't include: run `npm install axios`. It returns Laravel's `XSRF-TOKEN` cookie as a header, so the request passes the CSRF check. The Blade example sends the token itself, in the `X-CSRF-TOKEN` header. In an Inertia v3 app you can use [`useHttp`](https://laravel.com/inertia/docs/http-requests) instead of axios.
:::

## Step 3: Handle the Return URL

After the customer pays (or gives up in their wallet app), PayRex redirects them to your `return_url`. Show them the right message there, but fulfill the order from the [webhook](/guide/webhooks): the customer may never load this page.

### On the Server (Recommended)

This is the `OrderReturnController` routed in step 1. The `payment_intent_id` saved on the order says which payment intent to check:

```php
use App\Models\Order;
use Illuminate\Http\RedirectResponse;
use Illuminate\View\View;
use LegionHQ\LaravelPayrex\Enums\PaymentIntentStatus;
use LegionHQ\LaravelPayrex\Facades\Payrex;

final class OrderReturnController
{
    public function __invoke(Order $order): View|RedirectResponse
    {
        if ($order->payment_intent_id === null) {
            return to_route('orders.show', $order);
        }

        $status = Payrex::paymentIntents() // [!code highlight:3]
            ->retrieve($order->payment_intent_id)
            ->status;

        $done = [
            PaymentIntentStatus::Succeeded,
            PaymentIntentStatus::Processing,
            PaymentIntentStatus::AwaitingCapture, // a held card
        ];

        if (! in_array($status, $done, true)) {
            // The payment failed; the customer can try again
            return to_route('orders.show', $order);
        }

        return view('orders.thanks', compact('order', 'status'));
    }
}
```

`Processing` means PayRex is still confirming the payment, and `AwaitingCapture` is a [held](/guide/hold-then-capture) card payment you capture later, so the thank-you page can say "paid" or "we'll confirm shortly" depending on `$status`.

#### Without a Saved ID

If your return page doesn't know the order, for example one return URL for every payment, read the payment intent from the `payment_intent_client_secret` that PayRex adds to the URL:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->retrieveByClientSecret( // [!code highlight:3]
    $request->string('payment_intent_client_secret')->value(),
);
```

`retrieveByClientSecret()` takes the payment intent's ID from the secret, retrieves it, and checks that its client secret is the one in the URL, so a visitor can't read another payment by editing the ID. A value that isn't a client secret, or doesn't match, throws an `InvalidClientSecretException`, a `PayrexException` you can catch with your other PayRex errors. `Payrex::setupIntents()->retrieveByClientSecret()` does the same for the `setup_intent_client_secret` of a [saved payment method](/guide/saved-payment-methods).

### In the Browser

PayRex adds a `payment_intent_client_secret` query parameter to your `return_url`, which PayRex.js can read:

```js
const params = new URLSearchParams(window.location.search);
const paymentIntent = await payrex.getPaymentIntent( // [!code highlight:3]
  params.get('payment_intent_client_secret'),
);

// paymentIntent.status: 'succeeded', 'processing', or
// 'awaiting_payment_method' when it failed (the customer can retry)
```

## Livewire + Elements {#livewire-elements}

Livewire replaces parts of the page when a property changes, for example when the customer applies a coupon. That would remove PayRex's form, so **put its container inside `wire:ignore`**. Alpine.js, which comes with Livewire, creates the form when the component loads:

```php
// app/Livewire/OrderCheckout.php
namespace App\Livewire;

use App\Models\Order;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Number;
use Illuminate\View\View;
use LegionHQ\LaravelPayrex\Data\PaymentIntent;
use LegionHQ\LaravelPayrex\Facades\Payrex;
use Livewire\Component;

final class OrderCheckout extends Component
{
    public Order $order;

    public string $clientSecret = '';

    public function mount(Order $order): void
    {
        $this->authorize('pay', $order);
        $this->order = $order;

        // Two tabs opened at the same moment get the same payment intent
        $paymentIntent = Cache::lock("payment:{$order->id}", 60)
            ->block(10, fn () => $this->payableIntent($order->refresh()));

        $this->clientSecret = (string) $paymentIntent->clientSecret;
    }

    protected function payableIntent(Order $order): PaymentIntent
    {
        $paymentIntent = $order->payment_intent_id
            ? Payrex::paymentIntents()->retrieve($order->payment_intent_id)
            : null;

        if (
            $paymentIntent?->isSucceeded()
            || $paymentIntent?->isProcessing()
            || $paymentIntent?->isAwaitingCapture()
        ) {
            abort(409, 'This order is already paid or being paid.');
        }

        if ($paymentIntent !== null && ! $paymentIntent->isCanceled()) {
            // The total may have changed since the intent was created
            return $paymentIntent->amount === $order->total
                ? $paymentIntent
                : Payrex::paymentIntents()
                    ->update($paymentIntent, amount: $order->total);
        }

        $paymentIntent = Payrex::paymentIntents()->create(
            amount: $order->total, // in centavos
            paymentMethods: ['card', 'gcash', 'maya', 'qrph'],
            description: "Order #{$order->id}",
            metadata: ['order_id' => $order->id],
        );

        $order->update(['payment_intent_id' => $paymentIntent->id]);

        return $paymentIntent;
    }

    public function render(): View
    {
        return view('livewire.order-checkout', [
            'publicKey' => Payrex::publicKey(),
            'returnUrl' => route('orders.return', $this->order),
            'total' => Number::currency($this->order->total / 100, 'PHP'),
        ]);
    }
}
```

```blade
{{-- resources/views/livewire/order-checkout.blade.php --}}
<form
    x-data="{
        payrex: null,
        elements: null,
        ready: false,
        busy: false,
        error: null,
        init() {
            this.payrex = window.Payrex(@js($publicKey));
            this.elements = this.payrex.elements({
                clientSecret: @js($clientSecret),
            });
            this.elements
                .create('payment', { layout: 'accordion' })
                .mount('#payment-element');
            this.ready = true;
        },
        async submit() {
            this.busy = true;
            this.error = null;

            await this.payrex.attachPaymentMethod({
                elements: this.elements,
                options: { return_url: @js($returnUrl) },
            });

            // Only reached when the payment didn't go through
            this.error = 'Payment failed. Check the form and try again.';
            this.busy = false;
        },
    }"
    @submit.prevent="submit"
>
    {{-- Livewire leaves everything inside wire:ignore alone --}}
    <div wire:ignore> <!-- [!code focus:3] -->
        <div id="payment-element"></div>
    </div>

    <p x-show="error" x-text="error"></p>

    <button type="submit" :disabled="!ready || busy">
        <span x-show="!busy">Pay {{ $total }}</span>
        <span x-show="busy">Processing...</span>
    </button>
</form>

@assets
<script src="https://js.payrexhq.com"></script>
@endassets
```

If an action on the component changes the order's total, such as a coupon, update the payment intent in the same action, or the customer pays the old amount:

```php
Payrex::paymentIntents()->update(
    $this->order->payment_intent_id,
    amount: $this->order->total,
);
```

## Customizing the Form

```js
const elements = payrex.elements({
  clientSecret,
  style: { variables: { primaryColor: '#F63711' } },
});

elements.create('payment', {
  layout: 'accordion',
  defaultValues: {
    billingDetails: { name: 'Juan', email: 'juan@example.com' },
  },
  fields: {
    billingDetails: { phone: 'always', address: { line2: 'auto' } },
  },
});
```

| Option | Effect |
|---|---|
| `style.variables.primaryColor` | Your brand color |
| `layout: 'accordion'` | Payment methods in a collapsible list |
| `defaultValues.billingDetails` | Prefilled `name`, `email`, `phone` and `address` (`line1`, `line2`, `city`, `state`, `postalCode`, `country`) |
| `fields.billingDetails` | Per field: `'always'` shows it, `'auto'` lets PayRex decide by payment method |

PayRex may require every billing field regardless of `fields` if your chargeback rate rises. See [PayRex's Elements documentation](https://docs.payrex.com/docs/guide/developer_handbook/payments/integrations/elements) for every option.

## Further Reading

- [Security & Troubleshooting](/guide/security-and-troubleshooting#security-and-csp-checklist) — CSP headers for PayRex.js and 3DS challenges
- [Test Cards](/guide/test-cards) — Card numbers for test mode
