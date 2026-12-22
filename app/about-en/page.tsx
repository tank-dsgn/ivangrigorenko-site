import { pageMetadata } from "@/lib/metadata";
import JsonLd from "@/components/JsonLd";
import SitePage from "@/components/SitePage";
import Body, { shell } from "@/components/generated/about-en";

export const metadata = pageMetadata({ path: "/about-en", title: "About" });

export default function Page() {
  return (
    <SitePage lang="en" shell={shell} active="about">
      <JsonLd path="/about-en" />
      <Body />
    </SitePage>
  );
}
