import { pageMetadata } from "@/lib/metadata";
import SitePage from "@/components/SitePage";
import BackToTop from "@/components/BackToTop";
import MikulichStory from "@/components/proto/MikulichStory";
import Body, { shell } from "@/components/generated/mikulich-en";

export const metadata = pageMetadata({ path: "/mikulich-en", title: "Dr. Mikulich" });

export default function Page() {
  return (
    <SitePage lang="en" shell={shell}>
      <Body />
      <BackToTop />
      <MikulichStory />
    </SitePage>
  );
}
