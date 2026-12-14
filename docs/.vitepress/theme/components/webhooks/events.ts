export interface EventGroup {
  /** Links from before the page had one section per event still use these. */
  id: string;
  name: string;
  events: string[];
}

/** The content of each event is in docs/guide/webhook-payloads.md. */
export const eventGroups: EventGroup[] = [
  {
    id: "payment-intent-events",
    name: "Payment intents",
    events: ["payment_intent.succeeded", "payment_intent.amount_capturable"],
  },
  {
    id: "checkout-session-events",
    name: "Checkout sessions",
    events: ["checkout_session.expired"],
  },
  {
    id: "refund-events",
    name: "Refunds",
    events: ["refund.created", "refund.updated", "payment.refunded"],
  },
  {
    id: "setup-intent-events",
    name: "Setup intents",
    events: ["setup_intent.succeeded"],
  },
  {
    id: "billing-statement-events",
    name: "Billing statements",
    events: [
      "billing_statement.created",
      "billing_statement.updated",
      "billing_statement.finalized",
      "billing_statement.sent",
      "billing_statement.will_be_due",
      "billing_statement.overdue",
      "billing_statement.paid",
      "billing_statement.voided",
      "billing_statement.marked_uncollectible",
      "billing_statement.deleted",
    ],
  },
  {
    id: "billing-statement-line-item-events",
    name: "Billing statement line items",
    events: [
      "billing_statement_line_item.created",
      "billing_statement_line_item.updated",
      "billing_statement_line_item.deleted",
    ],
  },
  {
    id: "payout-events",
    name: "Payouts and balance",
    events: [
      "payout.created",
      "payout.deposited",
      "cash_balance.funds_available",
    ],
  },
];

/** The id VitePress gives the heading of an event. */
export const eventId = (type: string) => type.replace(/[._]/g, "-");
