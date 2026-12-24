import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import VVStory, { VVHeroPre } from "@/components/proto/VVStory";
import Body, { shell } from "@/components/generated/vv-ru";

export const metadata = pageMetadata({ path: "/vv-ru", title: "Дизайн-система" });

export default function Page() {
  return (
    <SitePage lang="ru" shell={shell}>
      <JsonLd path="/vv-ru" />
      <VVHeroPre />
      <Body />
      <VVStory />
      <BackToTop label="Наверх" />
      <ReadProgress />
    </SitePage>
  );
}
