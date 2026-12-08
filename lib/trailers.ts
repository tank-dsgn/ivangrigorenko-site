/**
 * Card trailers (2026-12-07): the clip that plays in a project card's window
 * instead of the still image. Made in ~/Documents/CLAUDE/Animation, the files
 * for the site come from Animation/site (`<project>-card.mp4` and its poster,
 * the clip's first frame, which is also its last, so the loop is seamless).
 *
 * Every clip comes in two cuts, each composed for its own window, so nothing
 * that matters is cropped away (2026-12-07):
 * - wide, 1096×800 (1.37): the home page cards, 548×400 on a desktop;
 * - square, 640×598 (1.07): the "See also" cards, 304×283. Composed anew,
 *   not cropped from the wide one: the whole screen with more of the
 *   background above and below (Animation/site/square).
 * The card plays the cut closest to its window's proportions (CardTrailer).
 */
export type TrailerCut = {
  video: string;
  poster: string;
  /** width / height of the clip */
  aspect: number;
};

export type Trailer = {
  cuts: TrailerCut[];
  /** the cut shown before the window has been measured, on the server */
  first: number;
};

const cuts = (project: string): TrailerCut[] => [
  { video: `/video/cards/${project}.mp4`, poster: `/video/cards/${project}-poster.webp`, aspect: 1096 / 800 },
  { video: `/video/cards/${project}-sq.mp4`, poster: `/video/cards/${project}-sq-poster.webp`, aspect: 640 / 598 },
];

const projects = ["eazychange", "autotor", "pot", "ostral", "vv", "mikulich"];

/**
 * The trailer of the case a card leads to: "/pot-ru" → pot. `square`: the
 * card's window is near-square ("See also"), so it starts on the square cut.
 */
export const trailerFor = (href: string, square = false): Trailer | undefined => {
  const project = href.replace(/^\//, "").replace(/-(ru|en)$/, "");
  return projects.includes(project) ? { cuts: cuts(project), first: square ? 1 : 0 } : undefined;
};
