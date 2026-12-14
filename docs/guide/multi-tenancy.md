---
title: Multi-Tenancy
description: Use one PayRex account per tenant in a Laravel app - secret keys with withSecretKey(), billable models, public keys for PayRex.js, webhook secrets, and the tenant of a webhook.
---

# Multi-Tenancy

When each tenant of your app connects its own PayRex account, four things need that tenant's keys: the requests you send, your billable models, the payment form in the browser, and the webhooks you receive. This page goes through them in that order.

## Storing Tenant Credentials

Store the keys with Laravel's `encrypted` cast, and keep the secret ones out of JSON with `$hidden`. Encrypted values are longer than the keys, so use `text` columns:

```php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;

final class Tenant extends Model
{
    protected $hidden = [
        'payrex_secret_key',
        'payrex_webhook_secret',
    ];

    protected function casts(): array
    {
        return [
            'payrex_secret_key' => 'encrypted',
            'payrex_webhook_secret' => 'encrypted',
        ];
    }
}
```

## Outbound Requests with `withSecretKey()`

`Payrex::withSecretKey()` returns a copy of the client that uses the tenant's secret key:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$payrex = Payrex::withSecretKey($tenant->payrex_secret_key);

$session = $payrex->checkout()
    ->item('Consulting Session', 250000)
    ->successUrl(route('tenant.checkout.success', $tenant))
    ->cancelUrl(route('tenant.checkout.cancel', $tenant))
    ->withMetadata('order_id', $order->id)
    ->create();
```

The copy keeps your timeouts and retries. The `Payrex` facade itself still uses `PAYREX_SECRET_KEY`, so call the methods on the copy.

`forCustomer($user)` works on the copy too. When the user has no PayRex customer yet, the package creates one in the tenant's account.

In a queued job, keep the tenant and build the client in `handle()`. Laravel stores a job's properties in the queue, so PHP refuses to store a client, which holds the secret key, and dispatching the job throws an exception:

```php
namespace App\Jobs;

use App\Models\Tenant;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use LegionHQ\LaravelPayrex\Facades\Payrex;

final class SyncTenantPayments implements ShouldQueue
{
    use Queueable;

    public function __construct(public Tenant $tenant) {} // [!code focus]

    public function handle(): void
    {
        $payrex = Payrex::withSecretKey($this->tenant->payrex_secret_key); // [!code focus]

        // ...
    }
}
```

## Billable Models (`HasPayrexCustomer`)

If a model that uses the [Billable Customer](/guide/billable-customer) trait belongs to a tenant, override `payrexClient()`. All of the trait's methods then use that tenant's account:

```php
namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use LegionHQ\LaravelPayrex\Concerns\HasPayrexCustomer;
use LegionHQ\LaravelPayrex\PayrexClient;

final class Client extends Model
{
    use HasPayrexCustomer;

    /** @return BelongsTo<Tenant, $this> */
    public function tenant(): BelongsTo
    {
        return $this->belongsTo(Tenant::class);
    }

    protected function payrexClient(): PayrexClient // [!code focus:5]
    {
        return app(PayrexClient::class)
            ->withSecretKey($this->tenant->payrex_secret_key);
    }
}
```

To use another account for one call, pass its client to `$client->withPayrexClient($payrex, fn () => ...)`. It takes precedence over `payrexClient()`.

## Per-Tenant Public Keys for PayRex.js

A payment intent belongs to the account that created it, so the payment form needs the public key of the same account. Pass the tenant's own key to your page instead of `Payrex::publicKey()`:

```php
return view('tenant.checkout', [
    'order' => $order,
    'payrexPublicKey' => $tenant->payrex_public_key,
]);
```

## Per-Tenant Webhooks

### 1. Disable the Built-in Route and Define a Tenant Route

Set `PAYREX_WEBHOOK_ENABLED=false` and define a route with the tenant in its URL. Create `routes/webhooks.php` for it and load that file in `bootstrap/app.php`. In `routes/web.php`, Laravel's [CSRF protection](/guide/webhook-routes#defining-the-route-yourself) would refuse the webhooks:

::: code-group

```php [routes/webhooks.php]
use Illuminate\Support\Facades\Route;
use LegionHQ\LaravelPayrex\Http\Controllers\WebhookController;
use LegionHQ\LaravelPayrex\Middleware\VerifyWebhookSignature;

Route::post('payrex/{tenant}', WebhookController::class)
    ->middleware(['throttle:120,1', VerifyWebhookSignature::class])
    ->name('payrex.webhook');
```

```php [bootstrap/app.php]
use Illuminate\Support\Facades\Route;

->withRouting(
    web: __DIR__.'/../routes/web.php',
    commands: __DIR__.'/../routes/console.php',
    health: '/up',
    then: function () { // [!code focus:4]
        Route::prefix('webhooks')
            ->group(base_path('routes/webhooks.php'));
    },
)
```

:::

Point each tenant's PayRex webhook endpoint at `https://your-app.com/webhooks/payrex/{slug}`.

### 2. Resolve the Secret Per Request

Tell the package once, in `AppServiceProvider::boot()`, how to find the secret for a request:

```php
// app/Providers/AppServiceProvider.php
use App\Models\Tenant;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use LegionHQ\LaravelPayrex\Middleware\VerifyWebhookSignature;

public function boot(): void
{
    VerifyWebhookSignature::resolveSecretUsing( // [!code focus:11]
        function (Request $request): ?string {
            $tenant = Tenant::query()
                ->firstWhere('slug', $request->route('tenant'));

            // Your listeners read this
            Context::add('tenant_id', $tenant?->id);

            return $tenant?->payrex_webhook_secret;
        },
    );
}
```

