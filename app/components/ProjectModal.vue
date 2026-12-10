<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from "vue";
import { useSmoothScroll } from "../composables/useSmoothScroll";
import type { Project } from "../types/project";

const props = defineProps<{
  projects: Project[];
  activeIndex: number;
  origin: HTMLElement | null;
}>();

const emit = defineEmits<{
  close: [];
  navigate: [index: number];
}>();

const project = computed(() => props.projects[props.activeIndex] as Project);
const nextIndex = computed(() => (props.activeIndex + 1) % props.projects.length);
const nextProject = computed(() => props.projects[nextIndex.value] as Project);
const prevIndex = computed(
  () => (props.activeIndex - 1 + props.projects.length) % props.projects.length
);
const prevProject = computed(() => props.projects[prevIndex.value] as Project);

const modalEl = ref<HTMLElement | null>(null);
const panelEl = ref<HTMLElement | null>(null);
const backdropEl = ref<HTMLElement | null>(null);
const closeBtn = ref<HTMLButtonElement | null>(null);
const shotsEl = ref<HTMLElement | null>(null);
const prevEl = ref<HTMLButtonElement | null>(null);
const nextEl = ref<HTMLButtonElement | null>(null);

// Smooth + endless scrolling for the screenshots column.
// ease: lower = floatier (0.06 - 0.15), speed: how far each wheel tick goes.
// listenOn: the whole modal, so the wheel scrolls the gallery from anywhere.
const smooth = useSmoothScroll(shotsEl, {
  ease: 0.1,
  speed: 1,
  loopGroups: ".modal-shots-group",
  listenOn: modalEl,
});

let gsapLib: typeof import("gsap").default | undefined;
let closing = false;
let navigating = false;
let previousBodyOverflow = "";
let previousHtmlOverflow = "";

const reduceMotion = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function insetFromCard(
  panel: HTMLElement,
  card: HTMLElement,
  radius: number
) {
  const p = panel.getBoundingClientRect();
  const r = card.getBoundingClientRect();

  return (
    `inset(${r.top - p.top}px ${p.right - r.right}px ` +
    `${p.bottom - r.bottom}px ${r.left - p.left}px round ${radius}px)`
  );
}

/* ------------------------------------------------------------------
   PREVIOUS / NEXT PROJECT
   direction = 1 (next): the panel slides out to the left, the content is
   swapped, and the new panel slides in from the right.
   direction = -1 (previous): the same, mirrored.
------------------------------------------------------------------- */

async function go(direction: 1 | -1) {
  if (navigating || closing || props.projects.length < 2) return;
  navigating = true;

  const total = props.projects.length;
  const target = (props.activeIndex + direction + total) % total;
  const panel = panelEl.value;
  const bars = [prevEl.value, nextEl.value].filter(
    (el): el is HTMLButtonElement => el !== null
  );

  // No animation available: just swap.
  if (!gsapLib || reduceMotion() || !panel) {
    emit("navigate", target);
    await nextTick();
    smooth.reset();
    navigating = false;
    return;
  }

  const distance = window.innerWidth;

  gsapLib.to(bars, { opacity: 0, duration: 0.25 });
  await gsapLib.to(panel, {
    x: -direction * distance,
    duration: 0.55,
    ease: "power3.in",
  });

  emit("navigate", target);
  await nextTick();
  if (!panelEl.value) return; // closed while sliding

  smooth.reset(); // new project starts at the top of its gallery

  gsapLib.set(panel, { x: direction * distance });
  gsapLib.to(bars, { opacity: 1, duration: 0.4, delay: 0.3 });
  await gsapLib.to(panel, { x: 0, duration: 0.75, ease: "power3.out" });

  navigating = false;
}

function close() {
  if (closing) return;
  closing = true;

  const finish = () => {
    props.origin?.focus({ preventScroll: true });
    emit("close");
  };

  const modal = modalEl.value;
  const panel = panelEl.value;
  const backdrop = backdropEl.value;
  const origin = props.origin;

  if (!gsapLib || reduceMotion() || !modal || !panel || !backdrop || !origin) {
    finish();
    return;
  }

  // If a slide was in progress, bring the panel back before shrinking it.
  gsapLib.killTweensOf(panel);
  gsapLib.set(panel, { x: 0 });

  gsapLib
    .timeline({ onComplete: finish })
    .to(
      modal.querySelectorAll("[data-reveal]"),
      { opacity: 0, duration: 0.2 },
      0
    )
    .to(
      panel,
      {
        clipPath: insetFromCard(panel, origin, 22),
        duration: 0.65,
        ease: "power3.inOut",
      },
      0.05
    )
    .to(backdrop, { opacity: 0, duration: 0.4 }, 0.3);
}

// Escape closes, arrows switch project, Tab stays inside the modal.
function onKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") {
    close();
    return;
  }

  if (event.key === "ArrowRight") {
    go(1);
    return;
  }

  if (event.key === "ArrowLeft") {
    go(-1);
    return;
  }

  if (event.key !== "Tab" || !modalEl.value) return;

  const focusable = modalEl.value.querySelectorAll<HTMLElement>(
    'a[href], button:not([disabled]), [tabindex="0"]'
  );

  if (!focusable.length) return;

  const first = focusable.item(0);
  const last = focusable.item(focusable.length - 1);

  if (!first || !last) return;

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

