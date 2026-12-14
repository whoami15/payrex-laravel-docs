---
title: Testing
description: Test PayRex integrations in Pest and PHPUnit with Payrex::fake(), request assertions, simulated errors, and signed test webhooks.
---

# Testing

Your automated tests shouldn't call the real PayRex: it's slow, needs a network, and creates real test objects. `Payrex::fake()` replaces PayRex with a stand-in that answers every call with sample data and remembers what your code sent, so you can check it.

## Faking PayRex

Call `Payrex::fake()` at the start of a test. Only the request to PayRex is replaced; the rest of the package, including the [Billable Customer](/guide/billable-customer) trait and fluent builders, works as in production. Afterwards, `Payrex::assertSent()` checks that a request was made:

::: code-group

```php [Pest]
use App\Models\Order;
use LegionHQ\LaravelPayrex\Facades\Payrex;

it('starts a checkout for the order', function () {
    Payrex::fake(); // [!code focus]
    $order = Order::factory()->create(['total' => 99900]);

    $this->actingAs($order->user)
        ->post("/orders/{$order->id}/checkout")
        ->assertRedirect();

    Payrex::assertSent('POST checkout_sessions', [ // [!code focus:3]
        'line_items.0.amount' => 99900,
    ]);
});
```

```php [PHPUnit]
namespace Tests\Feature;

use App\Models\Order;
use LegionHQ\LaravelPayrex\Facades\Payrex;
use Tests\TestCase;

final class CheckoutTest extends TestCase
{
    public function test_it_starts_a_checkout_for_the_order(): void
    {
        Payrex::fake(); // [!code focus]
        $order = Order::factory()->create(['total' => 99900]);

        $this->actingAs($order->user)
            ->post("/orders/{$order->id}/checkout")
            ->assertRedirect();

        Payrex::assertSent('POST checkout_sessions', [ // [!code focus:3]
            'line_items.0.amount' => 99900,
        ]);
    }
}
```

:::

The default answers follow the request:

- **What you send comes back.** `create()` and `update()` return your `amount`, `description`, `metadata`, customer ID and other parameters.
- **A new object gets an ID of its own** (`cus_fake_1`, `pi_fake_2`, …), with a client secret and URLs that belong to it, so two objects never collide in a unique column.
- **An ID you ask for is kept.** `retrieve('pi_123')` returns a payment intent with the ID `pi_123` and the client secret `pi_123_secret_xxxxx`.
- **A checkout session** has your line items and a payment intent whose `amount` is their total.
- **A billing statement** starts as a `draft` without line items. It already has a number and a URL, as in PayRex's webhooks, so check `isOpen()` before you send a customer to the URL.
- **An action returns the status it leads to:** `attach()` gives `processing`, `capture()` `succeeded`, `cancel()` `canceled`, `expire()` `expired`, `void()` `void`, and so on.
- **A succeeded payment intent has its payment.** `pi_123` gets the `latestPaymentId` `pay_123`.
- **A list has one item,** and a `delete()` returns the deleted object's ID.

`capture()` without an `amount:` first retrieves the intent to read what it can capture, and the default intent has nothing to capture yet. Give the fake a held one, or `capture()` throws an `InvalidStateException`:

```php
Payrex::fake([
    'GET payment_intents/*' => ['status' => 'awaiting_capture'],
]);

Payrex::paymentIntents()->capture('pi_123')->latestPaymentId; // 'pay_123'
```

::: tip Catch stray requests
Add `Http::preventStrayRequests()` to your test setup. A test that would reach a real API then fails instead.
:::

Mocking the facade doesn't work: `Payrex::shouldReceive()`, `expects()`, `spy()` and `partialMock()` throw a `LogicException` that tells you to use `Payrex::fake()`.

### Overriding Responses

Key an override by path, optionally with the HTTP method in front; `*` is a wildcard, and the first matching key wins. An array changes only the fields you name, at any depth, and keeps the rest of the default answer:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;
use LegionHQ\LaravelPayrex\Testing\PayrexFake;
use LegionHQ\LaravelPayrex\Testing\RecordedRequest;

