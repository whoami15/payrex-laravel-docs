<script setup lang="ts">
import { onMounted, onUnmounted, ref } from "vue";
import { withBase } from "vitepress";
import HomePayment from "./HomePayment.vue";

const command = "composer require legionhq/laravel-payrex";
const copied = ref(false);
const heroImage = ref<HTMLElement>();
const glow = ref<HTMLElement>();
const glowPaused = ref(false);
let reset: ReturnType<typeof setTimeout> | undefined;
let observer: IntersectionObserver | undefined;
let inView = true;

async function copy() {
  try {
    await navigator.clipboard.writeText(command);
    copied.value = true;
    // A second click within the window restarts it.
    clearTimeout(reset);
    reset = setTimeout(() => (copied.value = false), 1600);
  } catch {
    // Clipboard access can be blocked; the command stays selectable.
  }
}

function setGlowRate(event: PointerEvent, rate: number) {
  if (event.pointerType === "touch") {
    return;
  }

  for (const anim of glow.value?.getAnimations({ subtree: true }) ?? []) {
    if ("animationName" in anim) {
      anim.updatePlaybackRate(rate);
    }
  }
}

function syncGlowState() {
  glowPaused.value = !inView || document.hidden;
}

onMounted(() => {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    return;
  }

  observer = new IntersectionObserver(
    ([entry]) => {
      inView = entry.isIntersecting;
      syncGlowState();
    },
    { threshold: 0.05 },
  );

  if (heroImage.value) {
    observer.observe(heroImage.value);
  }

  document.addEventListener("visibilitychange", syncGlowState);
});

onUnmounted(() => {
  clearTimeout(reset);
  observer?.disconnect();
  document.removeEventListener("visibilitychange", syncGlowState);
});
</script>

<template>
  <section class="home-row">
    <div class="home-cell hero">
      <div class="hero-grid">
        <div class="hero-copy">
          <h1 class="hero-title">
            Accept GCash, Maya and card payments in Laravel
          </h1>

          <p class="home-text hero-text">
            An unofficial Laravel package for PayRex, a payment platform in the
            Philippines.
          </p>

          <ul class="home-checks">
            <li>
              Cards, GCash, Maya, QR Ph, BillEase, BDO Installment and ShopeePay
            </li>
            <li>Named arguments and typed responses</li>
            <li>Verified webhooks as Laravel events</li>
            <li><code>Payrex::fake()</code> for tests that never call PayRex</li>
          </ul>

          <div class="home-actions hero-actions">
            <a
              class="home-button primary"
              :href="withBase('/guide/getting-started')"
            >
              Get Started
            </a>

            <div class="install">
              <span class="prompt" aria-hidden="true">$</span>
              <code>{{ command }}</code>
              <button
                type="button"
                class="copy"
                :class="{ copied }"
                :aria-label="copied ? 'Copied' : 'Copy the install command'"
                :title="copied ? 'Copied' : 'Copy'"
                @click="copy"
              >
                <svg
                  class="icon-check"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 8.5l3.2 3L13 4.5"
                    stroke="currentColor"
                    stroke-width="1.5"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                  />
                </svg>
                <svg
                  class="icon-copy"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <rect
                    x="5.25"
                    y="5.25"
                    width="8.5"
                    height="8.5"
                    rx="1.5"
                    stroke="currentColor"
                    stroke-width="1.25"
                  />
                  <path
                    d="M10.75 5.25V3.75a1.5 1.5 0 0 0-1.5-1.5h-5.5a1.5 1.5 0 0 0-1.5 1.5v5.5a1.5 1.5 0 0 0 1.5 1.5h1.5"
                    stroke="currentColor"
                    stroke-width="1.25"
                  />
                </svg>
              </button>
              <span class="visually-hidden" aria-live="polite">
                {{ copied ? "Copied to clipboard" : "" }}
              </span>
            </div>
          </div>

          <p class="requires">Requires PHP 8.3+ and Laravel 12.25+ or 13</p>
        </div>

        <div
          ref="heroImage"
          class="hero-image"
          @pointerenter="setGlowRate($event, 1.45)"
          @pointerleave="setGlowRate($event, 1)"
        >
          <div
            ref="glow"
            class="glow"
            :class="{ paused: glowPaused }"
            aria-hidden="true"
          >
            <div class="glow-fill" />
          </div>
          <div class="home-window payment-window">
            <div class="home-window-inner">
              <HomePayment />
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>

.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 48px;
  align-items: center;
}

.hero-title {
  margin: 0;
  max-width: 600px;
  font-size: 36px;
  line-height: 40px;
  font-weight: 500;
  letter-spacing: -0.035em;
  color: var(--vp-c-text-1);
}

