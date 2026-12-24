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

function removeMeta(attr, key) {
  const el = document.head.querySelector(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

function removeLinkRel(rel) {
  const el = document.head.querySelector(`link[rel="${rel}"]`);
  if (el) el.remove();
}

function upsertLinkRel(rel, href) {
  if (!href) {
    removeLinkRel(rel);
    return;
  }
  let el = document.head.querySelector(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement("link");
    el.setAttribute("rel", rel);
    document.head.appendChild(el);
  }
  el.setAttribute("href", href);
}

function buildCanonicalHref(origin, path) {
  const rawPath = path || (window.location.pathname + window.location.search);
  const [pathnamePart, searchPart = ""] = rawPath.split("?");
  const normalizedPath =
    pathnamePart.length > 1 ? pathnamePart.replace(/\/+$/, "") : pathnamePart || "/";

  if (!searchPart) {
    return `${origin}${normalizedPath}`;
  }

  const params = new URLSearchParams(searchPart);
  ["fbclid", "gclid", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"].forEach(
    (k) => params.delete(k)
  );
  const qs = params.toString();
  return `${origin}${normalizedPath}${qs ? `?${qs}` : ""}`;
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
  publishedTime = "",
  modifiedTime = "",
  prevPath = "",
  nextPath = "",
  jsonLd = null,
}) {
  const jsonLdString = jsonLd ? JSON.stringify(jsonLd) : "";

  useEffect(() => {
    const origin = window.location.origin;
    const trimmedTitle = title ? String(title).trim() : "";
    const hasBrandSuffix =
      trimmedTitle.toLowerCase().includes(SITE_NAME.toLowerCase());
    const fullTitle = !trimmedTitle
      ? SITE_NAME
      : hasBrandSuffix
        ? trimmedTitle
        : `${trimmedTitle} | ${SITE_NAME}`;

    const ogImage = image.startsWith("http")
      ? image
      : `${origin}${image.startsWith("/") ? "" : "/"}${image}`;
    const canonicalHref = buildCanonicalHref(origin, path);

    document.title = fullTitle;

    upsertMeta("name", "description", description);
    if (keywords) {
      upsertMeta("name", "keywords", keywords);
    } else {
      removeMeta("name", "keywords");
    }

    upsertMeta(
      "name",
      "robots",
      noindex
        ? "noindex,nofollow"
        : "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1"
    );

    upsertMeta("property", "og:site_name", SITE_NAME);
    upsertMeta("property", "og:title", fullTitle);
    upsertMeta("property", "og:description", description);
    upsertMeta("property", "og:type", type);
    upsertMeta("property", "og:locale", "vi_VN");
    upsertMeta("property", "og:url", canonicalHref);
    upsertMeta("property", "og:image", ogImage);
    upsertMeta("property", "og:image:alt", fullTitle);

    if (type === "article" && publishedTime) {
      upsertMeta("property", "article:published_time", publishedTime);
    } else {
      removeMeta("property", "article:published_time");
    }

    if (type === "article" && modifiedTime) {
      upsertMeta("property", "article:modified_time", modifiedTime);
    } else {
      removeMeta("property", "article:modified_time");
    }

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

    upsertLinkRel("prev", prevPath ? buildCanonicalHref(origin, prevPath) : "");
    upsertLinkRel("next", nextPath ? buildCanonicalHref(origin, nextPath) : "");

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
      removeLinkRel("prev");
      removeLinkRel("next");
    };
  }, [title, description, path, image, type, keywords, noindex, publishedTime, modifiedTime, prevPath, nextPath, jsonLdString]);

  return null;
}

export { SITE_NAME, DEFAULT_DESCRIPTION };
