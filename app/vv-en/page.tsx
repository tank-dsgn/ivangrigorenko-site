import { pageMetadata } from "@/lib/metadata";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import VVStory, { VVHeroPre } from "@/components/proto/VVStory";
import Body, { shell } from "@/components/generated/vv-en";

export const metadata = pageMetadata({ path: "/vv-en", title: "Design system" });

export default function Page() {
  return (
    <SitePage lang="en" shell={shell}>
      <VVHeroPre />
      <Body />
      <VVStory />
      <BackToTop />
      <ReadProgress />
    </SitePage>
  );
}
