import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import EazyHeroText from "@/components/EazyHeroText";
import ScrollStory from "@/components/proto/ScrollStory";
import ReadProgress from "@/components/ReadProgress";
import Body, { shell } from "@/components/generated/eazychange-en";

export const metadata = pageMetadata({ path: "/eazychange-en", title: "Eazychange" });

export default function Page() {
  return (
    <SitePage lang="en" shell={shell}>
      <JsonLd path="/eazychange-en" />
      <EazyHeroText />
      <Body />
      <ScrollStory />
      <ReadProgress />
    </SitePage>
  );
}
