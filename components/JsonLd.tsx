import { SITE_URL, findPage } from "@/lib/pages";
import { ogImage } from "@/lib/metadata";
import { seo } from "@/lib/seo";
import { homeHref, socials } from "@/lib/site";

/**
 * Structured data for search engines (SEO, 22.12): who the author is, with the
 * links to the profiles, and what the page is. Home names the site and the
 * person, About is the person's profile page, a case is a work by that person
 * with the path to it. Nothing here shows on the page.
 */
export default function JsonLd({ path }: { path: string }) {
  const page = findPage(path);
  const own = seo[path];
  if (!page || !own) return null;
  const ru = page.lang === "ru";
  const url = `${SITE_URL}${path === "/" ? "" : path}`;
  const personId = `${SITE_URL}/#person`;
  const person = {
    "@type": "Person",
    "@id": personId,
    name: ru ? "Иван Григоренко" : "Ivan Grigorenko",
    alternateName: ru ? "Ivan Grigorenko" : "Иван Григоренко",
    jobTitle: ru ? "UX/UI дизайнер" : "UX/UI Designer",
    url: SITE_URL,
    sameAs: socials.map((s) => s.href),
  };
  const base = { url, name: own.title, description: own.description, inLanguage: page.lang };
  const graph =
    path === "/" || path === "/home-ru"
      ? [{ "@type": "WebSite", "@id": `${SITE_URL}/#website`, ...base, author: { "@id": personId } }, person]
      : path.startsWith("/about")
        ? [{ "@type": "ProfilePage", ...base, mainEntity: { "@id": personId } }, person]
        : [
            { "@type": "CreativeWork", ...base, image: ogImage(path).url, author: { "@id": personId }, creator: { "@id": personId } },
            {
              "@type": "BreadcrumbList",
              itemListElement: [
                { "@type": "ListItem", position: 1, name: ru ? "Проекты" : "Work", item: `${SITE_URL}${homeHref(page.lang) === "/" ? "" : homeHref(page.lang)}` },
                { "@type": "ListItem", position: 2, name: own.title.split(" — ")[0], item: url },
              ],
            },
            person,
          ];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") }}
    />
  );
}
