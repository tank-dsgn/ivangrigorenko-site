import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import OstralStory, { OstralHeroPre } from "@/components/proto/OstralStory";
import Body, { shell } from "@/components/generated/ostral-ru";

export const metadata = pageMetadata({ path: "/ostral-ru", title: "Ostral" });

export default function Page() {
  return (
    <SitePage lang="ru" shell={shell}>
      <JsonLd path="/ostral-ru" />
      <OstralHeroPre />
      <Body />
      <BackToTop label="Наверх" />
      <OstralStory />
      <ReadProgress />
    </SitePage>
  );
}
