export type Actor = "Your app" | "Customer" | "PayRex";

export interface Step {
  actor: Actor;
  title: string;
  /** What PayRex says about the payment after this step. */
  payment: string;
  /** What your own database says about the order after this step. */
  order: string;
}

export interface Scenario {
  /** Also the first part of the slot names: `${id}-1`, `${id}-2`, … */
  id: string;
  outcome: string;
  steps: Step[];
}

export interface PaymentType {
  name: string;
  scenarios: Scenario[];
}

const paid: Step[] = [
  {
    actor: "PayRex",
    title: "Sends payment_intent.succeeded",
    payment: "succeeded",
    order: "pending",
  },
  {
    actor: "Your app",
    title: "Marks the order paid",
    payment: "succeeded",
    order: "paid",
  },
];

/** The content of each step is in docs/parts/payment-flow.md. */
export const paymentTypes: PaymentType[] = [
  {
    name: "PayRex's page",
    scenarios: [
      {
        id: "checkout-paid",
        outcome: "Paid",
        steps: [
          {
            actor: "Your app",
            title: "Creates a checkout session",
            payment: "awaiting_payment_method",
            order: "pending",
          },
          {
            actor: "Customer",
            title: "Pays on PayRex's page",
            payment: "processing",
            order: "pending",
          },
          ...paid,
        ],
      },
      {
        id: "checkout-expired",
        outcome: "Expired",
        steps: [
          {
            actor: "Your app",
            title: "Creates a checkout session",
            payment: "awaiting_payment_method",
            order: "pending",
          },
          {
            actor: "Customer",
            title: "Leaves without paying",
            payment: "awaiting_payment_method",
            order: "pending",
          },
          {
            actor: "PayRex",
            title: "Sends checkout_session.expired",
            payment: "canceled",
            order: "pending",
          },
          {
            actor: "Your app",
            title: "Cancels the order",
            payment: "canceled",
            order: "canceled",
          },
        ],
      },
      {
        id: "checkout-refunded",
        outcome: "Refunded",
        steps: [
          {
            actor: "Your app",
            title: "Refunds a paid order",
            payment: "succeeded",
            order: "refunding",
          },
          {
            actor: "PayRex",
            title: "Sends refund.created",
            payment: "succeeded",
            order: "refunding",
          },
          {
            actor: "Your app",
            title: "Marks the order refunded",
            payment: "succeeded",
            order: "refunded",
          },
        ],
      },
    ],
  },
  {
    name: "Form on your page",
    scenarios: [
      {
        id: "form-paid",
        outcome: "Paid",
        steps: [
          {
            actor: "Your app",
            title: "Creates a payment intent",
            payment: "awaiting_payment_method",
            order: "pending",
          },
          {
            actor: "Customer",
            title: "Pays in the form",
            payment: "processing",
            order: "pending",
          },
          ...paid,
        ],
      },
      {
        id: "form-captured",
        outcome: "Held, then captured",
        steps: [
          {
            actor: "Your app",
            title: "Creates a payment intent that holds",
            payment: "awaiting_payment_method",
            order: "pending",
          },
          {
            actor: "PayRex",
            title: "Sends payment_intent.amount_capturable",
            payment: "awaiting_capture",
            order: "pending",
          },
          {
            actor: "Your app",
            title: "Marks the order authorized",
            payment: "awaiting_capture",
            order: "authorized",
          },
          {
            actor: "Your app",
            title: "Ships the order and captures",
            payment: "succeeded",
            order: "authorized",
          },
          {
            actor: "Your app",
            title: "Marks the order paid",
            payment: "succeeded",
            order: "paid",
          },
        ],
      },
      {
        id: "form-released",
        outcome: "Held, then canceled",
        steps: [
          {
            actor: "Your app",
            title: "Creates a payment intent that holds",
            payment: "awaiting_payment_method",
            order: "pending",
          },
          {
            actor: "PayRex",
            title: "Sends payment_intent.amount_capturable",
            payment: "awaiting_capture",
            order: "pending",
          },
          {
            actor: "Your app",
            title: "Marks the order authorized",
            payment: "awaiting_capture",
            order: "authorized",
          },
          {
            actor: "Your app",
            title: "Cancels and releases the money",
            payment: "canceled",
            order: "canceled",
          },
        ],
      },
    ],
  },
  {
    name: "Saved GCash or Maya",
    scenarios: [
      {
        id: "saved-paid",
        outcome: "Paid",
        steps: [
          {
            actor: "Your app",
            title: "Charges the saved account",
            payment: "processing",
            order: "pending",
          },
          ...paid,
        ],
      },
    ],
  },
];

/** awaiting_payment_method → Awaiting payment method */
export function statusLabel(status: string) {
  const words = status.replaceAll("_", " ");

  return words[0].toUpperCase() + words.slice(1);
}

/** A Markdown heading per slot, for the copy of a page: there the steps are a list. */
export const stepHeadings: Record<string, string> = Object.fromEntries(
  paymentTypes.flatMap(({ name, scenarios }) =>
    scenarios.flatMap(({ id, outcome, steps }) =>
      steps.map(({ actor, title }, index) => [
        `${id}-${index + 1}`,
        (index === 0 ? `## ${name}: ${outcome}\n\n` : "") +
          `### ${index + 1}. ${actor}: ${title}`,
      ]),
    ),
  ),
);
