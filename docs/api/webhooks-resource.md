---
title: Webhook Endpoints API
description: Create, list, retrieve, update, delete, enable, and disable webhook endpoints with PayRex for Laravel.
---

# Webhook Endpoints

A webhook endpoint is a URL that PayRex sends events to. This page manages them from code, for example one per tenant. To receive webhooks, see [Webhook Handling](/guide/webhooks); from the terminal, see [Artisan Commands](/guide/artisan-commands).

Pass parameters as named arguments (`url:`, `events:`, `description:`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Webhook Endpoint

```php
use LegionHQ\LaravelPayrex\Enums\WebhookEventType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$webhook = Payrex::webhooks()->create( // [!code focus:8]
    url: 'https://example.com/payrex/webhook',
    events: [
        WebhookEventType::PaymentIntentSucceeded,
        WebhookEventType::RefundCreated,
    ],
    description: 'Order fulfillment',
);

$webhook->secretKey(); // 'whsk_xxxxx', for PAYREX_WEBHOOK_SECRET // [!code focus]
```

**Returns a [Webhook Endpoint](#webhook-endpoint-resource) resource.**

::: tip Webhook Secret
If your app receives this endpoint's webhooks, put `secretKey()` in `PAYREX_WEBHOOK_SECRET`. `retrieve()` and the [dashboard](https://dashboard.payrexhq.com/t/developers/webhooks) show it again later.
:::

**Example Response:**

```json
{
    "id": "wh_xxxxx",
    "resource": "webhook",
    "secret_key": "whsk_xxxxx",
    "status": "enabled",
    "description": "Order fulfillment",
    "livemode": false,
    "url": "https://example.com/payrex/webhook",
    "events": [
        "payment_intent.succeeded",
        "refund.created"
    ],
    "created_at": 1706056262,
    "updated_at": 1706056471
}
```

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `url` | string | Yes | The HTTPS URL PayRex sends events to |
| `events` | array of `WebhookEventType`\|string | Yes | The [events](/guide/webhooks#event-classes) to send, as [enum cases](/guide/enums#webhookeventtype) or strings such as `payment_intent.succeeded` |
| `description` | string | No | Reference text |

## Retrieve a Webhook Endpoint

```php
$webhook = Payrex::webhooks()->retrieve('wh_xxxxx');

$webhook->url;         // 'https://example.com/payrex/webhook'
$webhook->status;      // WebhookEndpointStatus::Enabled
$webhook->events;      // ['payment_intent.succeeded', …]
$webhook->secretKey(); // 'whsk_xxxxx'
```

**Returns a [Webhook Endpoint](#webhook-endpoint-resource) resource.**

## Update a Webhook Endpoint

```php
$webhook = Payrex::webhooks()->update(
    'wh_xxxxx',
    events: [
        'payment_intent.succeeded',
        'refund.created',
        'refund.updated',
    ],
);
```

`events:` replaces the whole list, so include the events you want to keep.

**Returns a [Webhook Endpoint](#webhook-endpoint-resource) resource.**

### Update Parameters {#parameters-1}

| Parameter | Type | Required | Description |
|---|---|---|---|
| `url` | string | No | The new URL |
| `events` | array of `WebhookEventType`\|string | No | The new list of events |
| `description` | string | No | Reference text |

## List Webhook Endpoints

```php
$webhooks = Payrex::webhooks()->list(limit: 10);

// Filter by URL or description
$webhooks = Payrex::webhooks()
    ->list(url: 'https://example.com');

// A Laravel CursorPaginator
$paginator = Payrex::webhooks()->paginate(perPage: 10);

// Every endpoint, in a LazyCollection that loads page by page
$webhooks = Payrex::webhooks()->lazy();
```

**Returns a `PayrexCollection` of [Webhook Endpoint](#webhook-endpoint-resource) resources.** See [Pagination](/guide/pagination).

### List Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `limit` | int | No | Items per page, 1 to 100 |
| `before` | string | No | Items before this ID |
| `after` | string | No | Items after this ID |
| `url` | string | No | Filter by URL |
| `description` | string | No | Filter by description |

## Delete a Webhook Endpoint

```php
Payrex::webhooks()->delete('wh_xxxxx');
```

**Returns a [Deleted Resource](/api/deleted-resource).**

**Example Response:**

```json
{
    "id": "wh_xxxxx",
    "resource": "webhook",
    "deleted": true
}
```

## Enable a Webhook Endpoint

```php
$webhook = Payrex::webhooks()->enable('wh_xxxxx');

$webhook->status; // WebhookEndpointStatus::Enabled
```

**Returns a [Webhook Endpoint](#webhook-endpoint-resource) resource.**

## Disable a Webhook Endpoint

```php
$webhook = Payrex::webhooks()->disable('wh_xxxxx');

$webhook->status; // WebhookEndpointStatus::Disabled
```

**Returns a [Webhook Endpoint](#webhook-endpoint-resource) resource.**

## Webhook Endpoint Resource

Read each field as a property, such as `$webhook->createdAt`. The small grey name under a property is the field in PayRex's JSON, which array access returns: `$webhook['created_at']`.

| Property | Type | Description |
|---|---|---|
| `id` | `string` | Unique identifier (`wh_…`) |
| `resource` | `?string` | Always `webhook` |
| `url` | `?string` | HTTPS endpoint receiving events |
| `events` | `array` | The events PayRex sends to it, as strings |
| `description` | `?string` | Reference text |
| `status` | `?WebhookEndpointStatus` | See [WebhookEndpointStatus](/guide/enums#webhookendpointstatus) |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |

### The Webhook Secret {#secret-key-redaction}

Anyone who has the secret can send your app fake webhooks. Only `secretKey()` returns it:

```php
$webhook->secretKey();  // 'whsk_xxxxx'
$webhook->toArray();    // without secret_key
json_encode($webhook);  // without secret_key
$webhook->dump();       // without the secret
```

A webhook endpoint can't be stored in a queue or a cache, because the secret would be stored with it. PHP throws `Serialization of 'SensitiveParameterValue' is not allowed`. Store the endpoint's `id` instead.

### Helper Methods

| Method | Returns | Description |
|---|---|---|
| `secretKey()` | `?string` | The secret for `PAYREX_WEBHOOK_SECRET` (`whsk_…`) |
| `isEnabled()` | `bool` | `status === WebhookEndpointStatus::Enabled` |
| `isDisabled()` | `bool` | `status === WebhookEndpointStatus::Disabled` |
| `eventTypes()` | `list<WebhookEventType>` | `events` as enum cases |

## Further Reading

- [Webhook Handling](/guide/webhooks) — Receive the events in your app
- [Artisan Commands](/guide/artisan-commands) — Manage endpoints from the terminal
- [Multi-Tenancy](/guide/multi-tenancy) — One endpoint per tenant
