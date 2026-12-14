<script setup lang="ts">
import DiagramFigure from "./DiagramFigure.vue";
import { box } from "./diagram";
import type { DiagramBand, DiagramEdge, DiagramLifeline, Point } from "./diagram";

const BROWSER = 90;
const LARAVEL = 280;
const PAYREX = 540;
const BOTTOM = 544;

const actors = [
  box("actor", "Browser", BROWSER, 17, 110),
  box("actor", "Laravel App", LARAVEL, 17, 110),
  box("actor", "PayRex", PAYREX, 17, 110),
];

const lifelines: DiagramLifeline[] = [BROWSER, LARAVEL, PAYREX].map((x) => ({ x, top: 34, bottom: BOTTOM }));

const bands: DiagramBand[] = [
  { y: 54, label: "Step 1" },
  { y: 216, label: "Step 2" },
  { y: 352, label: "Step 3" },
];

function message(from: number, to: number, y: number, text: string, kind: DiagramEdge["kind"] = "default"): DiagramEdge {
  const points: Point[] = [
    [from, y],
    [to, y],
  ];

  return { points, kind, label: { x: (from + to) / 2, y: y - 8, lines: [text] } };
}

const edges: DiagramEdge[] = [
  message(BROWSER, LARAVEL, 86, "Ask to pay for an order"),
  message(LARAVEL, PAYREX, 122, "`paymentIntents()->create()`"),
  message(PAYREX, LARAVEL, 158, "Payment intent", "reply"),
  message(LARAVEL, BROWSER, 194, "`client_secret`, `return_url`", "reply"),
  message(BROWSER, PAYREX, 248, "`attachPaymentMethod()` with the card or wallet details"),
  message(PAYREX, BROWSER, 330, "Redirect to `return_url`"),
  message(BROWSER, LARAVEL, 384, "Load `return_url`"),
  message(LARAVEL, PAYREX, 420, "`paymentIntents()->retrieve()`"),
  message(PAYREX, LARAVEL, 456, "Payment intent", "reply"),
  message(LARAVEL, BROWSER, 492, "Thank-you page, or try again", "reply"),
  message(PAYREX, LARAVEL, 528, "`payment_intent.succeeded` webhook"),
];

const authentication = box("activity", "3DS or the wallet app, when the payment needs it", (BROWSER + PAYREX) / 2, 284, 490, 30);
</script>

<template>
  <DiagramFigure
    :width="600"
    :height="552"
    title="How an Elements payment flows between the browser, the Laravel app and PayRex"
    description="Step 1: the browser asks the Laravel app to pay for an order; the app creates a payment intent at PayRex and returns its client_secret and the return_url. Step 2: the browser calls attachPaymentMethod() with the card or wallet details, which go straight to PayRex; the customer completes 3DS or the wallet app when needed, and PayRex redirects to return_url. Step 3: the return page retrieves the payment intent from PayRex and shows a thank-you page or lets the customer try again, and PayRex sends the payment_intent.succeeded webhook to the app."
    :nodes="[...actors, authentication]"
    :edges="edges"
    :lifelines="lifelines"
    :bands="bands"
  />
</template>
