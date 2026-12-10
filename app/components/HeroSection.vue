
<script setup>
import { ref } from 'vue'

const audioPlayer = ref(null)
const isPlaying = ref(false)

async function toggleMusic() {
  const audio = audioPlayer.value
  if (!audio) return

  if (audio.paused) {
    try {
      await audio.play()
    } catch (error) {
      console.error('Unable to play audio:', error)
    }
  } else {
    audio.pause()
  }
}
</script>

<template>
  <main class="hero-scene">

    <!-- Background -->
    <div class="hero-background"></div>

    <!-- Navigation -->
    <nav class="hero-nav">
      <a href="#" class="brand">BM<span>.</span></a>

      <div class="nav-columns">
        <div class="nav-column">
          <a href="#">HOME</a>
          <a href="#about">ABOUT</a>
          <a href="#services">SERVICES</a>
          <a href="#work">WORK</a>
          <a href="#blog">BLOG</a>
          <a href="#contact">CONTACT US</a>
        </div>

        <div class="nav-column">
          <a href="#" target="_blank" rel="noreferrer">TIKTOK</a>
          <a href="#" target="_blank" rel="noreferrer">INSTAGRAM</a>
          <a href="#" target="_blank" rel="noreferrer">BEHANCE</a>
        </div>
      </div>
    </nav>

    <!-- Introduction -->
    <p class="hero-intro">
      I create digital experiences that aren't
      just seen — they're felt. From the first
      impression to the smallest interaction,
      I focus on making every experience
      clear, immersive, and memorable.
    </p>

    <!-- Infinite Typography -->
    <div class="hero-title">
      <span>
        keep your friends and enemies rich and find out which is which
      </span>
    </div>

    <!-- Portrait -->
    <div class="hero-portrait">
      <img
        src="/images/portrait.png"
        alt="Portrait of the portfolio owner"
      />
    </div>

    <!-- Bottom portrait shadow -->
    <div class="portrait-shadow"></div>

    <!-- Professional Roles -->
    <div class="hero-roles">
      <span>SOFTWARE ENGINEER</span>
      <span>UI/UX DESIGNER</span>
      <span>FULL-STACK DEVELOPER</span>
    </div>

    <!-- Contact Card -->
    <a href="#contact" class="connect-card">
      <span class="connect-indicator"></span>

      <span class="connect-copy">
        <small>AVAILABLE FOR WORK</small>
        <strong>Let's Connect ↗</strong>
      </span>
    </a>

    <!-- Bottom Bar -->
    <footer class="hero-bottom">

      <!-- Music Player -->
      <div class="music-player">

        <audio
          ref="audioPlayer"
          src="/music/background.mp3"
          loop
          @play="isPlaying = true"
          @pause="isPlaying = false"
          @ended="isPlaying = false"
        ></audio>

        <button
          class="music-toggle"
          @click="toggleMusic"
          :aria-label="isPlaying ? 'Pause music' : 'Play music'"
        >
          <span v-if="!isPlaying" class="play-icon">▶</span>
          <span v-else class="pause-icon">Ⅱ</span>
        </button>

        <button
          type="button"
          class="status-bars"
          :class="{ playing: isPlaying }"
          @click="toggleMusic"
          :aria-label="isPlaying ? 'Pause music' : 'Play music'"
        >
          <span
            v-for="n in 28"
            :key="n"
            aria-hidden="true"
          ></span>
        </button>

        <span class="music-label">
          {{ isPlaying ? 'NOW PLAYING' : 'PLAY MUSIC' }}
        </span>

      </div>

      <!-- Features -->
      <div class="hero-features">
        <span class="plus">+</span>
        <span>TENSION</span>
        <span class="plus">+</span>
        <span>IMMERSION</span>
        <span class="plus">+</span>
        <span>IMPACT</span>
        <span class="plus">+</span>
      </div>

    </footer>

  </main>
</template>

<style>
/* ========================================
   BASE
======================================== */

