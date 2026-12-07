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

/** width / height of the image box from the design file, when it says */
const boxAspect = (style: CSSProperties) => {
  const r = String(style.aspectRatio ?? "").split("/").map(Number);
  if (r.length === 2 && r[0] && r[1]) return r[0] / r[1];
  const w = parseFloat(String(style.width ?? ""));
  const h = parseFloat(String(style.height ?? ""));
  return w && h ? w / h : undefined;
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
export default function CardImage({ image, trailer }: { image: CardImageData; trailer?: Trailer }) {
  if (trailer) {
    // The trailer's poster takes the still image's place. Where the design
    // file framed the image in the clip's own proportions, the clip keeps that
    // framing; elsewhere it fills the window from the centre. No hover zoom:
    // the clip itself moves.
    const a = boxAspect(image.style);
    const same = a !== undefined && Math.abs(a - trailer.aspect) < 0.02;
    return (
      <div className={same ? undefined : "absolute inset-0"} style={same ? image.style : undefined}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={trailer.poster}
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          className="absolute inset-0 h-full w-full max-w-none object-cover"
        />
        <CardTrailer src={trailer.video} />
      </div>
    );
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
