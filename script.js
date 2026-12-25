const STORAGE_KEY = "fran-navidad-v1";
// Para usar una pista propia, guardala en assets/audio/ y escribe aquí su ruta relativa.
const AUDIO_SOURCE = "";
const PHOTO_URLS = new Map();
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const toast = document.getElementById("toast");
const memoryTrack = document.getElementById("memoryTrack");
const soundToggle = document.getElementById("soundToggle");
const soundLabel = document.getElementById("soundLabel");
const ambientTrack = document.getElementById("ambientTrack");
let toastTimer = 0;
let soundContext = null;
let soundOscillators = [];
let soundTimer = 0;
let snowFrame = 0;
let snowFlakes = [];
let previousSnowTime = 0;
let storageWarningShown = false;

function setupMidnightLock() {
  const lock = document.getElementById("midnightLock");
  const hours = document.getElementById("countHours");
  const minutes = document.getElementById("countMinutes");
  const seconds = document.getElementById("countSeconds");
  const now = new Date();

  if (now.getHours() === 0) {
    unlockMidnightLock(lock);
    return;
  }

  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  let countdownTimer = 0;

  function updateCountdown() {
    const remaining = midnight.getTime() - Date.now();
    if (remaining <= 0) {
      window.clearInterval(countdownTimer);
      unlockMidnightLock(lock);
      return;
    }

    const totalSeconds = Math.ceil(remaining / 1000);
    hours.textContent = String(Math.floor(totalSeconds / 3600)).padStart(2, "0");
    minutes.textContent = String(Math.floor((totalSeconds % 3600) / 60)).padStart(2, "0");
    seconds.textContent = String(totalSeconds % 60).padStart(2, "0");
  }

  updateCountdown();
  countdownTimer = window.setInterval(updateCountdown, 1000);
  lock.focus({ preventScroll: true });
}

function unlockMidnightLock(lock) {
  lock.hidden = true;
  lock.setAttribute("aria-hidden", "true");
  document.body.classList.remove("is-locking");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("is-visible");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-visible"), 3000);
}

function loadSavedText() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    return saved && typeof saved === "object" && saved.text && typeof saved.text === "object"
      ? saved.text
      : {};
  } catch (error) {
    console.warn("No se pudieron leer los textos guardados.", error);
    showToast("No se pudieron leer los textos guardados; puedes escribirlos igualmente.");
    return {};
  }
}

function saveText(key, value) {
  const savedText = {};
  document.querySelectorAll("[data-save-key]").forEach(field => {
    savedText[field.dataset.saveKey] = field.value;
  });
  savedText[key] = value;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ text: savedText }));
  } catch (error) {
    console.warn("No se pudo guardar el texto en este dispositivo.", error);
    if (!storageWarningShown) {
      showToast("No se pudo guardar en este dispositivo. Copia tu texto antes de cerrar.");
      storageWarningShown = true;
    }
  }
}

function restoreSavedText() {
  const savedText = loadSavedText();
  document.querySelectorAll("[data-save-key]").forEach(field => {
    if (typeof savedText[field.dataset.saveKey] === "string") {
      field.value = savedText[field.dataset.saveKey];
    }
    field.addEventListener("input", () => saveText(field.dataset.saveKey, field.value));
  });
}

function setupPhotoInputs() {
  document.querySelectorAll(".photo-input").forEach(input => {
    input.addEventListener("change", () => {
      const file = input.files && input.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        showToast("Elige un archivo de imagen para este espacio.");
        input.value = "";
        return;
      }

      const slot = input.closest(".photo-slot, .globe-photo-slot");
      if (!slot) return;
      const previousUrl = PHOTO_URLS.get(input);
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      const imageUrl = URL.createObjectURL(file);
      PHOTO_URLS.set(input, imageUrl);
      slot.style.backgroundImage = `url("${imageUrl}")`;
      slot.classList.add("has-photo");
    });
  });
}

function setupGift() {
  const giftButton = document.getElementById("openGift");
  const gift = document.getElementById("gift3d");
  giftButton.addEventListener("click", () => {
    gift.classList.add("is-open");
    giftButton.disabled = true;
    giftButton.querySelector("span:first-child").textContent = "Regalo abierto";
    window.setTimeout(() => {
      document.getElementById("recuerdos").scrollIntoView({
        behavior: reducedMotion ? "auto" : "smooth",
        block: "start"
      });
    }, reducedMotion ? 0 : 700);
  });
}

