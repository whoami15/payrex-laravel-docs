<script setup lang="ts">
const methods = [
  { type: "GCash", id: "pm_3fKx…Q2rT", added: "Added 2 Nov 2026" },
  { type: "Maya", id: "pm_8LwN…d5Hs", added: "Added 14 Oct 2026" },
];
</script>

<template>
  <div class="home-window bleed" aria-hidden="true">
    <div class="home-window-inner saved">
      <div class="saved-head">Saved payment methods</div>

      <!-- The first method is the one the code below charges -->
      <ul class="methods">
        <li
          v-for="(method, index) in methods"
          :key="method.id"
          :class="{ selected: index === 0 }"
        >
          <svg viewBox="0 0 16 16" fill="none">
            <rect
              x="1.75"
              y="4.25"
              width="12.5"
              height="9"
              rx="1.5"
              stroke="currentColor"
              stroke-width="1.25"
            />
            <path
              d="M3.75 4.25 10 2.1a.75.75 0 0 1 1 .71v1.44"
              stroke="currentColor"
              stroke-width="1.25"
              stroke-linejoin="round"
            />
            <path
              d="M14.25 7.25h-2.5a1.5 1.5 0 0 0 0 3h2.5"
              stroke="currentColor"
              stroke-width="1.25"
            />
          </svg>
          <span class="type">{{ method.type }}</span>
          <span class="id">{{ method.id }}</span>
          <span class="added">{{ method.added }}</span>
        </li>
      </ul>

      <div class="charge">
        <code class="call"
          >$user<span class="tk-operator">-&gt;</span
          ><span class="tk-function">chargeWithPayrex</span>(<span
            class="tk-number"
            >99900</span
          >, $method<span class="tk-operator">-&gt;</span>id);</code
        >

        <div class="result">
          <span class="result-type">PaymentIntent</span>
          <span class="result-id">pi_9Rt4…mB2c</span>
          <span class="result-amount">₱999.00</span>
          <span class="badge">
            <svg viewBox="0 0 12 12" fill="none">
              <path
                d="M2.75 6.25 5 8.5l4.25-4.75"
                stroke="currentColor"
                stroke-width="1.5"
                stroke-linecap="round"
                stroke-linejoin="round"
              />
            </svg>
            Succeeded
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.saved {
  display: flex;
  flex-direction: column;
  font-size: 14px;
}

.saved-head {
  padding: 14px 20px 12px;
  font-weight: 500;
  color: var(--vp-c-text-1);
}

.methods {
  margin: 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--vp-c-divider);
}

.methods li {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 20px;
  border-bottom: 1px solid var(--vp-c-divider);
  white-space: nowrap;
}

.methods li.selected {
  background: var(--home-tint-2);
}

.methods li.selected::before {
  content: "";
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 2px;
  background: var(--vp-c-brand-1);
}

.methods svg {
  flex: none;
  width: 18px;
  height: 18px;
  color: var(--vp-c-text-2);
}

.methods li.selected svg {
  color: var(--vp-c-brand-1);
}

.type {
  width: 52px;
  font-weight: 500;
  color: var(--vp-c-text-1);
}

.id,
.call,
.result-type,
.result-id {
  font-family: var(--vp-font-family-mono);
  font-size: 13px;
}

.id {
  color: var(--vp-c-text-2);
}

.added {
  margin-left: 24px;
  font-size: 13px;
  color: var(--vp-c-text-3);
}

/* The grey charge section fills the rest of the window */
.charge {
  flex: 1;
  padding: 14px 20px;
  white-space: nowrap;
  background: var(--vp-c-bg-soft);
}

.call {
  display: block;
  line-height: 22px;
  color: var(--home-code-text);
}

/* What the call returns */
.result {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  margin-top: 10px;
  padding: 8px 10px 8px 12px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
  font-size: 13px;
}

.result-type {
  color: var(--home-code-type);
}

.result-id {
  color: var(--vp-c-text-3);
}

.result-amount {
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--vp-c-text-1);
}

.badge {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 22px;
  padding: 0 9px 0 7px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  color: var(--vp-c-success-1);
  background: var(--vp-c-success-soft);
}

.badge svg {
  width: 12px;
  height: 12px;
}

/* Keep the status in view on narrow illustrations */
@container (max-width: 420px) {
  .result-id {
    display: none;
  }
}
</style>
