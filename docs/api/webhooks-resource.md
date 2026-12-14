---
title: Webhook Endpoints API
description: Create, list, retrieve, update, delete, enable, and disable webhook endpoints with PayRex for Laravel.
---

# Webhook Endpoints

Manage your webhook endpoints from code. To receive webhooks, see [Webhook Handling](/guide/webhooks); from the terminal, see [Artisan Commands](/guide/artisan-commands).

Pass parameters as named arguments (`url:`, `events:`, `description:`). Required parameters come first; `params:` takes any other PayRex parameter by its PayRex name.

## Create a Webhook Endpoint

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$webhook = Payrex::webhooks()->create( // [!code focus:5]
    url: 'https://example.com/payrex/webhook',
    events: ['payment_intent.succeeded', 'refund.created'],
    description: 'Order fulfillment',
);

$webhook->secretKey; // 'whsk_xxxxx', for PAYREX_WEBHOOK_SECRET // [!code focus]
```

**Returns a [Webhook Endpoint](#webhook-endpoint-resource) resource.**

::: tip Webhook Secret
If your app receives this endpoint's webhooks, put `secretKey` in `PAYREX_WEBHOOK_SECRET`. `retrieve()` and the [dashboard](https://dashboard.payrexhq.com/t/developers/webhooks) show it again later.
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
| `events` | array | Yes | The event types to send, such as `payment_intent.succeeded` (see [Event Classes](/guide/webhooks#event-classes)) |
| `description` | string | No | Reference text |

## Retrieve a Webhook Endpoint

```php
$webhook = Payrex::webhooks()->retrieve('wh_xxxxx');

$webhook->url;       // 'https://example.com/payrex/webhook'
$webhook->status;    // WebhookEndpointStatus::Enabled
$webhook->secretKey; // 'whsk_xxxxx'
$webhook->events;    // ['payment_intent.succeeded', …]
```

**Returns a [Webhook Endpoint](#webhook-endpoint-resource) resource.**

## Update a Webhook Endpoint

```php
$webhook = Payrex::webhooks()->update(
    'wh_xxxxx',
    events: ['payment_intent.succeeded', 'refund.updated'],
);
```

**Returns a [Webhook Endpoint](#webhook-endpoint-resource) resource.**

### Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `url` | string | No | The new URL |
| `events` | array | No | The new event types; replaces the whole list |
| `description` | string | No | Reference text |

## List Webhook Endpoints

```php
$webhooks = Payrex::webhooks()->list(limit: 10);

// Filter by URL or description
$webhooks = Payrex::webhooks()
    ->list(url: 'https://example.com');

// A Laravel CursorPaginator
$paginator = Payrex::webhooks()->paginate(perPage: 10);

// Every endpoint, requesting the next page as you reach it (a LazyCollection)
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
| `secretKey`<br><small>`secret_key`</small> | `?string` | Secret for webhook signature verification (`whsk_…`) |
| `url` | `?string` | HTTPS endpoint receiving events |
| `events` | `array` | Event types the webhook monitors |
| `description` | `?string` | Reference text |
| `status` | `?WebhookEndpointStatus` | See [WebhookEndpointStatus](/guide/enums#webhookendpointstatus) |
| `metadata` | `array` | Key-value pairs; `[]` when empty |
| `livemode` | `?bool` | Live or test mode |
| `createdAt`<br><small>`created_at`</small> | `?CarbonImmutable` | Creation time, in UTC |
| `updatedAt`<br><small>`updated_at`</small> | `?CarbonImmutable` | Last update, in UTC |