Payrex::fake([
    // one field of the answer
    'POST payment_intents/*/attach' => ['status' => 'succeeded'],

    // nested fields
    'GET checkout_sessions/*' => [
        'payment_intent' => [
            'status' => 'succeeded',
            'amount_received' => 99900,
        ],
    ],

    // for a list, the items
    'GET customers' => [['name' => 'Ana'], ['name' => 'Ben']],

    // has_more marks a list as having more pages; the rest goes on its item
    'GET checkout_sessions' => ['has_more' => true, 'status' => 'expired'],

    // an exception of the class that matches the status
    'payment_intents/pi_gone' => PayrexFake::error(
        404,
        'resource_not_found',
        'No such payment intent.',
    ),

    // a closure gets the request and returns any of the above,
    // or null for the default answer
    'refunds' => fn (RecordedRequest $request) => [
        'amount' => $request['amount'],
    ],
]);
```

`PayrexFake::error()` takes the status, the error code (a string or an `ErrorCode` case), the message and optionally the parameter. Any other `Throwable` is thrown as is. A closure that returns anything else, such as a string, makes the fake throw a `LogicException`.

For a list, each item you give is merged over a sample object and gets an ID if you leave it out. `has_more` says whether another page follows, so `paginate()` shows a next page.

To answer the same request differently each time, such as an intent you poll until it settles, give `PayrexFake::sequence()` the responses in order. Each one is what an override can be: an array, an exception, or `null` for the default answer:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;
use LegionHQ\LaravelPayrex\Testing\PayrexFake;

Payrex::fake([
    'GET payment_intents/*' => PayrexFake::sequence( // [!code focus:4]
        ['status' => 'processing'],
        ['status' => 'succeeded'],
    ),
]);
```

A request after the last response throws an `OutOfBoundsException`, so a test notices a call it didn't expect.

An endpoint the fake has no default for, such as one you call with [`Payrex::request()`](/guide/raw-requests), needs an override; otherwise the fake throws a `LogicException` naming the endpoint.

The fake refuses what the real client refuses, so a test can't pass on a call that would fail in production: an empty ID, an HTTP method other than GET, POST, PUT or DELETE, and a full URL instead of a path all throw an `InvalidArgumentException`.

### Assertions

Name the request the way you key an override, with the parameters it must have been sent with:

```php
use LegionHQ\LaravelPayrex\Enums\RefundReason;
use LegionHQ\LaravelPayrex\Facades\Payrex;

Payrex::assertSent('POST refunds', [
    'amount' => 5000,
    'reason' => RefundReason::Others,
    'metadata.order_id' => '1042',
]);

Payrex::assertSentTimes('POST refunds', 1, ['amount' => 5000]);
Payrex::assertNotSent('DELETE customers/*');
Payrex::assertSentCount(1); // requests in total
```

`Payrex::assertNothingSent()` checks that your code made no request at all.

- Parameters you don't list are ignored. A dot path (`metadata.order_id`, `line_items.0.amount`) checks one nested value; an array value has to match whole.
- Values are compared as the text PayRex receives, so `'1042'` matches an order ID your code sent as the integer `1042`, `true` matches `'true'`, an enum case matches its value and a date its Unix timestamp. `1` and `true` stay different, because PayRex receives `1` and `true`. `null` means the parameter wasn't sent.
- When an assertion fails, the message lists every request that was sent, with its parameters.

