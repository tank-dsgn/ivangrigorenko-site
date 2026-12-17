import type { CSSProperties } from "react";
import CardTrailer from "@/components/CardTrailer";
import type { Trailer } from "@/lib/trailers";

export type CardImageData = {
  /** the image file */
  src: string;
  /** where the image sits inside the card window; taken from the design file, different per project and size */
  style: CSSProperties;
  /** hover, desktop only: how far the image shifts and how much it grows */
  hover?: { translate?: string; scale?: string };
};

/**
 * The image inside a card window, shared by the project card and the "See also" card.
 *
 * It is placed by the coordinates from the design file. While the cursor is on
 * the card — an ancestor carries the `group` class — it eases into the shift
 * and the growth given by `hover`.
 *
 * A card whose case has a trailer (lib/trailers.ts) shows the trailer's poster
 * instead, and the clip plays over it (CardTrailer).
 */
export default function CardImage({ image, trailer, scrollPlay, priority, alt = "" }: { image: CardImageData; trailer?: Trailer; scrollPlay?: boolean; /** the first card: its poster loads at once */ priority?: boolean; /** the poster's alt text: the project name, for image search (SEO, 17.12) */ alt?: string }) {
  if (trailer) {
    // The trailer's poster takes the still image's place, and the clip plays
    // over it, both filling the window (CardTrailer). No hover zoom: the clip
    // itself moves.
    return <CardTrailer cuts={trailer.cuts} first={trailer.first} scrollPlay={scrollPlay} priority={priority} alt={alt} />;
  }

  return CardImageStill({ image });
}

function CardImageStill({ image }: { image: CardImageData }) {
  // the −50% shift that centres the image and the hover scale share one
  // transform; otherwise the scale would drag the image sideways
  const { transform, ...position } = image.style;
  return (
    <div
      className="ease-figma [transform:var(--img-base,none)] bg-cover bg-center bg-no-repeat transition-[translate,transform] duration-300 group-hover:[transform:var(--img-zoom,var(--img-base,none))] group-hover:[translate:var(--img-shift,0px_0px)]"
      style={
        {
          ...position,
          backgroundImage: `url(${image.src})`,
          "--img-base": transform,
          "--img-zoom": image.hover?.scale
            ? `${transform ?? ""} scale(${image.hover.scale})`.trim()
            : undefined,
          "--img-shift": image.hover?.translate,
        } as CSSProperties
      }
    />
  );
}
