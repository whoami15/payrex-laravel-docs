<script setup lang="ts">
import { withBase } from "vitepress";
</script>

<template>
  <section class="home-row">
    <div class="home-cell head">
      <h2 class="home-heading">Steps to accept your first payment</h2>
      <p class="home-text">
        These steps use test mode, where no money moves. Switching to live mode
        changes your keys and webhook secret, not your code.
      </p>
    </div>

    <ol class="home-cols three steps">
      <li class="home-cell">
        <h3 class="step-title">
          <span class="number">1</span>Install the package
        </h3>
        <p class="step-text">
          Require it with Composer, then set
          <code>PAYREX_SECRET_KEY</code> and <code>PAYREX_PUBLIC_KEY</code> in
          <code>.env</code> to the test keys from your PayRex dashboard.
        </p>
        <a class="home-link" :href="withBase('/guide/getting-started')">
          Getting Started
        </a>
      </li>
      <li class="home-cell">
        <h3 class="step-title">
          <span class="number">2</span>Create a checkout session
        </h3>
        <p class="step-text">
          Build the line items with <code>Payrex::checkout()</code> and return
          <code>-&gt;redirect()</code>. The customer pays on a page that PayRex
          hosts.
        </p>
        <a
          class="home-link"
          :href="withBase('/guide/checkout-sessions-guide')"
        >
          Checkout Sessions
        </a>
      </li>
      <li class="home-cell">
        <h3 class="step-title">
          <span class="number">3</span>Mark the order paid
        </h3>
        <p class="step-text">
          Set <code>PAYREX_WEBHOOK_SECRET</code>, so your app can check that a
          webhook comes from PayRex. When PayRex sends
          <code>payment_intent.succeeded</code>, a
          <code>PaymentIntentSucceeded</code> listener updates the order.
        </p>
        <a class="home-link" :href="withBase('/guide/webhooks')">
          Webhook Handling
        </a>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.head {
  padding-bottom: 32px;
}

.steps {
  border-top: 1px solid var(--home-line);
}

.step-title {
  display: flex;
  margin: 0;
  font-size: 17px;
  font-weight: 500;
  line-height: 26px;
  letter-spacing: -0.01em;
  color: var(--vp-c-text-1);
}

.number {
  flex: none;
  margin-right: 10px;
  color: var(--vp-c-brand-1);
  font-variant-numeric: tabular-nums;
}

.step-text {
  margin: 8px 0 20px;
  font-size: 15px;
  line-height: 26px;
  color: var(--vp-c-text-2);
}

.step-text code {
  white-space: nowrap;
  padding: 1px 5px;
  border-radius: 4px;
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
  color: var(--vp-c-text-1);
  background: var(--vp-c-default-soft);
}

.home-link {
  align-self: flex-start;
  margin-top: auto;
}

@media (min-width: 640px) {
  .steps .home-cell {
    padding-top: 32px;
    padding-bottom: 40px;
  }
}
</style>
