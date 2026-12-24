import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import AutotorHero from "@/components/AutotorHero";
import AutotorScroll from "@/components/AutotorScroll";
import Body, { shell } from "@/components/generated/autotor-ru";

export const metadata = pageMetadata({ path: "/autotor-ru", title: "autotor.pl" });

export default function Page() {
  return (
    <SitePage lang="ru" shell={shell}>
      <JsonLd path="/autotor-ru" />
      <Body />
      <AutotorHero />
      <AutotorScroll />
      <BackToTop label="Наверх" />
      <ReadProgress />
    </SitePage>
  );
}