function setupCarousel() {
  const cards = memoryTrack.querySelectorAll(".memory-card");
  const currentMemory = document.getElementById("currentMemory");
  document.getElementById("totalMemories").textContent = String(cards.length).padStart(2, "0");
  let scrollFrame = 0;
  memoryTrack.addEventListener("scroll", () => {
    if (scrollFrame) window.cancelAnimationFrame(scrollFrame);
    scrollFrame = window.requestAnimationFrame(() => {
      const trackCenter = memoryTrack.getBoundingClientRect().left + memoryTrack.clientWidth / 2;
      let nearestIndex = 0;
      let nearestDistance = Infinity;
      cards.forEach((card, index) => {
        const rect = card.getBoundingClientRect();
        const distance = Math.abs(rect.left + rect.width / 2 - trackCenter);
        if (distance < nearestDistance) {
          nearestDistance = distance;
          nearestIndex = index;
        }
      });
      currentMemory.textContent = String(nearestIndex + 1).padStart(2, "0");
      scrollFrame = 0;
    });
  }, { passive: true });

  document.querySelectorAll("[data-scroll]").forEach(button => {
    button.addEventListener("click", () => {
      const firstCard = memoryTrack.querySelector(".memory-card");
      if (!firstCard) return;
      const styles = window.getComputedStyle(memoryTrack);
      const gap = Number.parseFloat(styles.columnGap) || 0;
      const distance = firstCard.getBoundingClientRect().width + gap;
      memoryTrack.scrollBy({
        left: button.dataset.scroll === "next" ? distance : -distance,
        behavior: reducedMotion ? "auto" : "smooth"
      });
    });
  });
}

function setupEnvelope() {
  const button = document.getElementById("envelopeButton");
  const paper = document.getElementById("letterPaper");
  const hint = document.getElementById("envelopeHint");

  button.addEventListener("click", () => {
    const isOpen = button.classList.toggle("is-open");
    paper.classList.toggle("is-open", isOpen);
    paper.setAttribute("aria-hidden", String(!isOpen));
    paper.inert = !isOpen;
    button.setAttribute("aria-expanded", String(isOpen));
    hint.textContent = isOpen ? "Cerrar el sobre" : "Abrir el sobre";
  });
}

function setupFinalStar() {
  const button = document.getElementById("treeStar");
  const message = document.getElementById("finalMessage");
  const text = document.getElementById("finalText");

  button.addEventListener("click", () => {
    const isOpen = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(isOpen));
    button.setAttribute("aria-label", isOpen ? "Ocultar el mensaje final" : "Revelar el mensaje final");
    message.classList.toggle("is-open", isOpen);
    message.setAttribute("aria-hidden", String(!isOpen));
    message.inert = !isOpen;
    if (isOpen) text.focus({ preventScroll: true });
  });
}

function setupReveals() {
  const revealElements = document.querySelectorAll(".reveal");
  if (!("IntersectionObserver" in window) || reducedMotion) {
    revealElements.forEach(element => element.classList.add("is-visible"));
    return;
  }
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealElements.forEach(element => observer.observe(element));
}

function resizeSnowCanvas() {
  const canvas = document.getElementById("snowfall");
  const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = Math.round(window.innerWidth * ratio);
  canvas.height = Math.round(window.innerHeight * ratio);
  const context = canvas.getContext("2d");
  if (!context) {
    console.warn("El navegador no permite dibujar la nieve animada.");
    return;
  }
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  snowFlakes = Array.from({ length: Math.min(68, Math.round(window.innerWidth / 18)) }, (_, index) => ({
    x: (index * 97.31) % window.innerWidth,
    y: (index * 61.73) % window.innerHeight,
    radius: .6 + (index % 4) * .32,
    speed: 12 + (index % 7) * 3,
    drift: Math.sin(index * 3.1) * 5
  }));
}

function drawSnow(time) {
  if (document.hidden) {
    snowFrame = 0;
    return;
  }
  const canvas = document.getElementById("snowfall");
  const context = canvas.getContext("2d");
  if (!context) return;
  const delta = previousSnowTime ? Math.min((time - previousSnowTime) / 1000, .05) : 0;
  previousSnowTime = time;
  context.clearRect(0, 0, window.innerWidth, window.innerHeight);
  context.fillStyle = "rgba(220, 208, 245, .82)";
  snowFlakes.forEach(flake => {
    if (!reducedMotion) {
      flake.y += flake.speed * delta;
      flake.x += Math.sin(time * .00035 + flake.radius) * flake.drift * delta;
      if (flake.y > window.innerHeight + 4) {
        flake.y = -4;
        flake.x = Math.random() * window.innerWidth;
      }
      if (flake.x > window.innerWidth + 4) flake.x = -4;
      if (flake.x < -4) flake.x = window.innerWidth + 4;
    }
    context.beginPath();
    context.arc(flake.x, flake.y, flake.radius, 0, Math.PI * 2);
    context.fill();
  });
  if (!reducedMotion) snowFrame = window.requestAnimationFrame(drawSnow);
}

function setupSnow() {
  resizeSnowCanvas();
  if (reducedMotion) {
    drawSnow(0);
  } else {
    snowFrame = window.requestAnimationFrame(drawSnow);
  }
  window.addEventListener("resize", () => {
    resizeSnowCanvas();
    if (reducedMotion) drawSnow(0);
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    previousSnowTime = 0;
    if (!document.hidden && !reducedMotion && !snowFrame) {
      snowFrame = window.requestAnimationFrame(drawSnow);
    }
  });
  window.addEventListener("pagehide", () => {
    if (snowFrame) window.cancelAnimationFrame(snowFrame);
    PHOTO_URLS.forEach(url => URL.revokeObjectURL(url));
  }, { once: true });
}

