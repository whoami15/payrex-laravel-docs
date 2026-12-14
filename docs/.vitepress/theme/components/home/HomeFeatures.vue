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
          <li>Checks the HMAC-SHA256 signature with your webhook secret</li>
          <li>Skips events it already handled in the last 4 days</li>
          <li>23 event classes, plus <code>WebhookReceived</code> for every event</li>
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
          <li>Statuses and types are enums</li>
          <li>Dates are <code>CarbonImmutable</code> instances in UTC</li>
          <li>
            <code>customerId</code> holds the ID whether or not PayRex expanded
            the customer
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
          example for a subscription.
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
          sent.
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
          Artisan commands call the PayRex webhook endpoint API and prompt you
          for the URL and events.
        </p>
        <ul class="home-checks">
          <li>
            <code>payrex:webhook-list</code>, <code>-create</code>,
            <code>-update</code> and <code>-delete</code>
          </li>
          <li><code>payrex:webhook-toggle</code> enables or disables an endpoint</li>
          <li>
            <code>payrex:webhook-test</code> dispatches a sample event to your
            listeners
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
</template>
