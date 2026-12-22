import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import PotHero from "@/components/PotHero";
import PotBands from "@/components/PotBands";
import PotScenarios from "@/components/PotScenarios";
import PotTouch from "@/components/PotTouch";
import Body, { shell } from "@/components/generated/pot-en";

export const metadata = pageMetadata({ path: "/pot-en", title: "POT" });

export default function Page() {
  return (
    <SitePage lang="en" shell={shell}>
      <JsonLd path="/pot-en" />
      <Body />
      <PotHero />
      <PotBands />
      <PotScenarios />
      <PotTouch />
      <BackToTop />
      <ReadProgress />
    </SitePage>
  );
}
