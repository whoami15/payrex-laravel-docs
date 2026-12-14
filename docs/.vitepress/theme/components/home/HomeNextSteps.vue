<script setup lang="ts">
import { withBase } from "vitepress";

const links = [
  {
    title: "Getting Started",
    text: "Install the package, add your test keys and create your first payment.",
    link: "/guide/getting-started",
  },
  {
    title: "Key Concepts",
    text: "Payment intents, checkout sessions, webhooks and the other terms the guides use.",
    link: "/guide/concepts",
  },
  {
    title: "Demo Application",
    text: "A Laravel app with a page for each feature that runs on your test keys.",
    link: "/guide/demo-application",
  },
  {
    title: "API Reference",
    text: "Every resource method, its parameters and the object it returns.",
    link: "/api/",
  },
];
</script>

<template>
  <section class="home-row">
    <div class="home-cell head">
      <h2 class="home-heading">Next steps</h2>
    </div>

    <ul class="home-cols four links">
      <li v-for="item in links" :key="item.title" class="home-cell">
        <a :href="withBase(item.link)">
          <span class="link-title">{{ item.title }}</span>
          <span class="link-text">{{ item.text }}</span>
        </a>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.head {
  padding-bottom: 32px;
}

.links {
  border-top: 1px solid var(--home-line);
}

.links .home-cell {
  padding: 0;
}

.links a {
  display: block;
  height: 100%;
  padding: 28px 24px 32px;
  text-decoration: none;
  transition: background-color 150ms ease;
}

@media (hover: hover) and (pointer: fine) {
  .links a:hover {
    background: var(--vp-c-bg-soft);
  }
}

.links a:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: -2px;
}

.link-title {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 17px;
  font-weight: 500;
  line-height: 26px;
  letter-spacing: -0.01em;
  color: var(--vp-c-text-1);
}

.link-title::after {
  content: "";
  width: 14px;
  height: 14px;
  background: var(--vp-c-brand-1);
  -webkit-mask: var(--home-icon-arrow) center / contain no-repeat;
  mask: var(--home-icon-arrow) center / contain no-repeat;
}

.link-text {
  display: block;
  margin-top: 6px;
  font-size: 15px;
  line-height: 24px;
  color: var(--vp-c-text-2);
}

@media (min-width: 640px) {
  .links a {
    padding: 32px 48px 40px;
  }
}

@media (min-width: 960px) {
  .links a {
    padding: 32px 32px 40px;
  }

  .links .home-cell:first-child a {
    padding-left: 48px;
  }
}
</style>