.hero-text {
  margin-top: 20px;
  font-size: 18px;
}

.hero-actions {
  align-items: center;
}

/*
 * The install box shares the row with Get Started and wraps below it
 * when the row is too narrow to show the whole command (about 420px).
 */
.install {
  flex: 1 1 420px;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 10px;
  max-width: 440px;
  height: 42px;
  padding: 0 4px 0 16px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  background: var(--vp-c-bg);
  box-shadow:
    0 1px 2px rgba(0, 0, 0, 0.05),
    0 6px 16px -8px rgba(0, 0, 0, 0.1);
  font-family: var(--vp-font-family-mono);
  font-size: 14px;
}

.prompt {
  flex: none;
  color: var(--vp-c-brand-1);
  user-select: none;
}

.install code {
  flex: 1;
  min-width: 0;
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;
  font-family: inherit;
  font-size: inherit;
  color: var(--vp-c-text-1);
}

.copy {
  flex: none;
  display: inline-grid;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 0;
  border-radius: 6px;
  background: none;
  color: var(--vp-c-brand-1);
  cursor: pointer;
  transition:
    background-color 150ms ease,
    transform 160ms var(--ease-out);
}

.copy:active {
  transform: scale(0.95);
}

@media (hover: hover) and (pointer: fine) {
  .copy:hover {
    background: var(--vp-c-default-soft);
  }
}

/* The copy and check icons share one cell and crossfade */
.copy svg {
  grid-area: 1 / 1;
  width: 16px;
  height: 16px;
  transition:
    opacity 200ms var(--ease-out),
    transform 200ms var(--ease-out),
    filter 200ms var(--ease-out);
}

.copy:not(.copied) .icon-check,
.copy.copied .icon-copy {
  opacity: 0;
  transform: scale(0.9);
  filter: blur(2px);
}

.copy:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

.requires {
  margin: 10px 0 0;
  font-size: 13px;
  color: var(--vp-c-text-3);
}

/* The image and the animated gradient glow behind it */
.hero-image {
  position: relative;
  padding: 24px 0;
}

.payment-window {
  position: relative;
  max-width: 420px;
  margin: 0 auto;
  box-shadow: 0 24px 48px -24px rgba(60, 50, 160, 0.25);
}

.glow {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 320px;
  height: 320px;
  overflow: hidden;
  border-radius: 75px;
  filter: blur(44px);
  opacity: 0.32;
  transform: translate(-50%, -50%);
  animation: glow-shape 10s ease infinite;
  transition: opacity 250ms ease;
  pointer-events: none;
}

.glow-fill {
  position: absolute;
  inset: -150%;
  background-image: linear-gradient(
    -45deg,
    #6a63ef,
    #0096ff,
    #8b85f2,
    #5b54e0,
    #0096ff,
    #5b54e0,
    #8b85f2,
    #0096ff
  );
  animation: glow-shift 10s ease infinite;
}

.glow.paused,
.glow.paused .glow-fill {
  animation-play-state: paused;
}

.dark .glow {
  opacity: 0.45;
}

@media (hover: hover) and (pointer: fine) {
  .hero-image:hover .glow {
    opacity: 0.44;
  }

  .dark .hero-image:hover .glow {
    opacity: 0.6;
  }
}

@keyframes glow-shape {
  0%,
  100% {
    transform: translate(-50%, -50%) rotate(0deg) scale(1, 1);
  }
  50% {
    transform: translate(-50%, -50%) rotate(100deg) scale(1.06, 0.94);
  }
}

@keyframes glow-shift {
  0%,
  100% {
    transform: translate3d(-25%, -25%, 0);
  }
  50% {
    transform: translate3d(25%, 25%, 0);
  }
}

@media (min-width: 640px) {
  .hero-title {
    font-size: 48px;
    line-height: 52px;
  }

  .glow {
    width: 400px;
    height: 400px;
    filter: blur(56px);
  }
}

@media (min-width: 960px) {
  .hero {
    padding-top: 72px;
    padding-bottom: 72px;
  }

  .hero-grid {
    grid-template-columns: minmax(0, 1.1fr) minmax(0, 0.9fr);
    gap: 64px;
  }

  .hero-title {
    font-size: 54px;
    line-height: 58px;
  }

  .glow {
    width: 440px;
    height: 440px;
    filter: blur(68px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .glow,
  .glow-fill {
    animation: none;
  }

  .copy:active {
    transform: none;
  }

  /* The icons still crossfade, without the scale and blur */
  .copy:not(.copied) .icon-check,
  .copy.copied .icon-copy {
    transform: none;
    filter: none;
  }
}
</style>
