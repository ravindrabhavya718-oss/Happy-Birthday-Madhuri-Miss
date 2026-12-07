const photo = document.getElementById("birthday-photo");
const photoStatus = document.getElementById("photo-status");
const scene = document.querySelector(".birthday-scene");
const loadingScreen = document.getElementById("loading-screen");
const birthdayAudio = document.getElementById("birthday-audio");
const musicStatus = document.getElementById("music-status");
const portraitCanvas = document.getElementById("portrait-canvas");
const portraitContext = portraitCanvas.getContext("2d");
const sampleCanvas = document.createElement("canvas");
const sampleContext = sampleCanvas.getContext("2d", { willReadFrequently: true });
const portraitCharacters = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const ripples = [];
let portraitTimer = 0;
let portraitCycle = 0;
let formationStartedAt = 0;
let animationFrame = 0;
let lastFrameTime = 0;
let lastPointerAt = 0;
let musicAttempted = false;
let gestureFallbackReady = false;

function showPhotoStatus() {
  if (photo.naturalWidth > 0) {
    photoStatus.textContent = "";
    renderPortrait(true);
    if (!portraitTimer) {
      portraitTimer = window.setInterval(() => {
        if (!document.hidden) {
          renderPortrait(true);
        }
      }, 150);
    }
    return;
  }

  photoStatus.textContent = "Add assets/birthday-photo.jpg to show the portrait";
}

