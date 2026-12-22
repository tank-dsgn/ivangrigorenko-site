import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import MikulichStory from "@/components/proto/MikulichStory";
import Body, { shell } from "@/components/generated/mikulich-en";

export const metadata = pageMetadata({ path: "/mikulich-en", title: "Dr. Mikulich" });

export default function Page() {
  return (
    <SitePage lang="en" shell={shell}>
      <JsonLd path="/mikulich-en" />
      <Body />
      <BackToTop />
      <MikulichStory />
      <ReadProgress />
    </SitePage>
  );
}
