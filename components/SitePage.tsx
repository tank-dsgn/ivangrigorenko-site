import CaseHistoryMotion from "@/components/CaseHistoryMotion";
import Header from "@/components/Header";
import HeaderHide from "@/components/HeaderHide";
import HtmlLang from "@/components/HtmlLang";
import Footer from "@/components/Footer";
import KeepPlace from "@/components/KeepPlace";
import Lightbox from "@/components/Lightbox";
import ScrollEffects from "@/components/ScrollEffects";
import SmoothScroll from "@/components/SmoothScroll";
import StateGroups from "@/components/StateGroups";
import type { Lang } from "@/lib/site";

/** The breakpoints at which the design file shows a piece of the shell */
export type ShellPresence = {
  readonly mobile: boolean;
  readonly tablet: boolean;
  readonly desktop: boolean;
};

/**
 * The page wrapper: header, the body from the generator, footer.
 * The contact footer shows at every width as soon as the design file has it at
 * any one of them. It was missing from the English home page on tablet and from
 * the English EazyChange page on phone, while the Russian versions had it —
 * an oversight, and without the footer the contact button has nowhere to scroll
 * (2026-10-22).
 */
export default function SitePage({
  lang,
  shell,
  active,
  children,
}: {
  lang: Lang;
  shell: { header: ShellPresence; footer: ShellPresence };
  /** which navigation item to light */
  active?: "work" | "about";
  children: React.ReactNode;
}) {
  const { mobile, tablet, desktop } = shell.footer;
  const hasFooter = mobile || tablet || desktop;

  return (
    <>
      <Header lang={lang} active={active} />
      <main lang={lang} className="pt-14 xl:pt-20">{children}</main>
      {hasFooter && <Footer lang={lang} />}
      <HeaderHide />
      <HtmlLang lang={lang} />
      <SmoothScroll />
      <KeepPlace />
      <ScrollEffects />
      <StateGroups />
      <Lightbox />
      <CaseHistoryMotion />
    </>
  );
}
