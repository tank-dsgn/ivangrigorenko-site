import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import EazyHeroText from "@/components/EazyHeroText";
import ScrollStory from "@/components/proto/ScrollStory";
import ReadProgress from "@/components/ReadProgress";
import Body, { shell } from "@/components/generated/eazychange-ru";

export const metadata = pageMetadata({ path: "/eazychange-ru", title: "Eazychange" });

export default function Page() {
  return (
    <SitePage lang="ru" shell={shell}>
      <JsonLd path="/eazychange-ru" />
      <EazyHeroText />
      <Body />
      <ScrollStory />
      <ReadProgress />
    </SitePage>
  );
}
