const COS_BASE =
  "https://zan-liang-de-wu-1304976312.cos.ap-beijing.myqcloud.com/models";

const PLACES = [
  {
    id: "bristol",
    eyebrow: "BRISTOL · UK",
    name: "布里斯托",
    rooms: [
      { id: "part-01", name: "1", file: "room-01-part-01.glb" },
      { id: "part-02", name: "2", file: "room-01-part-02.glb" },
      { id: "part-03", name: "3", file: "room-01-part-03.glb" },
      { id: "part-04", name: "4", file: "room-01-part-04.glb" },
      { id: "part-05", name: "5", file: "room-01-part-05.glb" }
    ]
  }
];

const ALL_ROOMS = PLACES.flatMap(place =>
  place.rooms.map(room => ({ ...room, placeId: place.id }))
);

const landing = document.getElementById("landing");
const viewer = document.getElementById("viewer");
const placesContainer = document.getElementById("places");
const partList = document.getElementById("part-list");
const viewerTitle = document.getElementById("viewer-title");
const backButton = document.getElementById("back-button");
const mv = document.getElementById("mv");
const loadingOverlay = document.getElementById("loading-overlay");
const loadingFill = document.getElementById("loading-fill");
const loadingLabel = document.getElementById("loading-label");

function buildLanding() {
  placesContainer.innerHTML = PLACES.map(
    place => `
      <section class="place collapsed" data-place-id="${place.id}">
        <button
          type="button"
          class="place-toggle"
          aria-expanded="false"
          data-place-id="${place.id}"
        >
          <div class="place-titles">
            <div class="place-eyebrow">${place.eyebrow}</div>
            <h2 class="place-name">${place.name}</h2>
          </div>
          <span class="place-chevron" aria-hidden="true">›</span>
        </button>
        <div class="place-body">
          <div class="room-dots">
            ${place.rooms
              .map(
                (room, index) => `
                  <a
                    class="room-dot"
                    href="#${room.id}"
                    aria-label="${place.name}第${room.name}区"
                    style="--dot-index: ${index};"
                  >
                    <span class="dot"></span>
                  </a>
                `
              )
              .join("")}
          </div>
        </div>
      </section>
    `
  ).join("");

  placesContainer.querySelectorAll(".place-toggle").forEach(button => {
    button.addEventListener("click", () => {
      const section = button.closest(".place");
      const expanded = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", expanded ? "false" : "true");
      section.classList.toggle("collapsed", expanded);
    });
  });
}

function buildPartList(activeRoom) {
  const place = PLACES.find(p => p.id === activeRoom.placeId);
  if (!place) {
    partList.innerHTML = "";
    return;
  }
  partList.innerHTML = place.rooms.map(
    room => `
      <a
        class="part-chip ${room.id === activeRoom.id ? "active" : ""}"
        href="#${room.id}"
      >
        ${room.name}
      </a>
    `
  ).join("");
}

function modelUrlFor(room) {
  if (room.local) return `./${room.file}`;
  return `${COS_BASE}/${room.file}`;
}

function showLanding() {
  viewer.hidden = true;
  landing.hidden = false;
  mv.src = "";
  document.title = "咱俩的屋";
}

function showRoom(room) {
  landing.hidden = true;
  viewer.hidden = false;
  const place = PLACES.find(p => p.id === room.placeId);
  viewerTitle.textContent = place ? place.name : "";
  document.title = place
    ? `${place.name} · 咱俩的屋`
    : "咱俩的屋";
  buildPartList(room);

  loadingFill.style.transform = "scaleX(0)";
  loadingLabel.textContent = "加载中…";
  loadingOverlay.classList.remove("hidden");

  mv.src = modelUrlFor(room);
  mv.cameraOrbit = "0deg 75deg auto";
  mv.cameraTarget = "auto auto auto";
  mv.fieldOfView = "auto";
}

function handleHash() {
  const hash = window.location.hash.replace(/^#/, "");
  const room = ALL_ROOMS.find(r => r.id === hash);
  if (room) {
    showRoom(room);
  } else {
    showLanding();
  }
}

mv.addEventListener("progress", event => {
  const ratio = event.detail.totalProgress || 0;
  loadingFill.style.transform = `scaleX(${ratio})`;
  if (ratio >= 1) {
    loadingLabel.textContent = "渲染中…";
  } else {
    loadingLabel.textContent = `加载中 ${Math.round(ratio * 100)}%`;
  }
});

function maximizeTextureSharpness() {
  // model-viewer/three.js default texture anisotropy is 1, which makes
  // textures look blurry at grazing angles (floors, walls). Bump every
  // model texture to high anisotropy so the web render matches a native
  // viewer. Defensive: no-ops if the internal scene can't be reached.
  try {
    const scenes = Object.getOwnPropertySymbols(mv)
      .map(s => mv[s])
      .filter(v => v && typeof v.traverse === "function");
    const MAPS = [
      "map", "normalMap", "roughnessMap", "metalnessMap",
      "emissiveMap", "aoMap", "specularMap"
    ];
    let changed = false;
    scenes.forEach(scene =>
      scene.traverse(obj => {
        const mat = obj.material;
        if (!mat) return;
        (Array.isArray(mat) ? mat : [mat]).forEach(m => {
          MAPS.forEach(k => {
            const tex = m[k];
            if (tex && tex.anisotropy !== 16) {
              tex.anisotropy = 16; // three.js clamps to the GPU max on upload
              tex.needsUpdate = true;
              changed = true;
            }
          });
        });
      })
    );
    if (changed && typeof mv.exposure === "number") {
      // nudge exposure for one frame to force a re-render so the new
      // filtering uploads immediately (otherwise it applies on next interaction)
      const e = mv.exposure;
      mv.exposure = e + 0.0001;
      requestAnimationFrame(() => { mv.exposure = e; });
    }
  } catch (err) {
    console.warn("[sharpness] skipped:", err);
  }
}

mv.addEventListener("load", () => {
  loadingLabel.textContent = "";
  loadingFill.style.transform = "scaleX(1)";
  setTimeout(() => loadingOverlay.classList.add("hidden"), 200);
  maximizeTextureSharpness();
});

mv.addEventListener("error", event => {
  const detail = event.detail || {};
  const message =
    detail.sourceError?.message ||
    detail.type ||
    "未知错误（多半是 COS CORS 没配）";
  loadingLabel.textContent = `加载失败：${message}`;
  console.error("[mv error]", detail);
  showErrorBanner(message);
});

function showErrorBanner(message) {
  let banner = document.getElementById("error-banner");
  if (!banner) {
    banner = document.createElement("div");
    banner.id = "error-banner";
    banner.className = "error-banner";
    document.body.appendChild(banner);
  }
  banner.textContent = "❌ " + message;
  banner.classList.add("show");
}

window.addEventListener("error", event => {
  console.error("[window error]", event);
  if (event.message) showErrorBanner("JS 错误: " + event.message);
});

window.addEventListener("unhandledrejection", event => {
  console.error("[unhandled rejection]", event);
  const msg = event.reason && event.reason.message
    ? event.reason.message
    : String(event.reason);
  showErrorBanner("异步错误: " + msg);
});

backButton.addEventListener("click", () => {
  if (window.location.hash) {
    window.location.hash = "";
  } else {
    showLanding();
  }
});

window.addEventListener("hashchange", handleHash);

buildLanding();
handleHash();