function renderPortrait(advanceCycle = false, timestamp = performance.now()) {
  if (!photo.complete || !photo.naturalWidth) {
    return;
  }

  if (!formationStartedAt) {
    formationStartedAt = timestamp;
  }
  const flowStep = Math.floor((timestamp - formationStartedAt) / 130);

  for (let index = ripples.length - 1; index >= 0; index -= 1) {
    if (timestamp - ripples[index].startedAt >= ripples[index].lifetime) {
      ripples.splice(index, 1);
    }
  }

  const bounds = scene.getBoundingClientRect();
  const width = Math.max(1, bounds.width);
  const height = Math.max(1, bounds.height);
  const cellSize = Math.max(7, Math.min(9, width / 110));
  const columns = Math.ceil(width / cellSize);
  const rows = Math.ceil(height / cellSize);
  const cellWidth = width / columns;
  const cellHeight = height / rows;

  sampleCanvas.width = columns;
  sampleCanvas.height = rows;

  const scale = Math.max(columns / photo.naturalWidth, rows / photo.naturalHeight);
  const imageWidth = photo.naturalWidth * scale;
  const imageHeight = photo.naturalHeight * scale;
  const position = getComputedStyle(photo).objectPosition.split(/\s+/);
  const positionX = parseFloat(position[0]) / 100;
  const positionY = parseFloat(position[1]) / 100;
  const offsetX = (columns - imageWidth) * positionX;
  const offsetY = (rows - imageHeight) * positionY;
  sampleContext.drawImage(photo, offsetX, offsetY, imageWidth, imageHeight);

  const pixels = sampleContext.getImageData(0, 0, columns, rows).data;
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  portraitCanvas.width = Math.round(width * pixelRatio);
  portraitCanvas.height = Math.round(height * pixelRatio);
  portraitContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  portraitContext.fillStyle = "#0a1720";
  portraitContext.fillRect(0, 0, width, height);

  const photoScale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
  const photoWidth = photo.naturalWidth * photoScale;
  const photoHeight = photo.naturalHeight * photoScale;
  portraitContext.globalAlpha = 0.28;
  portraitContext.drawImage(
    photo,
    (width - photoWidth) * positionX,
    (height - photoHeight) * positionY,
    photoWidth,
    photoHeight,
  );
  portraitContext.globalAlpha = 1;
  portraitContext.font = `${cellSize * 1.18}px "Courier New", monospace`;
  portraitContext.textAlign = "center";
  portraitContext.textBaseline = "middle";

  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const cellIndex = row * columns + column;
      const pixelIndex = cellIndex * 4;
      const red = pixels[pixelIndex];
      const green = pixels[pixelIndex + 1];
      const blue = pixels[pixelIndex + 2];
      const luminance = red * 0.2126 + green * 0.7152 + blue * 0.0722;

      if (luminance < 12 && (cellIndex + portraitCycle) % 2 === 0) {
        continue;
      }

      const warmth = luminance * 0.08;
      const tint = (column + row * 2 + flowStep) % 20 === 0 ? 34 : 0;
      const colorRed = Math.min(255, luminance + (red - luminance) * 1.18 + warmth + 18);
      const colorGreen = Math.min(255, luminance + (green - luminance) * 1.18 + 18 + tint);
      const colorBlue = Math.min(255, luminance + (blue - luminance) * 1.18 + 42);
      const flowBand = Math.floor(((column + row * 2 + flowStep) % 24) / 6);
      const characterIndex = Math.min(portraitCharacters.length - 1, Math.floor((luminance / 255) * (portraitCharacters.length - 4)) + flowBand);
      const x = (column + 0.5) * cellWidth;
      const y = (row + 0.5) * cellHeight;
      const rowProgress = Math.max(0, Math.min(1, ((timestamp - formationStartedAt) - (row / rows) * 450) / 1150));
      const rowEase = rowProgress * rowProgress * (3 - 2 * rowProgress);
      let displacedX = x + Math.sin(timestamp * 0.0016 + row * 0.12) * 0.45;
      let displacedY = y - Math.min(height * 0.14, 110) * (1 - rowEase);
      displacedY += Math.cos(timestamp * 0.0013 + column * 0.1) * 0.5;
      let magnification = 1;

      for (const ripple of ripples) {
        const progress = Math.max(0, Math.min(1, (timestamp - ripple.startedAt) / ripple.lifetime));
        const wave = Math.sin(progress * Math.PI);
        const dx = x - ripple.x;
        const dy = y - ripple.y;
        const distance = Math.hypot(dx, dy);

        if (distance >= ripple.radius) {
          continue;
        }

        const influence = Math.pow(1 - distance / ripple.radius, 1.35);
        const angle = distance < 0.1 ? (cellIndex % 360) * (Math.PI / 180) : Math.atan2(dy, dx);
        const push = ripple.radius * 0.22 * influence * wave;
        const swirl = ripple.radius * 0.1 * influence * wave;
        displacedX += Math.cos(angle) * push - Math.sin(angle) * swirl;
        displacedY += Math.sin(angle) * push + Math.cos(angle) * swirl;
        magnification += 0.55 * influence * wave;
      }

      portraitContext.globalAlpha = (0.45 + (luminance / 255) * 0.55) * (0.25 + rowEase * 0.75);
      portraitContext.fillStyle = `rgb(${Math.round(colorRed)}, ${Math.round(colorGreen)}, ${Math.round(colorBlue)})`;

      if (magnification > 1.01) {
        portraitContext.save();
        portraitContext.translate(displacedX, displacedY);
        portraitContext.scale(magnification, magnification);
        portraitContext.fillText(portraitCharacters[characterIndex], 0, 0);
        portraitContext.restore();
      } else {
        portraitContext.fillText(portraitCharacters[characterIndex], displacedX, displacedY);
      }
    }
  }

  for (const ripple of ripples) {
    const progress = Math.max(0, Math.min(1, (timestamp - ripple.startedAt) / ripple.lifetime));
    const radius = ripple.radius * progress;
    const opacity = Math.sin(progress * Math.PI) * 0.55;
    portraitContext.globalAlpha = opacity;
    portraitContext.strokeStyle = "#b9f4ff";
    portraitContext.lineWidth = 1.5;
    portraitContext.shadowColor = "#8aefff";
    portraitContext.shadowBlur = 14 * opacity;
    portraitContext.beginPath();
    portraitContext.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2);
    portraitContext.stroke();
    portraitContext.globalAlpha = opacity * 0.55;
    portraitContext.beginPath();
    portraitContext.arc(ripple.x, ripple.y, radius * 0.76, 0, Math.PI * 2);
    portraitContext.stroke();
  }

  portraitContext.globalAlpha = 1;
  portraitContext.shadowBlur = 0;

  if (advanceCycle) {
    portraitCycle = (portraitCycle + 1) % 72;
  }
}

