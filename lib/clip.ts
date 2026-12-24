/**
 * The lightest file of a clip this browser says it can play smoothly (24.12, as on the home cards
 * since 22.12): HEVC in Safari and on the iPhone, AV1 elsewhere, else the H.264 original. They lie side
 * by side: /video/x.mp4, /video/x.hevc.mp4, /video/x.av1.mp4. "probably" only: a browser that answers
 * "maybe" gets H.264. If the light file fails after all, the original takes its place.
 */
const SAFARI = /^((?!chrome|android|crios|fxios).)*safari|iphone|ipad/i;

export function setClip(video: HTMLVideoElement, original: string) {
  const can = (codec: string) => video.canPlayType(`video/mp4; codecs="${codec}"`) === "probably";
  const kind = SAFARI.test(navigator.userAgent) ? (can("hvc1.1.6.L150.B0") ? "hevc" : "") : can("av01.0.12M.08") ? "av1" : "";
  if (!kind) { video.src = original; return; }
  const light = original.replace(/\.mp4$/, `.${kind}.mp4`);
  video.addEventListener("error", () => {
    if (video.getAttribute("src") !== light) return;      // removed, or already the original
    const on = !video.paused;
    video.src = original;
    if (on) video.play().catch(() => {});
  }, { once: true });
  video.src = light;
}
