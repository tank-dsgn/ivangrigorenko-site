import type { CSSProperties } from "react";
import Link from "next/link";
import CardImage, { type CardImageData } from "@/components/CardImage";
import CardMotion from "@/components/CardMotion";
import { trailerFor } from "@/lib/trailers";

export type ProjectCardSize = "mobile" | "tablet" | "desktop";

export type ProjectCardImage = CardImageData & {
  /** quirks of the image window: the aspect ratio on a phone, the ground, the corner radius */
  frame?: CSSProperties;
};

/**
 * A project card on the home page.
 *
 * In the design file this is "Card - Project Preview" in three sizes, one per
 * breakpoint. It works the same way here: `size` picks the size, the page
 * renders all three and shows the one that fits the window. The card's styling
 * lives in the classes below, so a change here lands both on the site and in
 * Storybook.
 *
 * Pages call the component from the generated markup; the generator takes the
 * link, the text and the image from the design file (tools/figma/emit.mjs,
 * projectCard).
 *
 * Every size comes alive the same way on scroll and opens its case out of the
 * picture (CardMotion), on a phone and a tablet too (17.12).
 *
 * Only the desktop card has a hover: it lifts 6px, the shadow thickens and
 * takes an indigo cast, and the image grows a little. The background stays
 * white. All of it over 300 ms.
 */
export default function ProjectCard({
  size,
  href,
  tags,
  title,
  description,
  image,
  priority = false,
}: {
  size: ProjectCardSize;
  /** the first card on the page: its picture is at the top of the screen and loads at once,
   *  not lazily (SEO, mobile LCP, 17.12) */
  priority?: boolean;
  href: string;
  /** the line above the title: field, kind of work */
  tags: string;
  title: string;
  description: string;
  image: ProjectCardImage;
}) {
  const picture = <CardImage image={image} trailer={trailerFor(href)} scrollPlay priority={priority} alt={title} />;

  // pre-line: a line break typed into the text by hand is kept
  const tagsText = "text-muted w-min min-w-full self-stretch font-normal whitespace-pre-line uppercase";
  const titleText = "text-ink w-min min-w-full self-stretch font-semibold whitespace-pre-line";
  const descriptionText = "text-body w-min min-w-full self-stretch font-normal whitespace-pre-line";

  if (size === "mobile") {
    return (
      <Link
        href={href}
        className="press-soft shadow-card flex flex-col items-start gap-4 self-stretch overflow-hidden rounded-xl bg-white pb-10"
      >
        {/* the card itself rounds the top corners; the 12px radius the design file gives one
            picture (EazyChange) rounded its bottom corners too, and the playing clip showed a
            dark rim there (Ivan, 17.12) */}
        <div data-card-window className="relative self-stretch overflow-hidden" style={{ ...image.frame, borderRadius: undefined }}>
          {picture}
        </div>
        <div className="flex flex-col items-start gap-2 self-stretch overflow-hidden px-5">
          <p data-card-tags className={`${tagsText} text-[12px] leading-4`}>{tags}</p>
          <div className="flex flex-col items-start gap-2 self-stretch">
            <h2 className={`${titleText} text-[20px] leading-7`}>{title}</h2>
            <p data-card-desc className={`${descriptionText} text-[16px] leading-6`}>{description}</p>
          </div>
        </div>
        <CardMotion href={href} />
      </Link>
    );
  }

  if (size === "tablet") {
    return (
      <Link
        href={href}
        className="press-soft shadow-card flex w-full max-w-[920px] flex-row items-stretch gap-6 overflow-hidden rounded-2xl bg-white pr-6"
      >
        {/* fluid between the breakpoints (17.12, Ivan): 720 wide at 800 as in the design
            file, grows with the window up to the desktop card's 920; the picture keeps
            the file's share of the width (384 of 720) and its proportions (384×320) */}
        <div data-card-window className="relative aspect-[384/320] w-[53.33%] shrink-0 self-start overflow-hidden" style={image.frame}>
          {picture}
        </div>
        <div className="flex min-w-px flex-[1_0_0px] flex-col items-start gap-2 overflow-hidden py-6">
          <p data-card-tags className={`${tagsText} text-[12px] leading-4`}>{tags}</p>
          <div className="flex flex-col items-start gap-3 self-stretch">
            <h2 className={`${titleText} text-[24px] leading-8`}>{title}</h2>
            <p data-card-desc className={`${descriptionText} text-[16px] leading-6`}>{description}</p>
          </div>
        </div>
        <CardMotion href={href} />
      </Link>
    );
  }

  return (
    // The link matches the card exactly. In the design file it sat 6px higher,
    // leaving room for the hover lift; that room was removed on 2026-10-09 so
    // the gaps between cards are exactly the ones specified — the card lifts by
    // a transform and needs no space in the layout for it.
    <Link href={href} className="press-soft group flex h-[400px] w-[920px] shrink-0 flex-col items-start">
      <div className="shadow-card ease-figma group-hover:shadow-card-hover flex h-[400px] shrink-0 flex-row items-center justify-between self-stretch overflow-hidden rounded-3xl bg-white transition-[translate,box-shadow] duration-300 group-hover:-translate-y-1.5">
        <div data-card-window className="relative h-[400px] w-[548px] shrink-0 overflow-hidden" style={image.frame}>
          <CardImage image={image} trailer={trailerFor(href)} scrollPlay priority={priority} alt={title} />
        </div>
        <div className="flex h-[400px] w-[372px] shrink-0 flex-col items-start justify-between overflow-hidden p-6">
          <div className="flex flex-col items-start gap-3 self-stretch">
            <p data-card-tags className={`${tagsText} text-[14px] leading-5`}>{tags}</p>
            <div className="flex flex-col items-start gap-4 self-stretch">
              <h2 data-card-title className={`${titleText} text-[30px] leading-9`}>{title}</h2>
              <p data-card-desc className={`${descriptionText} text-[18px] leading-7`}>{description}</p>
            </div>
          </div>
          {/* hover only: an arrow and a label under the text, on its left edge, say the card
              opens (2026-12-10). The label follows the page language: "-ru" links are Russian. */}
          <span
            aria-hidden="true"
            className="text-accent ease-figma flex -translate-x-2 items-center gap-2 self-start text-[16px] leading-6 font-semibold opacity-0 transition-[translate,opacity] duration-300 group-hover:translate-x-0 group-hover:opacity-100"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-5">
              <path d="M5 12h14" />
              <path d="m12 5 7 7-7 7" />
            </svg>
            {href.endsWith("-ru") ? "Смотреть проект" : "View project"}
          </span>
        </div>
      </div>
      <CardMotion href={href} />
    </Link>
  );
}
