---
title: Supported Payment Methods
description: Available payment methods in PayRex - cards, GCash, Maya, BillEase, QR Ph, BDO Installment, and ShopeePay - and their options.
---

# Supported Payment Methods

You choose which payment methods to offer when you create a [payment intent](/api/payment-intents) or [checkout session](/guide/checkout-sessions-guide). PayRex handles each method's flow (card forms, wallet apps, QR codes), so your code is the same whichever one the customer picks.

```php
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create(
    amount: 10000,
    paymentMethods: ['card', 'gcash', 'maya', 'qrph'],
);
```

`PaymentMethodType` cases work too (`PaymentMethodType::GCash`). Leave `paymentMethods` out and PayRex offers every method enabled on your account.

## Available Methods

| Method | Value | Refunds | Notes |
|---|---|---|---|
| Card | `card` | Yes | Credit and debit. Supports [hold then capture](/guide/hold-then-capture) |
| GCash | `gcash` | Yes | The customer approves in the GCash app |
| Maya | `maya` | Yes | The customer approves in the Maya app |
| QR Ph | `qrph` | **No** | The customer scans a QR code with any participating bank or wallet app |
| BillEase | `billease` | Not documented | Buy now, pay later |
| BDO Installment | `bdo_installment` | Not documented | BDO credit cards in installments. Needs activation for live mode |
| ShopeePay | `shopeepay` | Not documented | The ShopeePay wallet |

PayRex's docs say which methods support refunds only for the first four. Ask PayRex before you promise a refund for one of the others.

**Google Pay** is not a separate value: once you accept `card`, enabling Google Pay in the [PayRex Dashboard](https://dashboard.payrexhq.com) (**Settings > Payment Methods**) adds its button. It is a closed beta; ask PayRex (`support@payrex.com`) to enable it.

## Card Options

::: code-group

```php [Fluent Builder]
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntent(10000)
    ->paymentMethods(['card'])
    ->manualCapture()
    ->allowedBins(['424242'])
    ->allowedFunding(['credit'])
    ->create();
```

```php [Resource Method]
use LegionHQ\LaravelPayrex\Enums\CaptureType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create(
    amount: 10000,
    paymentMethods: ['card'],
    paymentMethodOptions: [
        'card' => [
            'capture_type' => CaptureType::Manual,
            'allowed_bins' => ['424242'],
            'allowed_funding' => ['credit'],
        ],
    ],
);
```

:::

| Option | Effect |
|---|---|
| `capture_type` | `manual` holds the payment until you [capture it](/guide/hold-then-capture); default `automatic` |
| `allowed_bins` | Accept only cards whose number starts with these digits (the BIN, which identifies the issuing bank), for example to limit a promo to one bank's cards |
| `allowed_funding` | Accept only credit cards, only debit cards, or both (`credit`, `debit`) |

## BDO Installment Options

Limit the installment types and terms you offer; without these options PayRex offers all of them:

::: code-group

```php [Fluent Builder]
use LegionHQ\LaravelPayrex\Enums\InstallmentType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntent(500000)
    ->paymentMethods(['bdo_installment'])
    ->bdoInstallment(
        installmentTypes: [InstallmentType::Regular, InstallmentType::Zero],
        paymentTerms: [3, 6, 12],
    )
    ->create();
```

```php [Resource Method]
use LegionHQ\LaravelPayrex\Enums\InstallmentType;
use LegionHQ\LaravelPayrex\Facades\Payrex;

$paymentIntent = Payrex::paymentIntents()->create(
    amount: 500000,
    paymentMethods: ['bdo_installment'],
    paymentMethodOptions: [
        'bdo_installment' => [
            'installment_types' => [
                InstallmentType::Regular,
                InstallmentType::Zero,
            ],
            'payment_terms' => [3, 6, 12],
        ],
    ],
);
```

:::

| `InstallmentType` | Value | Meaning |
|---|---|---|
| `Regular` | `regular` | With interest |
| `Zero` | `zero` | Zero interest |
| `RegularHoliday` | `regular_holiday` | With interest and a payment holiday |
| `ZeroHoliday` | `zero_holiday` | Zero interest and a payment holiday |

Terms are in months: `3`, `6`, `9`, `12`, `18`, `24` or `36`. PayRex doesn't reject other numbers but stores them as empty values, so stick to this list.

## Further Reading

- [PayRex's payment method guides](https://docs.payrex.com/docs/guide/developer_handbook/payments/payment_methods/card/) — Requirements and limits per method
- [Refunds](/guide/refunds) — Refund a payment
- [Enums — PaymentMethodType](/guide/enums#paymentmethodtype) — Every value
