// Photos 1–10 are from the supplied folder, 11–15 from @lyaxzandr,
// and 16 is a detail cropped from photo 9.
const stage = document.querySelector(".stage");
const gallery = document.querySelector(".photos");
const viewer = document.querySelector(".viewer");
const viewerImage = viewer.querySelector(".viewer-image");
const viewerCaption = viewer.querySelector("figcaption");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const greetings = [
  { lang: "ru", text: "Саня, с днём рождения!" },
  { lang: "hy", text: "Սա՛նյա, ծնունդդ շնորհավոր։" },
  { lang: "en", text: "Happy birthday, Sanya!" },
  { lang: "fr", text: "Joyeux anniversaire, Sanya !" },
  { lang: "sr", text: "Сања, срећан рођендан!" }
];
const rings = [
  { latitude: -.66, phase: .17, ids: [5, 16, 3, 11, 2] },
  { latitude: .01, phase: .06, ids: [10, 7, 13, 4, 15, 12] },
  { latitude: .68, phase: .37, ids: [9, 1, 14, 8, 6] }
];
const portraitPhotos = new Set([1, 2, 3, 4, 11, 12, 13]);
const squarePhotos = new Set([5, 6, 7, 8, 9, 10, 15]);
const cards = rings.flatMap(({ latitude, phase, ids }) => ids.map((id, i) => {
  const card = document.createElement("button");
  const img = document.createElement("img");
  const src = "photos/" + String(id).padStart(2, "0") + ".webp";
  card.type = "button";
  card.className = "photo";
  card.classList.toggle("portrait", portraitPhotos.has(id));
  card.classList.toggle("square", squarePhotos.has(id));
  card.setAttribute("aria-label", `Открыть фото ${id}`);
  card.setAttribute("aria-haspopup", "dialog");
  img.src = src;
  img.alt = "";
  img.draggable = false;
  img.decoding = "async";
  card.append(img);
  gallery.append(card);
  card.addEventListener("click", (event) => {
    if (event.detail > 0 && dragged) return;
    const greeting = greetings[(id - 1) % greetings.length];
    viewerCaption.lang = greeting.lang;
    viewerCaption.textContent = greeting.text;
    viewerImage.src = img.src;
    stopMomentum();
    viewer.showModal();
  });
  return { card, angle: phase + i / ids.length * 2 * Math.PI, latitude };
}));

const startYaw = -.64;
const startPitch = .07;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
let yaw = startYaw;
let pitch = startPitch;
let vx = 0;
let vy = 0;
let frame = 0;
let lastFrame = 0;
let width = 0;
let height = 0;
let gesture;
let dragged = false;
let paused = reduced.matches;

function render() {
  const narrow = width < 621;
  const radiusX = Math.min(width * (narrow ? .40 : .385), 840);
  const radiusY = Math.min(height * (narrow ? .44 : .39), width * (narrow ? .68 : .22), 375);
  const sinPitch = Math.sin(pitch);
  const cosPitch = Math.cos(pitch);

  for (const { card, angle, latitude } of cards) {
    const orbit = angle + yaw;
    const ringRadius = Math.cos(latitude);
    const x = Math.sin(orbit) * ringRadius;
    const y = Math.sin(latitude);
    const z = Math.cos(orbit) * ringRadius;
    const vertical = y * cosPitch - z * sinPitch;
    const depth = y * sinPitch + z * cosPitch;
    const near = clamp((depth + .30) / .56, 0, 1);
    const center = clamp(1 - Math.abs(x) / (narrow ? .74 : .58), 0, 1);
    const offset = (latitude === .01 ? .54 : .16) * center * near;
    const cardY = vertical + Math.sign(latitude - .02) * offset;
    const perspective = 1 + .095 * depth;
    const size = perspective * (narrow ? .87 : 1);
    card.style.transform =
      `translate3d(calc(-50% + ${(x * radiusX * perspective).toFixed(2)}px), calc(-50% + ${(cardY * radiusY * perspective).toFixed(2)}px), 0) scale(${size.toFixed(3)})`;
    card.style.zIndex = Math.round(500 + depth * 400);
    card.style.opacity = (.19 + near * .81).toFixed(3);
    card.style.filter = near > .995 ? "none" : `blur(${((1 - near) * 5).toFixed(2)}px)`;
  }
}

