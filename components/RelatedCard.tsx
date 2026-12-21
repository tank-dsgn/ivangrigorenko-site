import type { CSSProperties } from "react";
import Link from "next/link";
import CardImage, { type CardImageData } from "@/components/CardImage";
import CardFly from "@/components/CardFly";

export type RelatedCardSize = "mobile" | "tablet" | "desktop";

/**
 * The small project card from the "See also" block at the end of a case.
 *
 * In the design file this is "Card-projects-small": a window with an image and
 * a caption under it. `size` picks the size; the page renders all three and
 * shows the one that fits the window. Pages call the component from the
 * generated markup (tools/figma/emit.mjs, relatedCard).
 *
 * Only the desktop card has a hover: window and caption lift 6px, the window's
 * shadow thickens and takes an indigo cast, the image grows a little, and the
 * caption turns indigo and semibold (600). All of it over 300 ms.
 */
export default function RelatedCard({
  size,
  href,
  label,
  image,
  frame,
}: {
  size: RelatedCardSize;
  href: string;
  /** the caption under the image */
  label: string;
  image: CardImageData;
  /** how the window differs from the usual one: in the design file some cards have it 1–3px shorter */
  frame?: CSSProperties;
}) {
  const window_ = "bg-thumb shadow-thumb relative shrink-0 overflow-hidden";
  const text = "text-body w-min min-w-full self-stretch text-center font-normal whitespace-pre-line uppercase";

  if (size === "desktop") {
    return (
      // 6px of room above: that is where the window lifts to on hover
      <Link href={href} className="press-soft group flex h-[321px] w-[304px] shrink-0 flex-col items-start gap-3 pt-1.5">
        <div
          className={`${window_} ease-figma group-hover:shadow-thumb-hover h-[283px] w-[304px] rounded-3xl transition-[translate,box-shadow] duration-300 group-hover:-translate-y-1.5`}
          style={frame}
          data-fly-window
        >
          <CardImage image={image} />
        </div>
        <CardFly href={href} />
        <p
          className={`${text} ease-figma group-hover:text-accent text-[14px] leading-5 transition-[translate,color,font-weight] duration-300 group-hover:-translate-y-1.5 group-hover:font-semibold`}
        >
          {label}
        </p>
      </Link>
    );
  }

  // Телефон и планшет (Иван, 18.12): карточка резиновая — во всю ширину своей ячейки, окно держит
  // пропорции макета (300 × высота окна), картинка — те же координаты, пересчитанные в доли окна.
  // Сетку (одна колонка, по две в ряд) задаёт app/globals.css по data-related-card
  const W0 = 300, H0 = parseFloat(String(frame?.height ?? "280")) || 280;
  const { height: _h, ...frameRest } = frame ?? {};
  return (
    <Link href={href} data-related-card={size} className="press-soft flex w-full min-w-0 flex-col items-start gap-2">
      <div
        className={`${window_} w-full self-stretch ${size === "tablet" ? "rounded-2xl" : "rounded-xl"}`}
        style={{ ...frameRest, aspectRatio: `${W0} / ${H0}` }}
        data-fly-window
      >
        <CardImage image={{ ...image, style: toShares(image.style, W0, H0) }} />
      </div>
      {/* a tap opens the case with the same flight as on desktop (Ivan, 21.12) */}
      <CardFly href={href} />
      <p className={`${text} text-[12px] leading-4`}>{label}</p>
    </Link>
  );
}

/** Координаты картинки из макета (px в окне W × H) → доли окна, чтобы окно могло тянуться */
function toShares(style: CSSProperties, W: number, H: number): CSSProperties {
  const out: Record<string, unknown> = { ...style };
  const conv = (v: unknown, base: number) =>
    typeof v === "string" ? v.replace(/(-?\d+(?:\.\d+)?)px/g, (_, n) => `${+((parseFloat(n) / base) * 100).toFixed(3)}%`) : v;
  for (const k of ["left", "right", "width"] as const) if (k in out) out[k] = conv(out[k], W);
  for (const k of ["top", "bottom", "height"] as const) if (k in out) out[k] = conv(out[k], H);
  return out as CSSProperties;
}
