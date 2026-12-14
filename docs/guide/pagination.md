---
title: Pagination
description: Cursor-based pagination for customers, billing statements, checkout sessions, webhooks, saved payment methods and payout transactions, and lazy() for every item across pages.
---

# Pagination

PayRex returns long lists a page at a time. Instead of page numbers it uses a **cursor**: you ask for the items after (or before) a given item's ID. `list()` gets one page; `paginate()` returns a Laravel `CursorPaginator` that builds the next and previous links for you; `lazy()` goes through every item, requesting each page as it gets there.

| Items | Resource | Methods |
|---|---|---|
| Customers | `Payrex::customers()` | `list()`, `paginate()`, `lazy()` |
| Billing statements | `Payrex::billingStatements()` | `list()`, `paginate()`, `lazy()` |
| Checkout sessions | `Payrex::checkoutSessions()` | `list()`, `paginate()`, `lazy()` |
| Webhook endpoints | `Payrex::webhooks()` | `list()`, `paginate()`, `lazy()` |
| A payout's transactions | `Payrex::payoutTransactions()` | `list('po_xxxxx')`, `paginate('po_xxxxx')`, `lazy('po_xxxxx')` |
| A customer's saved payment methods | `Payrex::customers()` | `paymentMethods('cus_xxxxx')`, `paginatePaymentMethods('cus_xxxxx')`, `lazyPaymentMethods('cus_xxxxx')` |

## One Page with `list()`

`list()` returns a `PayrexCollection` with the page's `data` and a `hasMore` flag. Pass the last item's ID (`last()`) as `after` to get the next page, or use [`lazy()`](#every-item-with-lazy) to go through all of them:

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$customers = Payrex::customers()->list(limit: 10);

foreach ($customers as $customer) {
    $customer->name;
}

if ($customers->hasMore) {
    $next = Payrex::customers()->list(
        limit: 10,
        after: $customers->last()?->id,
    );
}
```

| Argument | Description |
|---|---|
| `limit` | Items per page, up to 100 |
| `after` | Items after this ID |
| `before` | Items before this ID |

You can loop over a `PayrexCollection`, `count()` it, and return it as JSON. `isEmpty()` and `isNotEmpty()` say whether the page has items, and `first()` and `last()` return an item, or `null` when there is none. For Laravel's other collection methods, call `collect()` first: `$customers->collect()->pluck('email')`.

## Pages with `paginate()`

`paginate()` reads the cursor from the query string itself (`?cursor=` by default), so the paginator's links work without extra code:

```php
// Controller
return view('customers.index', [
    'customers' => Payrex::customers()->paginate(perPage: 10),
]);
```

```blade
@foreach ($customers as $customer)
    {{ $customer->name }}
@endforeach

{{ $customers->links() }}
```

With Inertia, add `withQueryString()` so filters survive page changes:

```php
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use LegionHQ\LaravelPayrex\Facades\Payrex;

public function index(Request $request): Response
{
    $filters = $request->validate(['name' => ['nullable', 'string']]);

    return Inertia::render('Customers/Index', [
        'customers' => Payrex::customers()
            ->paginate(10, name: $filters['name'] ?? null)
            ->withQueryString(),
    ]);
}
```

Validate a filter before you pass it on: `name:` takes a string, and `?name[]=x` in the URL would otherwise reach it as an array.

The links point at the current URL. To point them elsewhere, pass the paginator's `path` option: `paginate(10, options: ['path' => route('customers.index')])`.

To show two paginators on one page, give each its own `cursorName`. Each one then reads and writes its own query parameter, so paging through one leaves the other where it was:

```php
return view('dashboard', [
    'customers' => Payrex::customers()
        ->paginate(10, options: ['cursorName' => 'customers_cursor']),
    'sessions' => Payrex::checkoutSessions()
        ->paginate(10, options: ['cursorName' => 'sessions_cursor']),
]);
```

## Every Item with `lazy()`

`lazy()` returns a Laravel `LazyCollection` of every item, for a job, an export or a reconciliation. It requests the first page when you start going through it, and the next page only when you reach its end:

```php
use App\Models\User;
use LegionHQ\LaravelPayrex\Data\Customer;
use LegionHQ\LaravelPayrex\Data\PayoutTransaction;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$net = Payrex::payoutTransactions()
    ->lazy('po_xxxxx')
    ->sum(fn (PayoutTransaction $transaction) => $transaction->netAmount);

Payrex::customers()->lazy()->each(function (Customer $customer) {
    User::where('payrex_customer_id', $customer->id)
        ->update(['email' => $customer->email]);
});
```

`first()` and `take()` stop requesting once they have what they need. Every `LazyCollection` method works: `filter()`, `map()`, `chunk()`, `each()` and the rest.

| Argument | Description |
|---|---|
| `chunkSize` | Items per request, 100 by default, which is the most PayRex returns |
| `params` | `['after' => 'cus_xxxxx']` starts after that item |

A failed request throws its [exception](/guide/error-handling) while you go through the collection, not when you call `lazy()`, so put the `try` around the loop.

## Filters

Customers and webhook endpoints take filters as named arguments, in `list()`, `paginate()` and `lazy()`:

| Resource | Filters |
|---|---|
| [Customers](/api/customers#list-customers) | `name:`, `email:`, `metadata:` |
| [Webhook endpoints](/api/webhooks-resource#list-webhook-endpoints) | `url:`, `description:` |

Filters also find a record when you don't have its PayRex ID:

```php
$customer = Payrex::customers()
    ->list(email: 'juan@example.com')
    ->first();

$customers = Payrex::customers()
    ->list(metadata: ['internal_id' => '12345']);
```

## Further Reading

- [Payout Transactions API](/api/payout-transactions) — Transactions of a payout
- [Response Data](/guide/response-data) — The objects in a page