function setupDepth() {
  const heroArt = document.querySelector(".hero-art");
  if (reducedMotion) return;
  window.addEventListener("pointermove", event => {
    if (event.pointerType === "touch" || window.innerWidth <= 620) return;
    const x = (event.clientX / window.innerWidth - .5) * 2;
    const y = (event.clientY / window.innerHeight - .5) * 2;
    heroArt.style.transform = `translate3d(${x * 6}px, ${y * 5}px, 0)`;
  }, { passive: true });
  window.addEventListener("pointerleave", () => {
    heroArt.style.transform = "";
  }, { passive: true });
}

function playAmbientNote(frequency) {
  if (!soundContext) return;
  const oscillator = soundContext.createOscillator();
  const gain = soundContext.createGain();
  oscillator.type = "sine";
  oscillator.frequency.setValueAtTime(frequency, soundContext.currentTime);
  gain.gain.setValueAtTime(.0001, soundContext.currentTime);
  gain.gain.exponentialRampToValueAtTime(.012, soundContext.currentTime + .18);
  gain.gain.exponentialRampToValueAtTime(.0001, soundContext.currentTime + 2.2);
  oscillator.connect(gain);
  gain.connect(soundContext.destination);
  oscillator.start();
  oscillator.stop(soundContext.currentTime + 2.25);
}

async function toggleSound() {
  if (soundToggle.getAttribute("aria-pressed") === "true") {
    soundToggle.setAttribute("aria-pressed", "false");
    soundLabel.textContent = "Activar sonido";
    ambientTrack.pause();
    window.clearInterval(soundTimer);
    soundTimer = 0;
    soundOscillators.forEach(oscillator => {
      try {
        oscillator.stop();
      } catch (error) {
        console.warn("No se pudo detener una voz del ambiente sonoro.", error);
      }
    });
    soundOscillators = [];
    return;
  }

  if (AUDIO_SOURCE) {
    try {
      ambientTrack.src = AUDIO_SOURCE;
      await ambientTrack.play();
      soundToggle.setAttribute("aria-pressed", "true");
      soundLabel.textContent = "Desactivar sonido";
    } catch (error) {
      console.error("No se pudo reproducir la pista de ambiente.", error);
      showToast("No se pudo reproducir la pista. Comprueba la ruta del archivo de audio.");
    }
    return;
  }

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    showToast("El sonido no está disponible en este navegador.");
    return;
  }
  try {
    soundContext = soundContext || new AudioContextClass();
    await soundContext.resume();
    soundOscillators = [130.81, 196, 261.63].map(frequency => {
      const oscillator = soundContext.createOscillator();
      const gain = soundContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.value = .0035;
      oscillator.connect(gain);
      gain.connect(soundContext.destination);
      oscillator.start();
      return oscillator;
    });
    soundToggle.setAttribute("aria-pressed", "true");
    soundLabel.textContent = "Desactivar sonido";
    const notes = [523.25, 659.25, 783.99, 659.25, 587.33, 698.46];
    let noteIndex = 0;
    playAmbientNote(notes[noteIndex++]);
    soundTimer = window.setInterval(() => playAmbientNote(notes[noteIndex++ % notes.length]), 1900);
  } catch (error) {
    console.error("No se pudo activar el ambiente sonoro.", error);
    soundToggle.setAttribute("aria-pressed", "false");
    soundLabel.textContent = "Activar sonido";
    showToast("No se pudo activar el sonido en este navegador.");
  }
}

function setupAudio() {
  soundToggle.addEventListener("click", toggleSound);
  if (AUDIO_SOURCE) ambientTrack.src = AUDIO_SOURCE;
  document.addEventListener("visibilitychange", () => {
    if (AUDIO_SOURCE) {
      if (document.hidden) {
        ambientTrack.pause();
      } else if (soundToggle.getAttribute("aria-pressed") === "true") {
        ambientTrack.play().catch(error => console.warn("No se pudo reanudar la pista de ambiente.", error));
      }
      return;
    }
    if (document.hidden && soundContext && soundContext.state === "running") {
      soundContext.suspend().catch(error => console.warn("No se pudo pausar el sonido al ocultar la página.", error));
    } else if (!document.hidden && soundToggle.getAttribute("aria-pressed") === "true" && soundContext) {
      soundContext.resume().catch(error => console.warn("No se pudo reanudar el sonido.", error));
    }
  });
}

setupGift();
setupCarousel();
setupMidnightLock();
restoreSavedText();
setupPhotoInputs();
setupEnvelope();
setupFinalStar();
setupReveals();
setupSnow();
setupDepth();
setupAudio();
