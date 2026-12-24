import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import MikulichStory from "@/components/proto/MikulichStory";
import Body, { shell } from "@/components/generated/mikulich-ru";

export const metadata = pageMetadata({ path: "/mikulich-ru", title: "Dr. Mikulich" });

export default function Page() {
  return (
    <SitePage lang="ru" shell={shell}>
      <JsonLd path="/mikulich-ru" />
      <Body />
      <BackToTop label="Наверх" />
      <MikulichStory />
      <ReadProgress />
    </SitePage>
  );
}
