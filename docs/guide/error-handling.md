---
title: Error Handling
description: Handle PayRex API errors with typed exception classes, error codes, request IDs, and connection failures in Laravel.
---

# Error Handling

When a request fails, for example because a parameter is missing or your API key is wrong, the package throws an exception. Catch it to show the customer a helpful message.

## Exceptions

Every exception for a failed request or webhook extends `PayrexException`, so one `catch` covers them all:

```
PayrexException
├── PayrexApiException            # PayRex answered with an error
│   ├── InvalidRequestException   # 400, 422: PayRex refused the request
│   ├── AuthenticationException   # 401: wrong API key
│   ├── ResourceNotFoundException # 404: unknown ID or route
│   └── RateLimitException        # 429: too many requests
├── ApiConnectionException        # PayRex can't be reached
├── ChargeUnconfirmedException    # chargeWithPayrex(): result unknown
├── InvalidStateException         # nothing left to capture or refund
├── UnexpectedResponseException   # a success without the expected object
├── InvalidClientSecretException  # malformed or mismatched client secret
└── WebhookVerificationException  # wrong webhook signature
```

All are in `LegionHQ\LaravelPayrex\Exceptions`. PayRex doesn't document rate limits; `RateLimitException` is there in case it starts returning `429`.

Mistakes in your own code or setup throw other exceptions, before any request is sent. Don't catch these; fix the cause:

| Exception | Cause |
|---|---|
| `MissingSecretKeyException` | `PAYREX_SECRET_KEY` is empty |
| `MissingWebhookSecretException` | A webhook arrived, but `PAYREX_WEBHOOK_SECRET` is empty |
| `CustomerAlreadyCreatedException`, `CustomerNotCreatedException` | A [Billable Customer](/guide/billable-customer#unsaved-model-and-state-guards) method was called on a model in the wrong state |
| `InvalidArgumentException` | An argument can't be right, such as an empty ID in `Payrex::customers()->retrieve('')`, or an amount with a decimal point |

## Catching Exceptions

```php
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;
use LegionHQ\LaravelPayrex\Exceptions\ApiConnectionException;
use LegionHQ\LaravelPayrex\Exceptions\InvalidRequestException;
use LegionHQ\LaravelPayrex\Exceptions\PayrexApiException;
use LegionHQ\LaravelPayrex\Facades\Payrex;

try {
    Payrex::paymentIntents()->create(amount: $amount);
} catch (InvalidRequestException $exception) { // [!code focus:6]
    // Show PayRex's messages on your form fields
    throw ValidationException::withMessages(
        $exception->errorsByParameter()
            ?: ['payment' => $exception->getMessage()],
    );
} catch (ApiConnectionException) { // [!code focus:2]
    return back()->with('error', 'Payments are down, try again.');
} catch (PayrexApiException $exception) { // [!code focus:7]
    Log::error('PayRex error', [
        'status' => $exception->statusCode,
        'code' => $exception->firstError()?->rawCode(),
        'retryable' => $exception->isRetryable(),
        'request_id' => $exception->requestId,
    ]);

    throw $exception;
}
```

`errorsByParameter()` is empty when no error names a parameter, as when PayRex refuses the request with `action_not_allowed`, so the example falls back to the message. A `ValidationException` without messages would show nothing on the form.

`PayrexApiException` covers only the answers PayRex gave. A [connection failure](#connection-failures) and an [unexpected response](#unexpected-responses) are not API exceptions, so a `catch (PayrexApiException)` on its own lets them through. Where one `catch` should handle every failure of a call, catch `PayrexException`:

```php
use LegionHQ\LaravelPayrex\Exceptions\PayrexException;
use LegionHQ\LaravelPayrex\Facades\Payrex;

try {
    $customer = Payrex::customers()->retrieve($id);
} catch (PayrexException $exception) { // [!code focus:3]
    return back()->with('error', $exception->getMessage());
}
```

## Handling Errors in One Place

Rather than repeating a `catch` in every controller, tell Laravel once how to answer when PayRex can't be reached. In `bootstrap/app.php`:

```php
// bootstrap/app.php
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Http\Request;
use LegionHQ\LaravelPayrex\Exceptions\ApiConnectionException;

->withExceptions(function (Exceptions $exceptions): void {
    // Every call site gets the same answer when PayRex can't be reached
    $exceptions->render(function (
        ApiConnectionException $exception,
        Request $request,
    ) {
        $message = 'Payments are down. Try again in a few minutes.';

        return $request->expectsJson()
            ? response()->json(['message' => $message], 503)
            : back()->with('error', $message);
    });

    // During an outage, report at most 10 a minute
    $exceptions->throttle(
        fn (ApiConnectionException $exception) => Limit::perMinute(10),
    );
})
```

Your controllers then catch only what they handle differently, such as `InvalidRequestException` for form errors. The exception is still reported, but `throttle()` keeps an outage from filling your error tracker. Both methods work with any exception [listed above](#exceptions).

## Exception Details

`PayrexApiException` and its subclasses have:

| Property / method | Type | Description |
|---|---|---|
| `errors` | `list<ApiError>` | The errors PayRex returned |
| `statusCode` | `int` | The HTTP status |
| `requestId` | `?string` | PayRex's `X-Request-Id`, which PayRex support asks for |
| `body` | `array` | The decoded response |
| `getMessage()` | `string` | The first error's text |
| `firstError()` | `?ApiError` | The first error |
| `hasErrorCode(ErrorCode\|string $code)` | `bool` | Whether PayRex returned this error code |
| `isClientError()` | `bool` | `true` for a `4xx` status: PayRex refused the request |
| `isServerError()` | `bool` | `true` for a `5xx` status: a problem at PayRex |
| `isRetryable()` | `bool` | `true` for `408`, `429` and `5xx`. Before you repeat a request that creates something, read [Connection Failures](#connection-failures) |
| `errorsByParameter()` | `array<string, list<string>>` | Error texts by parameter, for `ValidationException::withMessages()` |

Each `ApiError` has a `code`, a `detail` and, when PayRex names one, a `parameter`. `code` is `null` for a code the package doesn't know; `rawCode()` always returns PayRex's text:

```php
use LegionHQ\LaravelPayrex\Enums\ErrorCode;
use LegionHQ\LaravelPayrex\Exceptions\InvalidRequestException;
use LegionHQ\LaravelPayrex\Facades\Payrex;

try {
    Payrex::paymentIntents()->create(amount: 500);
} catch (InvalidRequestException $exception) {
    $error = $exception->firstError();

    $error?->code;      // ErrorCode::ParameterBelowMinimum
    $error?->rawCode(); // 'parameter_below_minimum'
    $error?->detail;    // 'Provide a value greater than…'
    $error?->parameter; // 'amount'

    $exception->hasErrorCode(ErrorCode::ParameterBelowMinimum); // true
    $exception->isRetryable();                                  // false
}
```

## Error Codes

| `ErrorCode` | Value | Meaning |
|---|---|---|
| `AccountActivationRequired` | `account_activation_required` | Your account must be activated before live transactions |
| `ActionNotAllowed` | `action_not_allowed` | PayRex refused the request whatever its key or parameters, such as when your PayRex account is disabled; contact their support (returned by PayRex, missing from its docs) |
| `AuthInvalid` | `auth_invalid` | The API key is invalid, missing or the wrong kind |
| `ModeMismatched` | `mode_mismatched` | The resource and the key are in different modes, such as a live resource with a test key |
| `InternalSystemError` | `internal_system_error` | A problem at PayRex; contact their support |
| `ResourceNotFound` | `resource_not_found` | No resource with that ID |
| `ResourceInvalidState` | `resource_invalid_state` | The resource's status doesn't allow the action, such as voiding a draft billing statement (returned by PayRex, missing from its docs) |
| `RouteNotFound` | `route_not_found` | No such endpoint |
| `ParameterInvalid` | `parameter_invalid` | A parameter has an invalid value |
| `ParameterTypeInvalid` | `parameter_type_invalid` | A parameter has the wrong type |
| `ParameterRequired` | `parameter_required` | A required parameter is missing |
| `ParameterAboveMaximum` | `parameter_above_maximum` | A number is above the maximum |
| `ParameterBelowMinimum` | `parameter_below_minimum` | A number is below the minimum |

See also PayRex's [error codes](https://docs.payrex.com/docs/guide/developer_handbook/error_codes).

## Request IDs

API exceptions keep PayRex's `X-Request-Id` in `$exception->requestId`; include it when you contact PayRex. When Laravel reports one, such as an exception you don't catch, the log entry already has it, with the status and PayRex's errors:

```json
{
    "payrex_status": 400,
    "payrex_request_id": "req_xxxxx",
    "payrex_errors": [
        {"code": "parameter_below_minimum", "parameter": "amount", "detail": "Provide a value greater than or equal 2000 for amount."}
    ]
}
```

Every request goes through Laravel's HTTP client, so Telescope's HTTP Client tab and Pulse's Slow Outgoing Requests card show PayRex calls without extra setup. Telescope hides the `Authorization` header, which carries your secret key, unless you change its hidden headers. The package also keeps your API key and webhook secrets out of stack traces and `dd()` output.

To log the request ID of successful calls too, listen for Laravel's HTTP client event:

```php
use Illuminate\Http\Client\Events\ResponseReceived;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Log;

Event::listen(function (ResponseReceived $event) {
    $url = $event->request->url();

    if (! str_starts_with($url, config('payrex.api_base_url'))) {
        return;
    }

    Log::info('PayRex response', [
        'url' => $url,
        'status' => $event->response->status(),
        'request_id' => $event->response->header('X-Request-Id'),
    ]);
});
```

## Connection Failures

When your app can't reach PayRex at all (no internet, a DNS problem, or no answer before the [timeout](/guide/configuration#timeouts)), the package throws an `ApiConnectionException`.

Requests that create or change something, such as a payment or a refund, are never repeated automatically: PayRex may have received the request before the connection dropped, and repeating it could charge twice. PayRex can't list payment intents or refunds, and a request that timed out returned no ID, so you can't always look the result up. Plan for it instead:

- **Payment intents:** retrying creates a second intent. That's harmless as long as only one is ever paid, so keep the latest ID on your order (see [Elements](/guide/elements#step-1-create-a-payment-intent)) and the webhook tells you which one succeeded.
- **Charges of a saved payment method:** `chargeWithPayrex()` throws a `ChargeUnconfirmedException` with the `paymentIntent` it created. Retrieve that payment intent to see whether the customer was charged, as in [Charging on a Schedule](/guide/saved-payment-methods#charging-on-a-schedule).
- **Refunds:** retrieve the payment and check its `amountRefunded` before you send the refund again.
- **Checkout sessions and billing statements:** `list()` them to find one created just before the error.

Requests that only read data can be [retried automatically](/guide/configuration#retries).

## Invalid State {#invalid-state}

Two methods look at the resource before they send their request, and throw an `InvalidStateException` when there is nothing to do:

- `Payrex::paymentIntents()->capture($id)` without an `amount:`, when the payment intent has no amount to capture.
- `Payrex::refunds()->full()`, when the payment has nothing left to refund.

`$exception->body` holds the payment intent or payment they retrieved.

## Unexpected Responses {#unexpected-responses}

Sometimes PayRex, or a proxy in front of it, answers with a success status but without the object you asked for: an empty body, or the HTML of a maintenance page. Methods then throw an `UnexpectedResponseException`. The message names the request, and `$exception->body` holds what was decoded.

If the request created or changed something, treat this like a connection failure: PayRex may have acted, so check before you send it again.

Two special cases:

- `Payrex::billingStatements()->send()` throws it when PayRex sent the email but the statement could not be retrieved afterwards. Don't send that statement again.
- A webhook event's `data()` throws it when the payload has no object with an `id`.

## Webhook Verification

The package's webhook route answers a wrong or missing signature with a `403` for you. You catch `WebhookVerificationException` yourself only around [`constructEvent()`](/guide/webhooks#construct-event).

## Debugging Failed Payments

A failed payment attempt throws nothing: the payment intent returns to `awaiting_payment_method` and `lastPaymentError` holds the reason:

```php
$paymentIntent = Payrex::paymentIntents()->retrieve('pi_xxxxx');

$paymentIntent->lastPaymentError?->code;   // 'generic_decline' // [!code focus:2]
$paymentIntent->lastPaymentError?->detail; // PayRex's explanation
```

The [test cards](/guide/test-cards#failure-scenarios) trigger each code.

## Further Reading

- [Testing](/guide/testing#simulating-errors) — Simulate errors with `PayrexFake::error()`
- [Enums](/guide/enums) — Every status, type and error code