function tick(now) {
  frame = 0;
  if (viewer.open) return;
  const dt = lastFrame ? Math.min((now - lastFrame) / 16.67, 2) : 1;
  lastFrame = now;
  const coast = Math.abs(vx) + Math.abs(vy) > .00045;
  const auto = !paused;
  if (!gesture) {
    if (coast) {
      yaw += vx * dt;
      pitch = clamp(pitch + vy * dt, -1.05, 1.05);
      vx *= Math.pow(.92, dt);
      vy *= Math.pow(.90, dt);
    } else if (auto) {
      yaw += .00105 * dt;
    }
  }
  render();
  if (!gesture && (auto || coast)) requestFrame();
}

function requestFrame() {
  if (!frame && !document.hidden && !viewer.open) frame = requestAnimationFrame(tick);
}

function stopMomentum() {
  vx = 0;
  vy = 0;
  lastFrame = 0;
}

stage.addEventListener("pointerdown", (event) => {
  if (gesture || !event.isPrimary || event.button !== 0) return;
  stopMomentum();
  dragged = false;
  gesture = { id: event.pointerId, startX: event.clientX, startY: event.clientY,
    x: event.clientX, y: event.clientY, time: performance.now(), moved: false };
});

window.addEventListener("pointerdown", () => { stage.dataset.pointerFocus = ""; }, { capture: true });
window.addEventListener("keydown", () => { delete stage.dataset.pointerFocus; }, { capture: true });

window.addEventListener("pointermove", (event) => {
  if (!gesture || event.pointerId !== gesture.id) return;
  if (!gesture.moved) {
    if (Math.hypot(event.clientX - gesture.startX, event.clientY - gesture.startY) < 6) return;
    gesture.moved = true;
    dragged = true;
    stage.setPointerCapture(event.pointerId);
    stage.classList.add("dragging");
  }
  const now = performance.now();
  const elapsed = Math.max(12, now - gesture.time);
  const dx = (event.clientX - gesture.x) * .0065;
  const dy = (event.clientY - gesture.y) * -.0065;
  yaw += dx;
  pitch = clamp(pitch + dy, -1.05, 1.05);
  vx = clamp(dx * 16.67 / elapsed, -.055, .055);
  vy = clamp(dy * 16.67 / elapsed, -.04, .04);
  Object.assign(gesture, { x: event.clientX, y: event.clientY, time: now });
  requestFrame();
});

function release(event) {
  if (!gesture || event.pointerId !== gesture.id) return;
  if (reduced.matches || event.type === "pointercancel" || performance.now() - gesture.time > 90) stopMomentum();
  gesture = undefined;
  stage.classList.remove("dragging");
  requestFrame();
}

window.addEventListener("pointerup", release);
window.addEventListener("pointercancel", release);
stage.addEventListener("keydown", (event) => {
  if (event.code === "Space") {
    if (event.target !== stage) return;
    event.preventDefault();
    if (!event.repeat) setPaused(!paused);
    return;
  }
  const turn = { ArrowLeft: [-.26, 0], ArrowRight: [.26, 0], ArrowUp: [0, .20], ArrowDown: [0, -.20] }[event.key];
  if (!turn) return;
  event.preventDefault();
  stopMomentum();
  yaw += turn[0];
  pitch = clamp(pitch + turn[1], -1.05, 1.05);
  render();
});

function setPaused(value) {
  paused = value;
  if (paused) stopMomentum();
  requestFrame();
}

viewer.addEventListener("click", (event) => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener("close", requestFrame);
reduced.addEventListener("change", () => setPaused(reduced.matches));
document.addEventListener("visibilitychange", () => { lastFrame = 0; requestFrame(); });

new ResizeObserver(([entry]) => {
  ({ width, height } = entry.contentRect);
  render();
}).observe(stage);
requestFrame();
