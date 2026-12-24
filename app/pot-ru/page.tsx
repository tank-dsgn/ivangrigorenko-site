import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import ReadProgress from "@/components/ReadProgress";
import BackToTop from "@/components/BackToTop";
import PotHero from "@/components/PotHero";
import PotBands from "@/components/PotBands";
import PotScenarios from "@/components/PotScenarios";
import PotTouch from "@/components/PotTouch";
import Body, { shell } from "@/components/generated/pot-ru";

export const metadata = pageMetadata({ path: "/pot-ru", title: "POT" });

export default function Page() {
  return (
    <SitePage lang="ru" shell={shell}>
      <JsonLd path="/pot-ru" />
      <Body />
      <PotHero ru />
      <PotBands />
      <PotScenarios ru />
      <PotTouch />
      <BackToTop label="Наверх" />
      <ReadProgress />
    </SitePage>
  );
}
