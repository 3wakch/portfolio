<script setup lang="ts">
import { onMounted, ref } from "vue";
import HeroSection from "../components/HeroSection.vue";
import AboutSection from "../components/AboutSection.vue";
import SiteFooter from "../components/SiteFooter.vue";
import SkillsOrbit from "../components/SkillsOrbit.vue";
import { projects } from "../data/projects";
import Test from "~/components/Test.vue";

const isLoading = ref(true);
const loaderPixels = Array.from({ length: 24 * 14 }, (_, index) => index);

function loaderPixelColor(index: number) {
  const columns = 24;
  const column = index % columns;
  const row = Math.floor(index / columns);
  const edge = 4 + Math.floor((Math.sin(row * 12.9898) + 1) * 3);
  const noise = (row * 17 + column * 31 + row * column * 7) % 19;

  return column < edge || (column < 15 && noise < 2) ? "#ff1a2d" : "#050505";
}

onMounted(async () => {
  const minimumShowTime = new Promise((resolve) => window.setTimeout(resolve, 450));
  const heroImage = document.querySelector<HTMLImageElement>(".hero-portrait img");
  const heroImageReady = heroImage?.decode().catch(() => undefined) ?? Promise.resolve();
  const fontsReady = document.fonts?.ready ?? Promise.resolve();
  const safetyTimeout = new Promise((resolve) => window.setTimeout(resolve, 1600));

  await Promise.race([Promise.all([minimumShowTime, heroImageReady, fontsReady]), safetyTimeout]);

  try {
    const { gsap } = await import("gsap");
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      isLoading.value = false;
      return;
    }

    gsap.to(".loader-copy", { autoAlpha: 0, duration: 0.18, ease: "power1.out" });
    gsap.to(".loader-pixel", {
      autoAlpha: 0,
      duration: 0.32,
      stagger: { each: 0.0015, from: "random" },
      ease: "power1.in",
      delay: 0.16,
      onComplete: () => {
        isLoading.value = false;
      },
    });
  } catch (error) {
    console.error("Portfolio: failed to finish the loading transition", error);
    isLoading.value = false;
  }
});

</script>

<template>
  <main :inert="isLoading">
    <div v-if="isLoading" class="page-loader" role="status" aria-live="polite">
      <div class="loader-pixels" aria-hidden="true">
        <span
          v-for="pixel in loaderPixels"
          :key="pixel"
          class="loader-pixel"
          :style="{ backgroundColor: loaderPixelColor(pixel) }"
        />
      </div>
      <div class="loader-copy">
        <span class="loader-brand">BM<span>.</span></span>
        <span class="loader-label">PREPARING THE EXPERIENCE</span>
        <span class="loader-line" aria-hidden="true"><i /></span>
      </div>
    </div>

    <section class="scene">
      <HeroSection />
    </section>
    <Test :projects="projects" />
    <SkillsOrbit />
    
    <AboutSection />
    <SiteFooter />

  </main>
</template>

<style scoped>
.page-loader {
  position: fixed;
  z-index: 1000;
  inset: 0;
  overflow: hidden;
  pointer-events: all;
}

.loader-pixels {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(24, minmax(0, 1fr));
  grid-template-rows: repeat(14, minmax(0, 1fr));
}

.loader-pixel {
  display: block;
  will-change: opacity;
}

.loader-copy {
  position: absolute;
  z-index: 1;
  top: 50%;
  left: 50%;
  display: grid;
  justify-items: start;
  gap: 14px;
  width: min(290px, calc(100vw - 48px));
  padding: 20px;
  color: #ff1a2d;
  background: #050505;
  transform: translate(-50%, -50%);
}

.loader-brand {
  font-family: Arial, Helvetica, sans-serif;
  font-size: 64px;
  font-weight: 800;
  letter-spacing: -7px;
  line-height: 0.9;
}

.loader-brand span {
  color: #ff1a2d;
}

.loader-label {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 2px;
}

.loader-line {
  display: block;
  width: 100%;
  height: 2px;
  overflow: hidden;
  background: rgb(255 26 45 / 20%);
}

.loader-line i {
  display: block;
  width: 35%;
  height: 100%;
  background: #ff1a2d;
  animation: loader-progress 1s ease-in-out infinite alternate;
}

@keyframes loader-progress {
  from { transform: translateX(0); }
  to { transform: translateX(185%); }
}

@media (prefers-reduced-motion: reduce) {
  .loader-line i { animation: none; }
}
</style>
