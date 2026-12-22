import { pageMetadata } from "@/lib/metadata";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import OstralStory, { OstralHeroPre } from "@/components/proto/OstralStory";
import Body, { shell } from "@/components/generated/ostral-en";

export const metadata = pageMetadata({ path: "/ostral-en", title: "Ostral" });

export default function Page() {
  return (
    <SitePage lang="en" shell={shell}>
      <OstralHeroPre />
      <Body />
      <BackToTop />
      <OstralStory />
      <ReadProgress />
    </SitePage>
  );
}