`$request->route('tenant')` is the slug from the URL as a string. Laravel's route model binding doesn't turn it into a `Tenant` here, because the package's controller has no `$tenant` argument.

- When no tenant has that slug, or the tenant has no secret yet, the callback returns `null` and the request gets a `403`. The answer is the same in both cases, so nobody can find out which tenants exist.
- To [change a tenant's secret](/guide/webhook-routes#secret-rotation) without missing webhooks, store the new and the old one separated by a comma.

## The Tenant in a Listener {#the-tenant-in-a-listener}

A listener has to know which tenant a webhook belongs to. The callback above keeps the tenant's ID in Laravel's [`Context`](https://laravel.com/docs/context), where every listener can read it. Laravel sends the context along with queued jobs, so the ID is there in a [queued listener](/guide/webhook-delivery#queued-listeners) too, which has no request to read the slug from.

::: danger Don't take the tenant from metadata
Tenants control the metadata of payments in their own PayRex account. If a listener trusted `metadata.tenant_id`, one tenant could mark another tenant's order as paid. The webhook URL is safe, because the signature is checked with the secret of the tenant in it.
:::

### Option A: One Shared Database {#option-a-include-tenant-id-in-resource-metadata-recommended}

Limit each query to the tenant:

```php
use App\Models\Order;
use Illuminate\Support\Facades\Context;
use Illuminate\Support\Facades\Event;
use LegionHQ\LaravelPayrex\Events\PaymentIntentSucceeded;

Event::listen(function (PaymentIntentSucceeded $event) {
    $paymentIntent = $event->data();
    $paymentId = $paymentIntent->latestPaymentId;

    $updated = Order::query()
        ->where('tenant_id', Context::get('tenant_id')) // [!code focus]
        ->whereKey($paymentIntent->metadata('order_id'))
        ->where('status', 'pending')
        ->where('total', $paymentIntent->amountReceived)
        ->update(['status' => 'paid', 'payment_id' => $paymentId]);

    if ($updated === 1) {
        return;
    }

    // The customer paid, but the order was canceled or changed
    if (! Order::query()->where('payment_id', $paymentId)->exists()) {
        report("Payment {$paymentId} matches no pending order.");
    }
});
```

### Option B: One Database per Tenant {#option-b-one-database-per-tenant}

The tenant's database connection has to be active before your listeners run. Switch to the tenant in a middleware:

```php
namespace App\Http\Middleware;

use App\Models\Tenant;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Context;
use Symfony\Component\HttpFoundation\Response;

final class UseTenantOfWebhook
{
    public function handle(Request $request, Closure $next): Response
    {
        $tenant = Tenant::query()->findOrFail(Context::get('tenant_id')); // [!code focus:3]

        return $tenant->execute(fn (): Response => $next($request));
    }
}
```

`execute()` is the method of [Spatie's laravel-multitenancy](https://spatie.be/docs/laravel-multitenancy); in [Tenancy for Laravel](https://tenancyforlaravel.com) it is `run()`. Both can run queued jobs for the right tenant too; see their chapters on queues.

Add the middleware to the route after the signature check, which finds the tenant:

```php
// routes/webhooks.php
use App\Http\Middleware\UseTenantOfWebhook;

Route::post('payrex/{tenant}', WebhookController::class)
    ->middleware([
        'throttle:120,1',
        VerifyWebhookSignature::class,
        UseTenantOfWebhook::class, // [!code focus]
    ])
    ->name('payrex.webhook');
```

## Testing Multi-Tenant Flows

`Payrex::fake()` also covers the copies that `withSecretKey()` returns, and `assertSentWithSecretKey()` checks which key a request used. The second test needs the [`InteractsWithPayrex`](/guide/testing#testing-webhook-listeners) trait:

```php
use App\Models\Tenant;
use LegionHQ\LaravelPayrex\Enums\WebhookEventType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

it('charges using the tenant secret key', function () {
    Payrex::fake();
    $tenant = Tenant::factory()
        ->create(['payrex_secret_key' => 'sk_test_tenant_a']);

    Payrex::withSecretKey($tenant->payrex_secret_key)
        ->paymentIntents()
        ->create(amount: 10000);

    Payrex::assertSentWithSecretKey(
        'sk_test_tenant_a',
        'POST payment_intents',
        ['amount' => 10000],
    );
});

it('verifies a tenant webhook using its own secret', function () {
    $tenant = Tenant::factory()->create([
        'slug' => 'acme',
        'payrex_webhook_secret' => 'whsk_tenant_acme',
    ]);

    $this->postPayrexWebhook(
        WebhookEventType::PaymentIntentSucceeded,
        ['amount_received' => 10000],
        secret: 'whsk_tenant_acme',
        uri: "/webhooks/payrex/{$tenant->slug}",
    )->assertOk();
});
```

## Further Reading

- [Webhook Handling](/guide/webhook-routes#defining-the-route-yourself) — Your own webhook route, and rotating secrets
- [Production & Scaling](/guide/production-and-scaling#laravel-octane) — `withSecretKey()` under Octane
- [Testing](/guide/testing) — `Payrex::assertSentWithSecretKey()` and `postPayrexWebhook()`
