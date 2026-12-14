---
title: Testing
description: Test PayRex integrations with Payrex::fake(), request assertions, simulated errors, signed webhook deliveries with postPayrexWebhook(), and the webhook test command.
---

# Testing

Your automated tests shouldn't call the real PayRex: it's slow, needs a network, and creates real test objects. `Payrex::fake()` replaces PayRex with a stand-in that answers every call with realistic data and remembers what your code sent, so you can check it.

## Faking PayRex

Call `Payrex::fake()` at the start of a test. Only the request to PayRex is replaced; the rest of the package, including the [Billable Customer](/guide/billable-customer) trait, works as in production. Afterwards, `Payrex::assertSent()` checks that a request was made:

```php
use App\Models\User;
use LegionHQ\LaravelPayrex\Facades\Payrex;

it('starts a checkout for the cart', function () {
    Payrex::fake(); // [!code focus]

    $this->actingAs(User::factory()->create())
        ->post('/checkout')
        ->assertRedirect();

    Payrex::assertSent('POST checkout_sessions', [ // [!code focus:3]
        'line_items.0.amount' => 99900,
    ]);
});
```

The default answers follow the request:

- `GET`, `PUT` or an action on `payment_intents/pi_123` returns a payment intent with the ID `pi_123` and the client secret `pi_123_secret_xxxxx`, so [`retrieveByClientSecret('pi_123_secret_xxxxx')`](/api/payment-intents#retrieve-by-client-secret) finds it.
- `POST` and `PUT` copy the parameters you sent (`amount`, `description`, `metadata`, …) into the response. An ID you send for a related resource comes back on it: `customerId: 'cus_123'` gives a response whose `customerId` (and `customer->id`, where the response has the customer) is `cus_123`.
- An action returns the status PayRex gives after it: `cancel()` a `canceled` payment or setup intent, `capture()` a `succeeded` payment intent with the captured `amount_received`, `expire()` an `expired` checkout session, `void()` and `markUncollectible()` a `void` or `uncollectible` billing statement, `disable()` a `disabled` webhook endpoint. A new billing statement is a `draft`. `attach()` keeps `awaiting_payment_method`, because its outcome depends on the payment method: override it to test the outcome you need.
- A list returns one item; a `DELETE` returns a deleted resource with the ID from the path.

::: tip Catch stray requests
Add `Http::preventStrayRequests()` to your test setup. A test that would reach a real API then fails instead.
:::

`Payrex::shouldReceive()`, `spy()` and `partialMock()` throw an exception that points here: the client class is `final`, so Mockery can't mock it, and the fake gives you realistic answers and assertions instead.

### Overriding Responses

Key overrides by path, optionally with the HTTP method in front; `*` is a wildcard. The first matching key wins:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;
use LegionHQ\LaravelPayrex\Testing\PayrexFake;
use LegionHQ\LaravelPayrex\Testing\RecordedRequest;

Payrex::fake([
    // an array is merged over the default response
    'POST payment_intents/*/attach' => ['status' => 'succeeded'],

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

`PayrexFake::error()` takes the status, the error code (a string or an `ErrorCode` case), the message and optionally the parameter. Any other `Throwable` is thrown as is. A closure that returns anything else, such as a string, makes the fake throw a `LogicException`, so a typo can't pass as a default answer. A list override with a `data` key replaces the whole list instead of its items. In any other array override for a list, `has_more` sets whether more pages follow, so `paginate()` shows a next page; the other keys go on the one default item.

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

Payrex::assertNotSent('DELETE customers/*');
Payrex::assertSentCount(2);
Payrex::assertNothingSent();
```

- Parameters you don't list are ignored. A dot path (`metadata.order_id`, `line_items.0.amount`) checks one nested value; an array value has to match whole.
- Values are compared as the text PayRex receives, so `'1042'` matches an order ID your code sent as the integer `1042`, `true` matches `'true'`, an enum case matches its value and a date its Unix timestamp. `1` and `true` stay different, because PayRex receives `1` and `true`. `null` means the parameter wasn't sent.
- When an assertion fails, the message lists every request that was sent, with its parameters.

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

A `RecordedRequest` has `method`, `path` (no leading slash) and `params`, and array access reads the params. `is($method, $pattern)` ignores the method's case and supports `*` in the path. `hasParams([...])` matches parameters the way `assertSent()` does, and `hasExactParams([...])` the way `assertSentExactly()` does. Parameters are recorded as sent: enums as their values, dates as Unix timestamps. A closure sees them with their PHP types, so compare `$request['amount']` with `5000`, not `'5000'`.

A request sent through [`Payrex::withSecretKey()`](/guide/configuration#several-payrex-accounts) is faked and recorded with the others; its `secretKey` property holds the key it was sent with (`null` for the key in `.env`).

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

```php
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

Any other exception is thrown as it is, so a connection failure tests the branch that tells the customer PayRex can't be reached:

```php
use LegionHQ\LaravelPayrex\Exceptions\ApiConnectionException;
use LegionHQ\LaravelPayrex\Facades\Payrex;

it('tells the customer when PayRex is unreachable', function () {
    Payrex::fake([
        'POST checkout_sessions' => new ApiConnectionException('Could not reach PayRex.'),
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
use LegionHQ\LaravelPayrex\Testing\InteractsWithPayrex;

abstract class TestCase extends BaseTestCase
{
    use InteractsWithPayrex;
}
```

`postPayrexWebhook()` then delivers an event to the package's webhook route the way PayRex does: a realistic payload, signed with your webhook secret. Your listeners, the signature check and the duplicate guard all run:

```php
use App\Models\Order;
use LegionHQ\LaravelPayrex\Enums\WebhookEventType;

it('marks the order paid', function () {
    $order = Order::factory()->create([
        'status' => 'pending',
        'total' => 99900,
    ]);

    $this->postPayrexWebhook( // [!code focus:5]
        WebhookEventType::PaymentIntentSucceeded,
        ['amount_received' => 99900, 'metadata' => ['order_id' => $order->id]],
    )->assertOk();

    expect($order->fresh()->status)->toBe('paid');
});
```

The array is merged over the event's resource. IDs are consistent within one payload (`pi_test_…`), and the status matches the event (`succeeded` for `payment_intent.succeeded`, `void` for `billing_statement.voided`).

- The webhook route is registered when the app boots, and only when `PAYREX_WEBHOOK_SECRET` is set or `PAYREX_WEBHOOK_ENABLED=true`. If your test environment has neither, add `<env name="PAYREX_WEBHOOK_ENABLED" value="true"/>` to `phpunit.xml`; `postPayrexWebhook()` then signs with a test secret of its own.
- `secret:` signs with another secret, such as a tenant's when you use [`resolveSecretUsing()`](/guide/webhooks#secret-per-tenant). `uri:` posts to a route of your own instead.
- Post the same payload twice to check that a repeated delivery doesn't run your listener again: build it once with `WebhookPayload::make()` and pass the whole array.
- A secret resolver a test sets with `VerifyWebhookSignature::resolveSecretUsing()` is forgotten after the test, so the next test starts with the configured secret.

### Building Payloads

`WebhookPayload::make()` builds the payload on its own, and `signature()` signs it the way PayRex does, for a webhook route or controller you test some other way:

```php
use LegionHQ\LaravelPayrex\Testing\WebhookPayload;

$payload = WebhookPayload::make('payment_intent.succeeded', ['amount_received' => 99900]);
$json = json_encode($payload);

WebhookPayload::signature($json, 'whsk_test');
WebhookPayload::signature($json, 'whsk_test', timestamp: now()->subHour()->timestamp);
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

`Http::fake()` works too, for tests about the exact HTTP request. `Http::assertSent()` sees the form parameters with their PHP types:

```php
Http::fake([
    'api.payrexhq.com/payment_intents' => Http::response([
        'id' => 'pi_123',
        'resource' => 'payment_intent',
        'amount' => 10000,
    ]),
]);

Payrex::paymentIntents()->create(amount: 10000);

Http::assertSent(fn ($request) => $request['amount'] === 10000);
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
