---
title: Test Cards
description: Test card numbers for PayRex test mode - Visa, Mastercard, decline scenarios, insufficient funds, and 3D Secure authentication.
---

# Test Cards

These card numbers work in test mode only. Use any future expiry date (such as `12/34`) and any three-digit CVC.

## Successful Payments

| Card Number | Card |
|---|---|
| `4242424242424242` | Visa credit, issued in the US |
| `4000000760000002` | Visa, issued in the Philippines |
| `4701322211111234` | Visa debit |
| `5425233430109903` | Mastercard credit |
| `5200828282828210` | Mastercard debit |

## Failure Scenarios

The code appears on the payment intent as `$paymentIntent->lastPaymentError->code` (see [Debugging Failed Payments](/guide/error-handling#debugging-failed-payments)).

| Card Number | Scenario | Code |
|---|---|---|
| `4000000000001000` | Blocked as fraudulent | `blocked` |
| `4005550000000019` | Generic decline | `generic_decline` |
| `4503300000000008` | Insufficient funds | `funds_insufficient` |
| `4205260000000005` | Incorrect CVC | `cvc_incorrect` |
| `4001270000000000` | Processing error | `processing_error` |
| `4012000033330026` | System error | `system_error` |

## 3D Secure Scenarios

| Card Number | Scenario | Code |
|---|---|---|
| `4311780000241409` | Authenticates without a challenge and succeeds | None |
| `4000000000000077` | Authentication declined without a challenge | `generic_decline` |

PayRex's [testing guide](https://docs.payrex.com/docs/guide/developer_handbook/testing/testing_your_integration) has the full list.

## Further Reading

- [Choosing an Integration](/guide/choosing-an-integration) — The payment flow and its statuses
- [Hold then Capture](/guide/hold-then-capture) — Authorize and capture card payments
- [Testing](/guide/testing) — Test without PayRex using `Payrex::fake()`
