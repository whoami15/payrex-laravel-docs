<script setup lang="ts">
import { withBase } from "vitepress";
import HomeEnumArt from "./art/HomeEnumArt.vue";
import HomeEventsArt from "./art/HomeEventsArt.vue";
import HomeSavedArt from "./art/HomeSavedArt.vue";
import HomeTestArt from "./art/HomeTestArt.vue";
</script>

<template>
  <section class="home-row">
    <div class="home-cols two">
      <div class="home-cell has-art">
        <h2 class="home-heading">Every PayRex webhook becomes a Laravel event</h2>
        <p class="home-text">
          The built-in webhook route verifies each request, then dispatches the
          event class for its type. Your listeners receive typed data.
        </p>
        <ul class="home-checks">
          <li>Rejects requests without a valid PayRex signature</li>
          <li>Handles an event once, even when PayRex sends it again</li>
          <li>
            A typed event class for each webhook, plus
            <code>WebhookReceived</code>
          </li>
        </ul>
        <div class="home-actions">
          <a class="home-button" :href="withBase('/guide/webhooks')">
            Webhook Handling
          </a>
        </div>
        <div class="home-art"><HomeEventsArt /></div>
      </div>

      <div class="home-cell has-art">
        <h2 class="home-heading">Responses are typed PHP objects</h2>
        <p class="home-text">
          Each call returns an object such as <code>PaymentIntent</code> or
          <code>Customer</code> instead of an array, so your editor completes
          property names and enum cases.
        </p>
        <ul class="home-checks">
          <li>Statuses, types and error codes are enums</li>
          <li>Dates are <code>CarbonImmutable</code> instances in UTC</li>
          <li>
            Nested values, such as a card's last four digits, are typed too
          </li>
        </ul>
        <div class="home-actions">
          <a class="home-button" :href="withBase('/guide/response-data')">
            Response Data
          </a>
        </div>
        <div class="home-art"><HomeEnumArt /></div>
      </div>
    </div>
  </section>

  <section class="home-row">
    <div class="home-cols two">
      <div class="home-cell has-art">
        <h2 class="home-heading">Charge a saved GCash or Maya account later</h2>
        <p class="home-text">
          Add the <code>HasPayrexCustomer</code> trait to your User model to
          save a customer's wallet and charge it without them present, for
          example for a subscription. PayRex offers this as a closed beta.
        </p>
        <ul class="home-checks">
          <li>Save the account with a setup intent and PayRex.js</li>
          <li>Charge it with <code>chargeWithPayrex()</code></li>
          <li>List and remove saved payment methods</li>
        </ul>
        <div class="home-actions">
          <a class="home-button" :href="withBase('/guide/saved-payment-methods')">
            Saved Payment Methods
          </a>
        </div>
        <div class="home-art"><HomeSavedArt /></div>
      </div>

      <div class="home-cell has-art">
        <h2 class="home-heading">Test your payment code without calling PayRex</h2>
        <p class="home-text">
          <code>Payrex::fake()</code> takes the place of PayRex in your tests,
          answers each request with sample data and records what your code
          sends.
        </p>
        <ul class="home-checks">
          <li>
            <code>assertSent()</code>, <code>assertNotSent()</code> and
            <code>assertSentCount()</code>
          </li>
          <li>Override a response to simulate an API error</li>
          <li>
            <code>postPayrexWebhook()</code> delivers signed webhooks to your
            listeners
          </li>
        </ul>
        <div class="home-actions">
          <a class="home-button" :href="withBase('/guide/testing')">
            Testing
          </a>
        </div>
        <div class="home-art"><HomeTestArt /></div>
      </div>
    </div>
  </section>

  <section class="home-row">
    <div class="home-cols two">
      <div class="home-cell">
        <h2 class="home-heading">Send itemized bills with a payment link</h2>
        <p class="home-text">
          A billing statement is an invoice that PayRex emails to your
          customer, with a link to pay it.
        </p>
        <ul class="home-checks">
          <li>Create a draft, add line items, finalize and send it</li>
          <li>Void it or mark it uncollectible</li>
          <li>Events for paid, overdue and soon-due statements</li>
        </ul>
        <div class="home-actions">
          <a
            class="home-button"
            :href="withBase('/guide/billing-statements-guide')"
          >
            Billing Statements
          </a>
        </div>
      </div>

      <div class="home-cell">
        <h2 class="home-heading">Manage webhook endpoints from the terminal</h2>
        <p class="home-text">
          Artisan commands manage your PayRex webhook endpoints, test your
          listeners and check your configuration.
        </p>
        <ul class="home-checks">
          <li>
            <code>payrex:webhook-list</code>, <code>-create</code>,
            <code>-update</code>, <code>-toggle</code> and <code>-delete</code>
          </li>
          <li>
            <code>payrex:webhook-test</code> dispatches a sample event to your
            listeners
          </li>
          <li>
            <code>about --only=payrex</code> shows your key modes and webhook
            route
          </li>
        </ul>
        <div class="home-actions">
          <a class="home-button" :href="withBase('/guide/artisan-commands')">
            Artisan Commands
          </a>
        </div>
      </div>
    </div>
  </section>

  <section class="home-row">
    <div class="home-cols two">
      <div class="home-cell">
        <h2 class="home-heading">Hold card payments or refund them later</h2>
        <p class="home-text">
          Hold a card payment now and charge it when the order ships, or refund
          a payment to the original payment method.
        </p>
        <ul class="home-checks">
          <li>
            Hold card funds with <code>manualCapture()</code>, then capture or
            cancel later
          </li>
          <li>
            Refund in full with <code>Payrex::refunds()-&gt;full()</code>, or in
            part with <code>create()</code>
          </li>
          <li>
            Listen for <code>RefundCreated</code> and
            <code>RefundUpdated</code> to get the result
          </li>
        </ul>
        <div class="home-actions">
          <a class="home-button" :href="withBase('/guide/hold-then-capture')">
            Hold then Capture
          </a>
        </div>
      </div>

      <div class="home-cell">
        <h2 class="home-heading">Use a PayRex account for each tenant</h2>
        <p class="home-text">
          In a multi-tenant app, each tenant can get paid into its own PayRex
          account, with its own API keys and webhook secret.
        </p>
        <ul class="home-checks">
          <li>
            Send requests with a tenant's key through
            <code>Payrex::withSecretKey()</code>
          </li>
          <li>
            Verify webhooks with the tenant's secret through
            <code>VerifyWebhookSignature::resolveSecretUsing()</code>
          </li>
          <li>
            Override <code>payrexClient()</code> on your User model to use the
            tenant's account
          </li>
        </ul>
        <div class="home-actions">
          <a class="home-button" :href="withBase('/guide/multi-tenancy')">
            Multi-Tenancy
          </a>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.home-cell:not(.has-art) > .home-actions {
  margin-top: auto;
  padding-top: 28px;
}
</style>
