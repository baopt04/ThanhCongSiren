import { useEffect } from "react";

const SITE_NAME = "Thành Công Việt Nam";
const DEFAULT_DESCRIPTION =
  "Công ty TNHH Thành Công Việt Nam — đại lý ủy quyền Lion King. Còi hú báo động công suất lớn, thiết bị PCCC, tủ điều khiển GSM/4G. Hotline 0865.130.088";

function upsertMeta(attr, key, content) {
  if (!content) return;
  let el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement("meta");
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute("content", content);
}

/**
 * Cập nhật title, meta SEO, Open Graph, canonical và JSON-LD structured data cho từng trang (SPA).
 */
export function Seo({
  title,
  description = DEFAULT_DESCRIPTION,
  path = "",
  image = "/logo.png",
  type = "website",
  keywords = "",
  noindex = false,
  jsonLd = null,
}) {
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : "";

  useEffect(() => {
    const origin = window.location.origin;
    const fullTitle = title ? `${title} | ${SITE_NAME}` : SITE_NAME;
    const ogImage = image.startsWith("http")
      ? image
      : `${origin}${image.startsWith("/") ? "" : "/"}${image}`;
    const canonicalHref = `${origin}${path || window.location.pathname}`;

    document.title = fullTitle;

    upsertMeta("name", "description", description);
    if (keywords) {
      upsertMeta("name", "keywords", keywords);
    }
    upsertMeta("name", "robots", noindex ? "noindex,nofollow" : "index,follow");
    upsertMeta("property", "og:title", fullTitle);
    upsertMeta("property", "og:description", description);
    upsertMeta("property", "og:type", type);
    upsertMeta("property", "og:locale", "vi_VN");
    upsertMeta("property", "og:url", canonicalHref);
    upsertMeta("property", "og:image", ogImage);
    upsertMeta("name", "twitter:card", "summary_large_image");
    upsertMeta("name", "twitter:title", fullTitle);
    upsertMeta("name", "twitter:description", description);
    upsertMeta("name", "twitter:image", ogImage);

    let link = document.head.querySelector('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.setAttribute("rel", "canonical");
      document.head.appendChild(link);
    }
    link.setAttribute("href", canonicalHref);

    let ldScript = document.head.querySelector('script[data-seo-jsonld="true"]');
    if (jsonLdString) {
      if (!ldScript) {
        ldScript = document.createElement("script");
        ldScript.setAttribute("type", "application/ld+json");
        ldScript.setAttribute("data-seo-jsonld", "true");
        document.head.appendChild(ldScript);
      }
      ldScript.textContent = jsonLdString;
    } else if (ldScript) {
      ldScript.remove();
    }

    return () => {
      const activeLd = document.head.querySelector('script[data-seo-jsonld="true"]');
      if (activeLd && jsonLdString) {
        activeLd.remove();
      }
    };
  }, [title, description, path, image, type, keywords, noindex, jsonLdString]);

  return null;
}

export { SITE_NAME, DEFAULT_DESCRIPTION };
