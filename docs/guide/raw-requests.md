---
title: Raw Requests
description: Call a PayRex endpoint the package has no method for yet with Payrex::request(), and turn the response into typed data objects.
---

# Raw Requests

For a PayRex endpoint the package has no method for yet, use `Payrex::request()` instead of your own HTTP client. The examples use `payment_links` as a stand-in for such an endpoint:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$response = Payrex::request('POST', '/payment_links', [ // [!code focus:4]
    'amount' => 10000,
    'description' => 'Order #1234',
]);

$response['url'];                    // any key of the response
$response->has('metadata.order_id'); // whether a nested key exists
$response->get('metadata.order_id'); // its value, or null
$response->toArray();                // the whole response
```

It works like every other method: it uses your secret key, accepts the same [parameter values](/api/#passing-parameters), such as enums and dates, [retries](/guide/configuration#retries) reads if you turned that on, throws the same [exceptions](/guide/error-handling), and works with [`Payrex::fake()`](/guide/testing).

## Converting the Response

`request()` returns a `RawResponse`. Convert it when the response is a resource or a list:

```php
// A resource: PaymentIntent and the like when the package knows the type,
// otherwise a PayrexObject you read with square brackets
$link = Payrex::request('GET', '/payment_links/pl_1')->toObject();
$link['url'];

// A list: a PayrexCollection of such objects
$links = Payrex::request('GET', '/payment_links')->toCollection();
```

For a deleted resource, `toObject()` returns a [`DeletedResource`](/api/deleted-resource). It throws an `InvalidArgumentException` when the response has no `id`. Some PayRex actions answer with an empty body, which gives you an empty `RawResponse`.

## Paths and Query Strings

Pass a path relative to the API base URL (`/payment_links` or `payment_links`). A full URL such as `https://…` is rejected before anything is sent, so your secret key never goes to another host. The path can carry a query string (`/payment_links?limit=5`); parameters you pass for a GET request are added to it.

## Testing

The fake has no default answer for an endpoint it doesn't know, so give it one:

```php
Payrex::fake([
    'payment_links' => [
        'id' => 'pl_1',
        'resource' => 'payment_link',
    ],
]);

Payrex::request('POST', '/payment_links', ['amount' => 10000]);

Payrex::assertSent('POST payment_links', ['amount' => 10000]);
```

When the package adds a method for the endpoint, switch to it.

## Further Reading

- [Response Data](/guide/response-data) — What `toObject()` returns
