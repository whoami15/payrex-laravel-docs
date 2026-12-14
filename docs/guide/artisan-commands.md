---
title: Artisan Commands
description: Create, list, update, toggle and delete PayRex webhook endpoints from the terminal, and dispatch test webhook events to your listeners.
---

# Artisan Commands

The package adds `php artisan` commands for managing your webhook endpoints from the terminal, and one for testing your webhook listeners.

| Command | What it does |
|---|---|
| `payrex:webhook-create` | Create a webhook endpoint and print its secret |
| `payrex:webhook-list` | List your webhook endpoints |
| `payrex:webhook-update {id}` | Change an endpoint's URL, events or description |
| `payrex:webhook-toggle {id}` | Enable a disabled endpoint, or disable an enabled one |
| `payrex:webhook-delete {id}` | Delete an endpoint after you confirm, or at once with `--force` |
| `payrex:webhook-test {type?}` | Send a fake webhook event to your listeners, without PayRex, with the fields you set with `--data` |

`{id}` is the endpoint's ID (`wh_…`), shown by `payrex:webhook-list`. Leave it out and the command lists your endpoints to search by ID, URL or status, then acts on the one you pick. All commands except `payrex:webhook-test` use your `PAYREX_SECRET_KEY`, so with a test key they manage test-mode endpoints and with a live key live ones.

## Create a Webhook Endpoint

```bash
php artisan payrex:webhook-create
```

The command asks for the URL, the events (grouped by resource) and an optional description; <kbd>Ctrl+U</kbd> goes back to the previous question. The events your app already has a listener for, such as `payment_intent.succeeded` for a `PaymentIntentSucceeded` listener, start selected. A listener for `WebhookReceived` or for every event (`*`) selects nothing, because it says nothing about which events you handle. It then prints the new endpoint, including its secret key, and the line to put in your `.env` file:

```
   INFO  Webhook endpoint created successfully.

 ┌─────────────┬─────────────────────────────────────┐
 │ Field       │ Value                               │
 ├─────────────┼─────────────────────────────────────┤
 │ ID          │ wh_xxxxx                            │
 │ URL         │ https://example.com/payrex/webhook  │
 │ Status      │ enabled                             │
 │ Events      │ payment_intent.succeeded            │
 │             │ refund.created                      │
 │ Description │ Payments and refunds                │
 │ Secret Key  │ whsk_xxxxx                          │
 │ Created At  │ 2026-02-15 10:30:00                 │
 └─────────────┴─────────────────────────────────────┘

Add this line to your .env file, so the app can verify the webhooks PayRex sends:
PAYREX_WEBHOOK_SECRET=whsk_xxxxx
```

In a deploy script, pass the answers as options and the command asks nothing:

```bash
php artisan payrex:webhook-create \
    --url=https://example.com/payrex/webhook \
    --events=payment_intent.succeeded,refund.created \
    --description="Payments and refunds"
```

`--url` turns the questions off and needs at least one event. Give `--events` a comma-separated list, or repeat the option.

Copy that line if your app receives this endpoint's webhooks; setting `PAYREX_WEBHOOK_SECRET` also turns on the package's webhook route. Later commands don't print the secret; the dashboard and [`Payrex::webhooks()->retrieve()`](/api/webhooks-resource#retrieve-a-webhook-endpoint) (`secretKey`) still show it.

## Manage Endpoints

```bash
php artisan payrex:webhook-list
php artisan payrex:webhook-update wh_xxxxx
php artisan payrex:webhook-toggle wh_xxxxx
php artisan payrex:webhook-delete wh_xxxxx
```

Without the ID, `update`, `toggle` and `delete` ask which endpoint you mean:

```
 ┌ Which webhook endpoint do you want to enable or disable? ────┐
 │ shop                                                          │
 ├───────────────────────────────────────────────────────────────┤
 │ › wh_xxxxx — https://shop.test/payrex/webhook (enabled)       │
 └───────────────────────────────────────────────────────────────┘
```

If the endpoints can't be listed, or there are none, the command says so and asks for the ID instead. Without a terminal, as in a script, the ID is required.

- `list` shows each endpoint's ID, URL, status, number of events and creation date.
- `update` asks the same questions as `create`, filled in with the current values. With `--url`, `--events` or `--description` it asks nothing, changes what you passed and keeps the rest; `--events` replaces the whole list.
- `toggle` reads the endpoint's status and flips it.
- `delete` shows the endpoint and asks for confirmation, defaulting to **No**. Answering no exits with a failure status. Where nobody can answer, such as in CI, a deploy script or `Artisan::call()`, the answer is no, so pass `--force` to delete without the question: `php artisan payrex:webhook-delete wh_xxxxx --force`.

## Test Webhook Events

`payrex:webhook-test` runs your listeners with a fake webhook, as if PayRex had sent it, so you can try them without setting up a webhook endpoint or a tunnel:

```bash
php artisan payrex:webhook-test payment_intent.succeeded
```

Run it without an argument to pick the event type from a list. The fake webhook is copied from a real PayRex one, with test IDs and a matching status, so `$event->data()->amount` and the other fields work in your listener. As with a real webhook, `WebhookReceived` fires first, then the specific event.

### Setting Fields on the Event

The sample values don't match anything in your database, so a listener that finds the order by its metadata finds none. Set the fields your listener reads with `--data`, one `key=value` per option. A dot path sets a nested field and keeps the rest of that object:

```bash
php artisan payrex:webhook-test payment_intent.succeeded \
    --data=metadata.order_id=1042 \
    --data=amount=99900
```

The listener in [Getting Started](/guide/getting-started#confirming-the-payment-with-a-webhook) then marks order 1042 paid, if it is pending and its total is `99900`. Fields the event type derives follow the ones you set: for `payment_intent.succeeded`, `amount` sets `amountReceived` too. A whole number, `true`, `false` and `null` are sent as those types, and anything else as text. Metadata values are always text, as PayRex sends them.

::: warning In production the command asks first
Your listeners can't tell this webhook from a real one, so a listener that fulfills orders would act on a payment that never happened. When `APP_ENV` is `production` the command asks for confirmation; `--force` skips the question.
:::

To check that Laravel found your listener before you test it:

```bash
php artisan event:list --event=PaymentIntentSucceeded
```

## Further Reading

- [Webhook Handling](/guide/webhooks) — Listeners and custom handling
- [Testing](/guide/testing#testing-webhook-listeners) — Webhook payloads in your test suite
