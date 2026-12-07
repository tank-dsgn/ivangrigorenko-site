/**
 * Card trailers (2026-12-07): the clip that plays in a project card's window
 * instead of the still image. Made in ~/Documents/CLAUDE/Animation, the files
 * for the site come from Animation/site (`<project>-card.mp4` and its poster,
 * the clip's first frame, which is also its last, so the loop is seamless).
 */
export type Trailer = {
  video: string;
  poster: string;
  /** width / height of the clip */
  aspect: number;
};

const card = (project: string, w: number, h: number): Trailer => ({
  video: `/video/cards/${project}.mp4`,
  poster: `/video/cards/${project}-poster.webp`,
  aspect: w / h,
});

const trailers: Record<string, Trailer> = {
  eazychange: card("eazychange", 1096, 800),
  autotor: card("autotor", 1096, 800),
  pot: card("pot", 1096, 800),
  ostral: card("ostral", 1096, 800),
  vv: card("vv", 1440, 824),
  mikulich: card("mikulich", 1096, 800),
};

/** The trailer of the case a card leads to: "/pot-ru" → pot */
export const trailerFor = (href: string): Trailer | undefined =>
  trailers[href.replace(/^\//, "").replace(/-(ru|en)$/, "")];