function animateRipples(timestamp) {
  animationFrame = 0;
  if (timestamp - lastFrameTime < 1000 / 24 && ripples.length) {
    animationFrame = requestAnimationFrame(animateRipples);
    return;
  }

  lastFrameTime = timestamp;
  renderPortrait(false, timestamp);

  if (ripples.length) {
    animationFrame = requestAnimationFrame(animateRipples);
  }
}

function addRipple(clientX, clientY) {
  const bounds = scene.getBoundingClientRect();
  const now = performance.now();
  ripples.push({
    x: clientX - bounds.left,
    y: clientY - bounds.top,
    radius: Math.max(58, Math.min(130, Math.min(bounds.width, bounds.height) * 0.18)),
    startedAt: now,
    lifetime: 900,
  });

  if (ripples.length > 6) {
    ripples.shift();
  }

  if (!animationFrame) {
    lastFrameTime = now - 1000 / 24;
    animationFrame = requestAnimationFrame(animateRipples);
  }
}

function allowMusicOnFirstGesture() {
  if (gestureFallbackReady) {
    return;
  }

  gestureFallbackReady = true;
  const resumeMusic = () => {
    gestureFallbackReady = false;
    startBirthdayMusic();
  };
  window.addEventListener("pointerdown", resumeMusic, { once: true, passive: true });
  window.addEventListener("keydown", resumeMusic, { once: true });
}

async function startBirthdayMusic() {
  if (musicAttempted) {
    return;
  }

  musicAttempted = true;
  try {
    await birthdayAudio.play();
    musicStatus.textContent = "";
  } catch (error) {
    musicAttempted = false;
    if (error.name === "NotAllowedError") {
      allowMusicOnFirstGesture();
      return;
    }

    if (error.name === "NotSupportedError" || birthdayAudio.error) {
      musicStatus.textContent = "Add a 30-second song at assets/birthday-song.mp3.";
      return;
    }

    console.error("Could not start birthday music:", error);
  }
}

if (photo.complete) {
  showPhotoStatus();
} else {
  photo.addEventListener("load", showPhotoStatus, { once: true });
  photo.addEventListener("error", showPhotoStatus, { once: true });
}

scene.addEventListener("pointerdown", (event) => {
  addRipple(event.clientX, event.clientY);
  lastPointerAt = performance.now();
}, { passive: true });

scene.addEventListener("pointermove", (event) => {
  if (event.pointerType !== "mouse" && event.pointerType !== "pen" && event.buttons === 0) {
    return;
  }

  const now = performance.now();
  if (now - lastPointerAt < 90) {
    return;
  }

  addRipple(event.clientX, event.clientY);
  lastPointerAt = now;
}, { passive: true });

birthdayAudio.addEventListener("timeupdate", () => {
  if (birthdayAudio.currentTime >= 30) {
    birthdayAudio.pause();
    birthdayAudio.currentTime = 30;
  }
});

birthdayAudio.addEventListener("error", () => {
  musicStatus.textContent = "Add a 30-second song at assets/birthday-song.mp3.";
});

loadingScreen.setAttribute("aria-hidden", "false");
window.setTimeout(() => {
  loadingScreen.classList.add("is-hidden");
  loadingScreen.setAttribute("aria-hidden", "true");
}, 2300);

startBirthdayMusic();

window.addEventListener("resize", () => {
  ripples.length = 0;
  if (animationFrame) {
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
  }
  renderPortrait(true);
}, { passive: true });
