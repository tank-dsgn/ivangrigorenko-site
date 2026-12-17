import { pageMetadata } from "@/lib/metadata";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import OstralStory from "@/components/proto/OstralStory";
import Body, { shell } from "@/components/generated/ostral-ru";

export const metadata = pageMetadata({ path: "/ostral-ru", title: "Ostral" });

export default function Page() {
  return (
    <SitePage lang="ru" shell={shell}>
      <Body />
      <BackToTop />
      <OstralStory />
      <ReadProgress />
    </SitePage>
  );
}