onMounted(async () => {
  window.addEventListener("keydown", onKeydown);

  // Save the existing overflow values so they can be restored correctly.
  previousBodyOverflow = document.body.style.overflow;
  previousHtmlOverflow = document.documentElement.style.overflow;

  document.body.style.overflow = "hidden";
  document.documentElement.style.overflow = "hidden";

  closeBtn.value?.focus({ preventScroll: true });

  if (reduceMotion()) return;

  const { default: gsap } = await import("gsap");
  gsapLib = gsap;

  const modal = modalEl.value;
  const panel = panelEl.value;
  const backdrop = backdropEl.value;

  if (!modal || !panel || !backdrop || !props.origin) return;

  gsap.fromTo(
    panel,
    { clipPath: insetFromCard(panel, props.origin, 22) },
    {
      clipPath: "inset(0px 0px 0px 0px round 28px)",
      duration: 0.85,
      ease: "power3.inOut",
      onComplete: () => {
        gsap.set(panel, { clearProps: "clipPath" });
      },
    }
  );

  gsap.fromTo(backdrop, { opacity: 0 }, { opacity: 1, duration: 0.45 });

  // Includes the two side bars (they have data-reveal too).
  gsap.fromTo(
    modal.querySelectorAll("[data-reveal]"),
    { opacity: 0, y: 24 },
    {
      opacity: 1,
      y: 0,
      duration: 0.6,
      delay: 0.5,
      stagger: 0.08,
      ease: "power2.out",
    }
  );
});

onUnmounted(() => {
  window.removeEventListener("keydown", onKeydown);

  document.body.style.overflow = previousBodyOverflow;
  document.documentElement.style.overflow = previousHtmlOverflow;
});
</script>

<template>
  <Teleport to="body">
    <div
      ref="modalEl"
      class="project-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-modal-title"
    >
      <div ref="backdropEl" class="modal-backdrop" @click="close"></div>

      <div class="modal-stage">
        <!-- Gray bar on the left: previous project (no text) -->
        <button
          v-if="projects.length > 1"
          ref="prevEl"
          type="button"
          class="modal-bar"
          :aria-label="`Previous project: ${prevProject.title}`"
          data-reveal
          @click="go(-1)"
        ></button>

        <div ref="panelEl" class="modal-panel">
          <button
            ref="closeBtn"
            type="button"
            class="modal-close"
            aria-label="Close project details"
            @click="close"
          >
            ✕
          </button>

          <div class="modal-info">
            <h3 id="project-modal-title" data-reveal>
              {{ project.title }}
            </h3>

            <p class="modal-description" data-reveal>
              {{ project.description }}
            </p>

            <div class="modal-meta" data-reveal>
              <a
                v-if="project.link"
                class="modal-link"
                :href="project.link"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="`Visit ${project.title}`"
              >
                ↗
              </a>

              <span v-if="project.year" class="modal-pill">
                {{ project.year }}
              </span>

              <span
                v-for="tech in project.stack"
                :key="tech"
                class="modal-pill"
              >
                {{ tech }}
              </span>
            </div>
          </div>

          <!-- Infinite screenshot gallery -->
          <div
            ref="shotsEl"
            class="modal-shots"
            tabindex="0"
            aria-label="Project screenshots"
            data-reveal
          >
            <div class="modal-shots-track">
              <!-- Original screenshots -->
              <div class="modal-shots-group">
                <template v-if="project.shots?.length">
                  <figure
                    v-for="(shot, index) in project.shots"
                    :key="`original-${shot}-${index}`"
                    class="shot"
                  >
                    <img
                      :src="shot"
                      :alt="`${project.title} screenshot ${index + 1}`"
                      loading="lazy"
                    />
                  </figure>
                </template>

                <template v-else>
                  <figure
                    v-for="n in 3"
                    :key="`placeholder-${n}`"
                    class="shot shot--placeholder"
                    :style="{ '--tone': project.tone }"
                    aria-hidden="true"
                  >
                    <span>{{ project.title }}</span>
                  </figure>
                </template>
              </div>

              <!-- Exact duplicate: makes the loop seamless -->
              <div class="modal-shots-group" aria-hidden="true">
                <template v-if="project.shots?.length">
                  <figure
                    v-for="(shot, index) in project.shots"
                    :key="`duplicate-${shot}-${index}`"
                    class="shot"
                  >
                    <img :src="shot" alt="" loading="lazy" />
                  </figure>
                </template>

                <template v-else>
                  <figure
                    v-for="n in 3"
                    :key="`duplicate-placeholder-${n}`"
                    class="shot shot--placeholder"
                    :style="{ '--tone': project.tone }"
                  >
                    <span>{{ project.title }}</span>
                  </figure>
                </template>
              </div>
            </div>
          </div>
        </div>

        <!-- Gray bar on the right: next project (no text) -->
        <button
          v-if="projects.length > 1"
          ref="nextEl"
          type="button"
          class="modal-bar"
          :aria-label="`Next project: ${nextProject.title}`"
          data-reveal
          @click="go(1)"
        ></button>
      </div>
    </div>
  </Teleport>
</template>