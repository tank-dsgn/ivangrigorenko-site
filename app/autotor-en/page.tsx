import { pageMetadata } from "@/lib/metadata";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import AutotorHero from "@/components/AutotorHero";
import AutotorScroll from "@/components/AutotorScroll";
import Body, { shell } from "@/components/generated/autotor-en";

export const metadata = pageMetadata({ path: "/autotor-en", title: "autotor.pl" });

export default function Page() {
  return (
    <SitePage lang="en" shell={shell}>
      <Body />
      <AutotorHero />
      <AutotorScroll />
      <BackToTop />
      <ReadProgress />
    </SitePage>
  );
}
