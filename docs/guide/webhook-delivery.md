---
title: Queues and Retries
description: Run slow PayRex webhook listeners on a queue, handle webhooks that arrive more than once, choose the cache store that remembers them, and know when PayRex tries again.
---

# Queues and Retries

PayRex sends a webhook again when your app doesn't answer in time or answers with an error. This page is about that: how to answer quickly with a queue, and what the package does when the same event arrives twice. [Webhook Handling](/guide/webhooks) covers the setup and your first listener.

## Queued Listeners {#queued-listeners}

PayRex waits for an answer while your listeners run. A slow one, such as a listener that calls another API, can make PayRex give up and send the webhook again. Let it implement Laravel's `ShouldQueue`: PayRex gets its answer right away, and a queue worker runs the listener.

```php
use Illuminate\Contracts\Queue\ShouldQueue;

final class ReconcilePayout implements ShouldQueue // [!code focus:5]
{
    public int $tries = 3; // attempts in total

    public int $backoff = 60; // seconds between them

    // ...
}
```

```bash
php artisan queue:work
```

The two kinds of listeners fail differently:

| | Listener | Listener with `ShouldQueue` |
|---|---|---|
| When it throws | PayRex gets an error and [sends the webhook again](#retries-from-payrex), for up to 3 days | Laravel runs it again, up to its `$tries` |
| What runs again | Every listener of the event, also the queued ones | This listener only |
| When it keeps failing | PayRex stops after 3 days | It is in `failed_jobs` until you run `php artisan queue:retry` |
| Where you see the exception | In your log, and in [`WebhookFailed`](/guide/webhooks#lifecycle-events) | In your log, and in the listener's own `failed()` method |

Either way, a listener can run more than once, so make it [safe to run twice](/guide/webhooks#listener-classes).

::: warning Resending the webhook doesn't run a failed queued listener again
The package counts a webhook as handled once its listeners returned, and a queued listener returns as soon as it is on the queue. If you resend the webhook from the PayRex dashboard in the next 4 days, PayRex gets `200 OK` and no listener runs. Use `php artisan queue:retry` instead.
:::

## Repeated Deliveries {#duplicate-deliveries}

When PayRex doesn't get a `2xx` answer in time, it sends the same event again later, so one event can arrive more than once. The package remembers the ID of each event it has handled for **4 days**, answers a repeat with `200 OK`, and doesn't run your listeners again.

An event counts as handled only once your listeners have finished:

| When a repeat arrives | What happens |
|---|---|
| Your listeners finished, or are on the queue | `200 OK`; they don't run again |
| Your listeners are still running | `409`, so PayRex tries again later |
| A listener threw an exception | Your listeners run again |
| The process stopped halfway, for example in a deploy | `409` for up to 5 minutes after the first delivery, then your listeners run again |

This doesn't replace the [checks in your listener](/guide/webhooks#listener-classes). A listener can run twice when the process stopped halfway, or when the cache store failed after your listeners finished. If the cache store is down when a webhook arrives, no listener runs and PayRex gets an error, so it sends the webhook again later.

### Cache Store for Handled Events {#cache-store}

The IDs of handled events are in your default cache store, unless you name another one. Give them their own store in production, because `php artisan cache:clear` and `php artisan optimize:clear` empty the default store, and a repeat then runs your listeners again:

::: code-group

```php [Redis]
// config/database.php
'redis' => [
    // ...
    'payrex_webhooks' => [
        'url' => env('REDIS_URL'),
        'host' => env('REDIS_HOST', '127.0.0.1'),
        'username' => env('REDIS_USERNAME'),
        'password' => env('REDIS_PASSWORD'),
        'port' => env('REDIS_PORT', '6379'),
        'database' => '2', // a number no other connection uses
    ],
],

// config/cache.php
'stores' => [
    // ...
    'payrex_webhooks' => [
        'driver' => 'redis',
        'connection' => 'payrex_webhooks',
    ],
],
```

```php [Database]
// A migration
Schema::create('payrex_webhook_cache', function (Blueprint $table) {
    $table->string('key')->primary();
    $table->mediumText('value');
    $table->bigInteger('expiration')->index();
});

// config/cache.php
'stores' => [
    // ...
    'payrex_webhooks' => [
        'driver' => 'database',
        'table' => 'payrex_webhook_cache',
    ],
],
```

:::

```ini
PAYREX_WEBHOOK_CACHE_STORE=payrex_webhooks
```

All your servers have to share the store, so don't use `file` on more than one server, or `array` at all.

::: warning Redis can delete keys on its own
A Redis server with `maxmemory-policy` set to `allkeys-lru` removes keys when its memory is full, including these. The policy applies to the whole server, so another database number doesn't help. Use a server with `noeviction`, or the database store.
:::

If you keep track of handled events yourself, turn all of this off:

```ini
PAYREX_WEBHOOK_DEDUPLICATE=false
```

## Retries from PayRex

If your app doesn't answer with a `2xx` status, because it's down or a listener threw an exception, PayRex tries again for up to **3 days**, waiting longer between attempts. Disabling or deleting the webhook endpoint in PayRex stops those retries, unless you re-enable it before the next attempt.

## Further Reading

- [Production & Scaling](/guide/production-and-scaling) — Octane, payout reconciliation and stuck orders
- [Webhook Handling](/guide/webhooks#listener-classes) — A listener that is safe to run twice
- [Troubleshooting](/guide/webhooks#troubleshooting) — What PayRex's status codes for a webhook mean