If your app uses [several PayRex accounts](/guide/configuration#several-payrex-accounts), `assertSentWithSecretKey()` checks which key a request was sent with:

```php
Payrex::assertSentWithSecretKey(
    $tenant->payrex_secret_key,
    'POST payment_intents',
    ['amount' => 10000],
);
```

To check that a request was sent with these parameters and no others, use `assertSentExactly()`. List every parameter, including the `currency` the package fills in:

```php
Payrex::assertSentExactly('POST refunds', [
    'payment_id' => 'pay_xxxxx',
    'amount' => 5000,
    'reason' => RefundReason::Others,
    'currency' => 'PHP',
]);
```

Keys are parameter names, not dot paths. Named keys can come in any order; list items can't. An empty array checks that a request was sent with no parameters: `Payrex::assertSentExactly('POST payment_intents/*/cancel', [])`.

For anything else, pass a closure that gets a `RecordedRequest`:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;
use LegionHQ\LaravelPayrex\Testing\RecordedRequest;

Payrex::assertSent(fn (RecordedRequest $request) => $request
    ->is('POST', 'payment_intents')
    && $request['amount'] >= 2000);
```

A `RecordedRequest` has `method`, `path` (no leading slash) and `params`, and array access reads the params. `secretKey()` returns the key given to `withSecretKey()`, or `null` for the default key in `.env`. `is($method, $pattern)` ignores the method's case and supports `*` in the path. `hasParams([...])` matches parameters the way `assertSent()` does, and `hasExactParams([...])` the way `assertSentExactly()` does. Parameters are recorded as sent: enums as their values, dates as Unix timestamps. A closure sees them with their PHP types, so compare `$request['amount']` with `5000`, not `'5000'`.

To inspect requests in order, use the fake that `Payrex::fake()` returns:

```php
$fake = Payrex::fake();

// ... run your code ...

[$create, $attach] = $fake->recorded();

expect($create['amount'])->toBe(15000)
    ->and($attach->is('POST', 'payment_intents/*/attach'))
    ->toBeTrue();
```

Pass a closure to `recorded()` to keep only the requests it accepts: `$fake->recorded(fn (RecordedRequest $request) => $request->is('POST', 'refunds'))`.

### Simulating Errors

::: code-group

```php [Pest]
use LegionHQ\LaravelPayrex\Facades\Payrex;
use LegionHQ\LaravelPayrex\Testing\PayrexFake;

it('shows PayRex validation errors on the form', function () {
    Payrex::fake([
        'POST payment_intents' => PayrexFake::error(
            400,
            'parameter_below_minimum',
            'Provide a value greater than or equal 2000.',
            'amount',
        ),
    ]);

    $this->post('/pay', ['amount' => 5])
        ->assertSessionHasErrors('amount');
});
```

```php [PHPUnit]
use LegionHQ\LaravelPayrex\Facades\Payrex;
use LegionHQ\LaravelPayrex\Testing\PayrexFake;

public function test_it_shows_payrex_validation_errors_on_the_form(): void
{
    Payrex::fake([
        'POST payment_intents' => PayrexFake::error(
            400,
            'parameter_below_minimum',
            'Provide a value greater than or equal 2000.',
            'amount',
        ),
    ]);

    $this->post('/pay', ['amount' => 5])
        ->assertSessionHasErrors('amount');
}
```

:::

Any other exception is thrown as it is, so a connection failure tests the branch that tells the customer PayRex can't be reached:

```php
use LegionHQ\LaravelPayrex\Exceptions\ApiConnectionException;
use LegionHQ\LaravelPayrex\Facades\Payrex;

it('tells the customer when PayRex is unreachable', function () {
    Payrex::fake([
        'POST checkout_sessions' => new ApiConnectionException('Timeout'),
    ]);

    $this->post('/checkout')
        ->assertRedirect()
        ->assertSessionHas('error');
});
```

## Testing Webhook Listeners

### Posting a Signed Webhook

Add the `InteractsWithPayrex` trait to your base test case:

```php
// tests/TestCase.php
namespace Tests;

use Illuminate\Foundation\Testing\TestCase as BaseTestCase;
use LegionHQ\LaravelPayrex\Testing\InteractsWithPayrex;

abstract class TestCase extends BaseTestCase
{
    use InteractsWithPayrex;
}
```

`postPayrexWebhook()` sends a signed webhook to your app's webhook route. The signature check, the guard against repeated deliveries and your listeners all run. You don't need a webhook secret in `.env.testing`: without one, the trait adds the route and signs with a secret of its own.

::: code-group

```php [Pest]
use App\Models\Order;
use LegionHQ\LaravelPayrex\Enums\WebhookEventType;

it('marks the order paid', function () {
    $order = Order::factory()->create([
        'status' => 'pending',
        'total' => 99900,
    ]);

    $this->postPayrexWebhook( // [!code focus:7]
        WebhookEventType::PaymentIntentSucceeded,
        [
            'amount_received' => 99900,
            'metadata' => ['order_id' => $order->id],
        ],
    )->assertOk();

    expect($order->fresh()->status)->toBe('paid');
});
```

```php [PHPUnit]
namespace Tests\Feature;

use App\Models\Order;
use LegionHQ\LaravelPayrex\Enums\WebhookEventType;
use Tests\TestCase;

final class WebhookTest extends TestCase
{
    public function test_it_marks_the_order_paid(): void
    {
        $order = Order::factory()->create([
            'status' => 'pending',
            'total' => 99900,
        ]);

        $this->postPayrexWebhook( // [!code focus:7]
            WebhookEventType::PaymentIntentSucceeded,
            [
                'amount_received' => 99900,
                'metadata' => ['order_id' => $order->id],
            ],
        )->assertOk();

        $this->assertSame('paid', $order->fresh()->status);
    }
}
```

:::

The array is merged over the event's resource. IDs are consistent within one payload (`pi_test_…`), and the status matches the event (`succeeded` for `payment_intent.succeeded`, `void` for `billing_statement.voided`). A `payment_intent.succeeded` event has its payment, so `$event->data()->latestPaymentId` is set as in a real webhook.

- `secret:` signs with another secret, such as a tenant's when you use [`resolveSecretUsing()`](/guide/webhooks#secret-per-tenant). `uri:` posts to a route of your own.
- Post the same payload twice to check that a repeated delivery doesn't run your listener again: build it once with `WebhookPayload::make()` and pass the whole array.
- After each test, the trait resets what you set with `resolveSecretUsing()` and `PayrexClient::macro()`.

### Building Payloads

`WebhookPayload::make()` builds the payload on its own, and `signature()` signs it the way PayRex does, for a webhook route or controller you test some other way:

```php
use LegionHQ\LaravelPayrex\Testing\WebhookPayload;

$payload = WebhookPayload::make('payment_intent.succeeded', [
    'amount_received' => 99900,
]);
$json = json_encode($payload);

WebhookPayload::signature($json, 'whsk_test');
WebhookPayload::signature(
    $json,
    'whsk_test',
    timestamp: now()->subHour()->timestamp,
);
WebhookPayload::signature($json, 'whsk_test', live: true);
```

`signature()` signs with the current time and as a test-mode webhook. Pass `timestamp:` to test an old signature, and `live: true` to sign it as a live-mode one.

### Firing Events Directly

To test a listener without the route, build its event with `WebhookPayload::event()`. It takes the event class and the same array `make()` takes, and returns the event typed, so `$event->data()` is a `PaymentIntent` here:

```php
use App\Listeners\MarkOrderPaid;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;
use LegionHQ\LaravelPayrex\Testing\WebhookPayload;

$event = WebhookPayload::event(PaymentIntentSucceeded::class, [ // [!code focus:4]
    'amount_received' => 99900,
    'metadata' => ['order_id' => $order->id],
]);

app(MarkOrderPaid::class)->handle($event);
```

To run every listener of the event instead, dispatch it: `event($event)`. `WebhookReceived` has no webhook type of its own, so build it from a payload: `new WebhookReceived(WebhookPayload::make('payment_intent.succeeded'))`.

To try listeners by hand, [`php artisan payrex:webhook-test`](/guide/artisan-commands#test-webhook-events) sends the same fake webhooks.

## Using `Http::fake()`

`Http::fake()` works too, for tests about the exact HTTP request. The package sends form data, so every value is text there:

```php
use Illuminate\Support\Facades\Http;
use LegionHQ\LaravelPayrex\Facades\Payrex;

Http::fake([
    'api.payrexhq.com/payment_intents' => Http::response([
        'id' => 'pi_123',
        'resource' => 'payment_intent',
        'amount' => 10000,
    ]),
]);

Payrex::paymentIntents()->create(amount: 10000);

Http::assertSent(fn ($request) => $request['amount'] === '10000');
```

`Http::fake()` is also how you test code that uses a client from [`PayrexClient::make()`](/guide/configuration#a-client-outside-the-container), which `Payrex::fake()` doesn't replace.

## Testing Against PayRex

For a few end-to-end tests against PayRex's test mode, give the test run a test key from outside the repository, such as a `.env.testing` file that git ignores or a secret in your CI. These tests create real test resources but move no money, and they're slower, so keep them for critical flows:

```ini
# .env.testing
PAYREX_SECRET_KEY=sk_test_...
```

## Further Reading

- [Test Cards](/guide/test-cards) — Card numbers for test mode
- [Error Handling](/guide/error-handling) — The exceptions to test for
- [Webhook Payloads](/guide/webhook-payloads) — What real payloads look like