.hero-scene {
  --red: #ed0000;
  --deep-red: #690000;
  --black: #030303;

  position: relative;
  isolation: isolate;

  width: 100%;
  min-height: 100vh;
  min-height: 100svh;

  overflow: hidden;

  color: #fff;
  background: #030303;

  font-family: Arial, Helvetica, sans-serif;
}

/* ========================================
   BACKGROUND
   DARK LEFT / BRIGHT RIGHT
======================================== */

.hero-background {
  position: absolute;
  inset: 0;
  z-index: -1;

  background:
    radial-gradient(
      ellipse at 75% 35%,
      rgba(255, 0, 0, 0.65),
      transparent 55%
    ),
    linear-gradient(
      90deg,
      #080000 0%,
      #240000 22%,
      #690000 48%,
      #c00000 76%,
      #ed0000 100%
    );
}

/* ========================================
   NAVIGATION
======================================== */

.hero-nav {
  position: absolute;
  top: 30px;
  left: 3%;
  right: 13%;

  z-index: 8;

  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.brand {
  color: #fff;
  font-size: 25px;
  font-weight: 800;
  letter-spacing: -2px;
  text-decoration: none;
}

.brand span {
  color: var(--red);
}

.nav-columns {
  display: flex;
  gap: clamp(40px, 7vw, 110px);
}

.nav-column {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.nav-column a {
  color: #fff;
  font-size: 14px;
  line-height: 1.25;
  text-decoration: none;
  transition: opacity 0.2s ease;
}

.nav-column a:hover {
  opacity: 0.55;
}

/* ========================================
   INTRODUCTION
======================================== */

.hero-intro {
  position: absolute;
  top: 20%;
  left: 3%;

  z-index: 5;

  width: min(280px, 25vw);
  margin: 0;

  color: rgba(255, 255, 255, 0.95);

  font-size: 15px;
  line-height: 1.25;
}

/* ========================================
   INFINITE TYPOGRAPHY
======================================== */

.hero-title {
  position: absolute;

  top: 48%;
  left: 0;

  z-index: 1;

  width: 100%;
  overflow: hidden;

  transform: translateY(-50%);

  pointer-events: none;
  white-space: nowrap;
}

.hero-title span {
  display: inline-block;
  width: max-content;

  color: #fff;

  font-size: clamp(110px, 15.5vw, 265px);
  font-weight: 400;

  letter-spacing: -0.065em;
  line-height: 0.9;

  animation: infiniteTextMove 25s linear infinite;

  will-change: transform;
}

@keyframes infiniteTextMove {
  from {
    transform: translateX(-100%);
  }

  to {
    transform: translateX(100vw);
  }
}

/* ========================================
   PORTRAIT
======================================== */

.hero-portrait {
  position: absolute;

  left: 50%;
  bottom: -5%;

  z-index: 2;

  width: min(76vw, 1000px);
  height: 112%;

  transform: translateX(-50%);

  display: flex;
  align-items: flex-end;
  justify-content: center;

  pointer-events: none;
}

.hero-portrait img {
  position: relative;

  display: block;

  width: 100%;
  height: 90%;

  object-fit: contain;
  object-position: center bottom;

  transform: scale(1.16);
  transform-origin: center bottom;

  /*
    Fade the lower portrait into the shadow.
    The face remains completely visible.
  */

  -webkit-mask-image: linear-gradient(
    to bottom,
    #000 0%,
    #000 78%,
    rgba(0, 0, 0, 0.9) 87%,
    rgba(0, 0, 0, 0.45) 95%,
    transparent 100%
  );

  mask-image: linear-gradient(
    to bottom,
    #000 0%,
    #000 78%,
    rgba(0, 0, 0, 0.9) 87%,
    rgba(0, 0, 0, 0.45) 95%,
    transparent 100%
  );
}

/* ========================================
   PORTRAIT SHADOW
   SPREADS FROM THE BOTTOM TO BOTH SIDES
======================================== */

.portrait-shadow {
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;

  width: 100%;
  height: 54%;

  z-index: 3;
  pointer-events: none;

  background:
    /* Soft shadow spreading horizontally */
    radial-gradient(
      ellipse 100% 110% at 50% 100%,
      rgba(0, 0, 0, 0.98) 0%,
      rgba(0, 0, 0, 0.85) 30%,
      rgba(0, 0, 0, 0.55) 55%,
      rgba(0, 0, 0, 0.20) 78%,
      transparent 100%
    ),

    /* Smooth upward fade */
    linear-gradient(
      to top,
      #000 0%,
      rgba(0, 0, 0, 0.90) 12%,
      rgba(0, 0, 0, 0.60) 30%,
      rgba(0, 0, 0, 0.25) 58%,
      transparent 100%
    );

  filter: blur(8px);
  transform: scaleX(1.08);
  transform-origin: bottom center;
}
/* ========================================
   PROFESSIONAL ROLES
======================================== */

.hero-roles {
  position: absolute;

  right: 3%;
  bottom: 28%;

  z-index: 6;

  display: flex;
  flex-direction: column;
  align-items: flex-end;

  gap: 5px;

  color: #fff;

  font-size: 14px;
  text-align: right;
}

/* ========================================
   CONTACT CARD
======================================== */

.connect-card {
  position: absolute;

  right: 3%;
  bottom: 15%;

  z-index: 8;

  display: flex;
  align-items: center;
  gap: 12px;

  padding: 10px 13px;

  border: 1px solid rgba(255, 255, 255, 0.35);

  color: #fff;
  background: rgba(0, 0, 0, 0.55);

  backdrop-filter: blur(8px);

  text-decoration: none;

  transition: background 0.2s ease;
}

.connect-card:hover {
  background: rgba(70, 0, 0, 0.75);
}

.connect-indicator {
  width: 8px;
  height: 8px;

  flex: 0 0 8px;

  border-radius: 50%;

  background: #ff1616;

  box-shadow: 0 0 12px rgba(255, 0, 0, 0.65);
}

.connect-copy {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.connect-copy small {
  font-size: 10px;
  font-weight: 600;
}

.connect-copy strong {
  font-size: 14px;
  font-weight: 500;
}

/* ========================================
   BOTTOM BAR
======================================== */

.hero-bottom {
  position: absolute;

  right: 0;
  bottom: 0;
  left: 0;

  z-index: 7;

  padding: 20px 3% 25px;

  background: linear-gradient(
    to bottom,
    transparent 0%,
    rgba(0, 0, 0, 0.45) 35%,
    rgba(0, 0, 0, 0.9) 80%,
    #000 100%
  );
}

/* ========================================
   MUSIC PLAYER
======================================== */

.music-player {
  position: absolute;

  left: 3%;
  bottom: 12%;

  z-index: 10;

  display: flex;
  align-items: center;
  gap: 10px;
}

.music-toggle {
  display: flex;
  align-items: center;
  justify-content: center;

  width: 27px;
  height: 27px;

  padding: 0;

  color: #ff1717;

  background: transparent;
  border: 1px solid rgba(255, 30, 30, 0.5);

  border-radius: 50%;

  cursor: pointer;

  transition: all 0.2s ease;
}

.music-toggle:hover {
  color: #fff;
  background: #ed1717;

  box-shadow: 0 0 15px rgba(255, 0, 0, 0.4);
}

.play-icon {
  margin-left: 2px;
  font-size: 10px;
}

.pause-icon {
  font-size: 13px;
  font-weight: bold;
}

/* ========================================
   WAVEFORM
======================================== */

.status-bars {
  display: flex;
  align-items: center;
  justify-content: center;

  gap: 3px;

  width: 145px;
  height: 24px;

  padding: 0;
  margin: 0;

  overflow: hidden;

  border: 0;
  background: transparent;

  cursor: pointer;
}

.status-bars span {
  display: block;

  flex: 1;
  min-width: 2px;

  height: 3px;

  border-radius: 2px;

  background: #ed1717;

  opacity: 0.75;

  transform-origin: center;

  transition: height 0.2s ease;
}

.status-bars:focus-visible {
  outline: 1px solid red;
  outline-offset: 4px;
}

.status-bars.playing span {
  animation: musicWave 0.7s ease-in-out infinite alternate;
}

.status-bars.playing span:nth-child(3n) {
  animation-delay: 0.2s;
}

.status-bars.playing span:nth-child(3n + 1) {
  animation-delay: 0.4s;
}

.status-bars.playing span:nth-child(4n) {
  animation-duration: 0.45s;
}

@keyframes musicWave {
  from {
    height: 3px;
    opacity: 0.55;
  }

  to {
    height: 19px;
    opacity: 1;
  }
}

.music-label {
  color: rgba(255, 255, 255, 0.7);

  font-size: 9px;
  letter-spacing: 1.5px;

  white-space: nowrap;
}

/* ========================================
   FEATURES
======================================== */

.hero-features {
  display: flex;
  align-items: center;
  justify-content: space-between;

  gap: 20px;

  color: #fff;

  font-size: 14px;
  font-weight: 600;
}

.hero-features .plus {
  font-size: 29px;
  font-weight: 300;
}

/* ========================================
   TABLET
======================================== */

@media (max-width: 900px) {

  .hero-nav {
    right: 4%;
  }

  .hero-intro {
    width: 230px;
    font-size: 13px;
  }

  .hero-portrait {
    width: 88vw;
    height: 100%;
  }

  .hero-roles {
    right: 3%;
    bottom: 25%;
    font-size: 11px;
  }

  .hero-title span {
    font-size: 17vw;
  }

  .hero-features {
    font-size: 11px;
  }
}

/* ========================================
   MOBILE
======================================== */

@media (max-width: 600px) {

  .hero-scene {
    min-height: 650px;
  }

  .hero-nav {
    top: 22px;
    left: 5%;
    right: 5%;
  }

  .brand {
    font-size: 21px;
  }

  .nav-columns {
    gap: 17px;
  }

  .nav-column a {
    font-size: 10px;
  }

  .hero-intro {
    top: 16%;
    left: 5%;

    width: 220px;
    max-width: 68%;

    font-size: 12px;
  }

  .hero-title {
    top: 49%;
  }

  .hero-title span {
    font-size: 23vw;
  }

  .hero-portrait {
    left: 50%;
    bottom: 5%;

    width: 125vw;
    height: 83%;
  }

  .hero-portrait img {
    transform: scale(1.12);
  }

  .portrait-shadow {
    height: 38%;

    background:
      radial-gradient(
        ellipse 110% 110% at 50% 100%,
        rgba(0, 0, 0, 0.98) 0%,
        rgba(0, 0, 0, 0.75) 45%,
        rgba(0, 0, 0, 0.25) 75%,
        transparent 100%
      ),
      linear-gradient(
        to top,
        #000 0%,
        rgba(0, 0, 0, 0.8) 25%,
        rgba(0, 0, 0, 0.3) 65%,
        transparent 100%
      );

    filter: blur(6px);
  }
  .hero-roles {
    right: 5%;
    bottom: 22%;

    font-size: 9px;
    gap: 4px;
  }

  .connect-card {
    right: 5%;
    bottom: 12%;

    padding: 7px 9px;
  }

  .connect-copy small {
    font-size: 8px;
  }

  .connect-copy strong {
    font-size: 11px;
  }

  .hero-bottom {
    padding: 15px 5% 20px;
  }

  .music-player {
    left: 5%;
    bottom: 14%;
    gap: 7px;
  }

  .status-bars {
    width: 90px;
  }

  .music-label {
    font-size: 8px;
  }

  .status-bars {
    margin-bottom: 0;
  }

  .hero-features {
    gap: 7px;
    font-size: 9px;
  }

  .hero-features .plus {
    font-size: 18px;
  }
}

/* ========================================
   REDUCED MOTION
======================================== */

@media (prefers-reduced-motion: reduce) {

  .hero-title span {
    animation: none;
  }

  .status-bars.playing span {
    animation: none;
    height: 3px;
  }
}
</style>
