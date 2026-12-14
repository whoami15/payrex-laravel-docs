---
title: Elements
description: Build a custom payment form with PayRex Elements and PayRex.js in a Laravel application, with Blade, Vue and React examples.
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
use LegionHQ\LaravelPayrex\Data\PaymentIntent;
use LegionHQ\LaravelPayrex\Enums\PaymentIntentStatus;
use LegionHQ\LaravelPayrex\Facades\Payrex;

final class OrderPaymentController
{
    public function __invoke(Order $order): JsonResponse
    {
        $paymentIntent = $this->reusableIntent($order)
            ?? $this->createIntent($order);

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

        // A canceled intent can't be paid; make a new one instead
        return $paymentIntent->status === PaymentIntentStatus::Canceled
            ? null
            : $paymentIntent;
    }

    protected function createIntent(Order $order): PaymentIntent
    {
        $paymentIntent = Payrex::paymentIntents()->create( // [!code highlight:6]
            amount: $order->total, // centavos
            paymentMethods: ['card', 'gcash', 'maya', 'qrph'],
            description: "Order #{$order->id}",
            metadata: ['order_id' => $order->id],
        );

        $order->update(['payment_intent_id' => $paymentIntent->id]);

        return $paymentIntent;
    }
}
```

Each order gets one payment intent, kept in a nullable `payment_intent_id` column on your `orders` table, so reloading the page doesn't create another one; a new one is made only when the old one was canceled. If an order's total can change before it's paid, [update](/api/payment-intents#update-a-payment-intent) the intent's `amount` too. The routes below only let the order's owner pay a pending order.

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

`PAYREX_PUBLIC_KEY` is meant for the browser:

::: code-group

```php [Blade]
return view('checkout', [
    'order' => $order,
    'payrexPublicKey' => config('payrex.public_key'),
]);
```

```php [Inertia]
// HandleInertiaRequests::share()
return [
    ...parent::share($request),
    'payrex' => ['publicKey' => config('payrex.public_key')],
];
```

:::

## Step 2: Mount the Payment Form

Load PayRex.js from PayRex's domain:

```html
<script src="https://js.payrexhq.com"></script>
```

::: danger Do not self-host PayRex.js
Card-security rules (PCI DSS) require loading it from `https://js.payrexhq.com`, never from a copy on your own server. To `import` it instead, the [`payrex-js`](https://github.com/payrexhq/payrex-js) npm package loads the same script: `const payrex = await loadPayrex('pk_test_...')`.
:::

Then ask your route for a client secret, show the form, and call `attachPaymentMethod()` when the customer clicks Pay. If the payment goes through, PayRex sends the customer to `return_url`; the call only returns (with an error message) when something went wrong.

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
    error.textContent = 'The payment form could not be loaded. Reload the page to try again.';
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

    const result = await payrex.attachPaymentMethod({ // [!code highlight:4]
      elements,
      options: { return_url },
    });

    error.textContent = result?.error?.message ?? '';
    button.disabled = false;
  });
</script>
```

```vue [Vue]
<script setup>
import { onMounted, onUnmounted, shallowRef, useTemplateRef } from 'vue';
import axios from 'axios';

const props = defineProps({
  publicKey: { type: String, required: true },
  intentUrl: { type: String, required: true },
});

const container = useTemplateRef('payment-element');
const ready = shallowRef(false);
const busy = shallowRef(false);
const error = shallowRef(null);

let payrex;
let elements;
let paymentElement;
let returnUrl;

onMounted(async () => {
  try {
    const { data } = await axios.post(props.intentUrl);

    returnUrl = data.return_url;
    payrex = window.Payrex(props.publicKey);
    elements = payrex.elements({ clientSecret: data.client_secret }); // [!code highlight:3]
    paymentElement = elements.create('payment', {
      layout: 'accordion',
    });
    paymentElement.mount(container.value);
    ready.value = true;
  } catch {
    error.value = 'The payment form could not be loaded. Reload the page to try again.';
  }
});

onUnmounted(() => paymentElement?.unmount());

async function pay() {
  busy.value = true;

  const result = await payrex.attachPaymentMethod({ // [!code highlight:4]
    elements,
    options: { return_url: returnUrl },
  });

  error.value = result?.error?.message ?? null;
  busy.value = false;
}
</script>

<template>
  <form @submit.prevent="pay">
    <div ref="payment-element" />
    <p v-if="error">{{ error }}</p>
    <button type="submit" :disabled="!ready || busy">Pay</button>
  </form>
</template>
```

```jsx [React]
import { useEffect, useRef, useState } from 'react';
import axios from 'axios';

export default function CheckoutForm({ publicKey, intentUrl }) {
  const container = useRef(null);
  const payment = useRef(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    // In development, StrictMode runs this effect twice. The first run's
    // request still answers, so it must not mount a second form.
    let cancelled = false;
    let paymentElement;

    axios
      .post(intentUrl)
      .then(({ data }) => {
        if (cancelled) {
          return;
        }

        const payrex = window.Payrex(publicKey);
        const clientSecret = data.client_secret;
        const elements = payrex.elements({ clientSecret }); // [!code highlight:3]
        paymentElement = elements.create('payment', {
          layout: 'accordion',
        });
        paymentElement.mount(container.current);

        payment.current = { payrex, elements, returnUrl: data.return_url };
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) {
          setError('The payment form could not be loaded. Reload the page to try again.');
        }
      });

    return () => {
      cancelled = true;
      payment.current = null;
      paymentElement?.unmount();
      setReady(false);
    };
  }, [publicKey, intentUrl]);

  async function pay(event) {
    event.preventDefault();
    setBusy(true);

    const { payrex, elements, returnUrl } = payment.current;
    const result = await payrex.attachPaymentMethod({ // [!code highlight:4]
      elements,
      options: { return_url: returnUrl },
    });

    setError(result?.error?.message ?? null);
    setBusy(false);
  }

  return (
    <form onSubmit={pay}>
      <div ref={container} />
      {error && <p>{error}</p>}
      <button type="submit" disabled={!ready || busy}>Pay</button>
    </form>
  );
}
```

:::

The Pay button stays disabled until the form is mounted. If the request for the client secret fails, for example with the `403` that `can()` answers for someone else's order, the form shows a message instead of staying empty.

::: info About the CSRF token
Laravel rejects POST requests from the browser without a CSRF token (protection against forged requests). The Blade example sends it in the `X-CSRF-TOKEN` header; with axios, Laravel's `resources/js/bootstrap.js` adds it for you, and with Inertia v3 so does [`useHttp`](https://inertiajs.com/docs/v3/the-basics/http-requests).
:::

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
use Illuminate\Http\Request;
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

## Further Reading

- [Test Cards](/guide/test-cards) — Card numbers for test mode
