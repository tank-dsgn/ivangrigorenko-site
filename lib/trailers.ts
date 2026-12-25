/**
 * Card trailers (2026-12-07): the clip that plays in a project card's window
 * instead of the still image. Made in ~/Documents/CLAUDE/Animation, the files
 * for the site come from Animation/site (`<project>-card.mp4` and its poster,
 * the clip's first frame, which is also its last, so the loop is seamless).
 *
 * Every clip comes in two cuts, each composed for its own window, so nothing
 * that matters is cropped away (2026-12-07):
 * - wide, 1096×800 (1.37): the home page cards, 548×400 on a desktop;
 * - square, 640×598 (1.07): composed anew, not cropped from the wide one: the
 *   whole screen with more of the background above and below
 *   (Animation/site/square). Plays in the home page cards at about 1024 wide,
 *   where the window is 384×320.
 * The card plays the cut closest to its window's proportions (CardTrailer).
 *
 * Home page only. The "See also" cards had them too, and Ivan sent them back
 * to the still images (2026-12-08): in those small windows the clips sit
 * poorly.
 */
export type TrailerCut = {
  /** H.264, plays everywhere */
  video: string;
  /** the same clip encoded from the master in AV1 and HEVC, 2 to 3 times lighter (2026-12-22) */
  av1: string;
  hevc: string;
  poster: string;
  /** width / height of the clip */
  aspect: number;
};

export type Trailer = {
  cuts: TrailerCut[];
  /** the cut shown before the window has been measured, on the server */
  first: number;
};

/** a clip redrawn under the same name: browsers keep the files for days, the mark makes them take the new one */
const again = (project: string) => (project === "autotor" ? "?v=43" : "");
/** the same for the square cut alone. VV: redrawn at the tablet window's own 1.2 with the wide cut's
 *  framing, so the lettering takes the same share of the window as on a desktop (Ivan, 25.12.2026) */
const againSq = (project: string) => (project === "vv" ? "?v=57" : again(project));

const cuts = (project: string): TrailerCut[] => [
  { video: `/video/cards/${project}.mp4${again(project)}`, av1: `/video/cards/${project}.av1.mp4${again(project)}`, hevc: `/video/cards/${project}.hevc.mp4${again(project)}`, poster: `/video/cards/${project}-poster.webp`, aspect: 1096 / 800 },
  { video: `/video/cards/${project}-sq.mp4${againSq(project)}`, av1: `/video/cards/${project}-sq.av1.mp4${againSq(project)}`, hevc: `/video/cards/${project}-sq.hevc.mp4${againSq(project)}`, poster: `/video/cards/${project}-sq-poster.webp${againSq(project)}`, aspect: project === "vv" ? 960 / 800 : 640 / 598 },
];

const projects = ["eazychange", "autotor", "pot", "ostral", "vv", "mikulich"];

/** The trailer of the case a card leads to: "/pot-ru" → pot */
export const trailerFor = (href: string): Trailer | undefined => {
  const project = href.replace(/^\//, "").replace(/-(ru|en)$/, "");
  return projects.includes(project) ? { cuts: cuts(project), first: 0 } : undefined;
};

/** The ground colour of each case cover, sampled from its edges (2026-12-10): the card's
 *  picture turns into it on the way into the case (CardMotion), so the cover rises out of it */
const grounds: Record<string, string> = {
  eazychange: "#080d34", autotor: "#428d81", pot: "#2b3f22", ostral: "#402a12", vv: "#312b64", mikulich: "#1e2a2e",
};
export const groundFor = (href: string) => grounds[href.replace(/^\//, "").replace(/-(ru|en)$/, "")] ?? "#0d122e";
