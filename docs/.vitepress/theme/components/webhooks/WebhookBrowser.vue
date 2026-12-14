<script setup lang="ts">
import { useRouter } from "vitepress";
import { onMounted, onUnmounted, ref } from "vue";
import { eventGroups, eventId } from "./events";

const router = useRouter();
const root = ref<HTMLElement>();
const types = eventGroups.flatMap(({ events }) => events);
const selected = ref(types[0]);

/** Only what follows the dot, unless the event is about something else than its group. */
function shortName(type: string, first: string) {
  const [resource, change] = type.split(".");

  return first.startsWith(`${resource}.`) ? change : type;
}

/** Two frames, so that this runs after VitePress's own scroll to the #hash. */
function scrollToTop() {
  requestAnimationFrame(() =>
    requestAnimationFrame(() => root.value?.scrollIntoView()),
  );
}

function select(type: string) {
  selected.value = type;
  history.replaceState(history.state, "", `#${eventId(type)}`);

  if (root.value && root.value.getBoundingClientRect().top < 0) {
    scrollToTop();
  }
}

function followHash() {
  const id = window.location.hash.slice(1);
  const type =
    types.find((type) => eventId(type) === id) ??
    eventGroups.find((group) => group.id === id)?.events[0];

  if (type) {
    selected.value = type;
    scrollToTop();
  }
}

onMounted(() => {
  followHash();
  window.addEventListener("hashchange", followHash);
  router.onAfterRouteChange = followHash;
});

onUnmounted(() => {
  window.removeEventListener("hashchange", followHash);
  router.onAfterRouteChange = undefined;
});
</script>

<template>
  <div ref="root" class="events">
    <label class="picker">
      <span>Event</span>
      <select
        :value="selected"
        @change="select(($event.target as HTMLSelectElement).value)"
      >
        <optgroup
          v-for="group in eventGroups"
          :key="group.id"
          :label="group.name"
        >
          <option v-for="type in group.events" :key="type" :value="type">
            {{ type }}
          </option>
        </optgroup>
      </select>
    </label>

    <!-- vp-raw: VitePress leaves the clicks on these links to select() -->
    <nav class="list vp-raw" aria-label="Webhook events">
      <div v-for="group in eventGroups" :key="group.id">
        <p :id="group.id" class="group">{{ group.name }}</p>
        <a
          v-for="type in group.events"
          :key="type"
          :href="`#${eventId(type)}`"
          :aria-label="type"
          :aria-current="type === selected ? 'true' : undefined"
          @click.prevent="select(type)"
          >{{ shortName(type, group.events[0]) }}</a
        >
      </div>
    </nav>

    <div class="content">
      <section v-for="type in types" :key="type" :hidden="type !== selected">
        <slot :name="eventId(type)" />
      </section>
    </div>
  </div>
</template>

<style scoped>
.events {
  margin-top: 32px;
  scroll-margin-top: calc(var(--vp-nav-height) + 72px);
}

.picker {
  display: grid;
  gap: 6px;
  font-size: 13px;
  color: var(--vp-c-text-2);
}

.picker select {
  width: 100%;
  height: 44px;
  padding: 0 36px 0 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  appearance: none;
  background: var(--vp-c-bg)
    url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%238b8b94' stroke-width='2' stroke-linecap='round' stroke-linejoin='round' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E")
    no-repeat right 12px center;
  font-family: var(--vp-font-family-mono);
  /* 16px keeps iOS from zooming in */
  font-size: 16px;
  text-overflow: ellipsis;
  color: var(--vp-c-text-1);
}

.list {
  display: none;
}

.content section[hidden] {
  display: none;
}

.content :deep(h2) {
  margin: 24px 0 12px;
  padding: 0;
  border: 0;
  font-family: var(--vp-font-family-mono);
  font-size: 18px;
  font-weight: 600;
  letter-spacing: 0;
  line-height: 28px;
  overflow-wrap: anywhere;
}

.picker select:focus-visible,
.list a:focus-visible {
  outline: 2px solid var(--vp-c-brand-1);
  outline-offset: 2px;
}

@media (min-width: 960px) {
  .events {
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr);
    gap: 40px;
    padding-top: 24px;
    border-top: 1px solid var(--vp-c-divider);
    scroll-margin-top: calc(var(--vp-nav-height) + 16px);
  }

  .picker {
    display: none;
  }

  .list {
    position: sticky;
    top: calc(var(--vp-nav-height) + 24px);
    display: grid;
    gap: 16px;
    align-self: start;
    max-height: calc(100vh - var(--vp-nav-height) - 48px);
    overflow-y: auto;
  }

  .group {
    margin: 0 0 4px;
    font-size: 13px;
    font-weight: 600;
    line-height: 20px;
    color: var(--vp-c-text-1);
  }

  .list a {
    display: block;
    padding: 3px 12px;
    border-left: 1px solid var(--vp-c-divider);
    font-size: 13px;
    line-height: 20px;
    text-decoration: none;
    overflow-wrap: anywhere;
    color: var(--vp-c-text-2);
  }

  .list a[aria-current] {
    border-left-color: var(--vp-c-brand-1);
    font-weight: 500;
    color: var(--vp-c-brand-1);
  }

  .content :deep(h2) {
    margin-top: 0;
  }

  /* A long payload scrolls on its own, so the next section stays close */
  .content :deep(.language-json pre) {
    max-height: 520px;
    overflow: auto;
  }
}

@media (hover: hover) and (pointer: fine) {
  .list a:not([aria-current]):hover {
    color: var(--vp-c-text-1);
  }
}
</style>
