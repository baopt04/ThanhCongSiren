import { useState, useMemo, lazy, Suspense } from "react";
import { Link } from "react-router-dom";
import { HeroBanner } from "../../components/common/customer/home/HeroBanner";
import { InfoStrip } from "../../components/common/customer/home/InfoStrip";
import { ProductSection } from "../../components/common/customer/home/ProductSection";
import { ProjectsSection } from "../../components/common/customer/home/ProjectsSection";
import { NewsSection } from "../../components/common/customer/home/NewsSection";
import { PartnersSection } from "../../components/common/customer/home/PartnersSection";
import { FastQuoteBanner } from "../../components/common/customer/home/FastQuoteBanner";
import {
  useHomeSectionsQuery,
  useCategoryProductsBySlugQuery,
} from "../../hooks/queries/customerQueries";
import { usePrefetchNextPages } from "../../hooks/usePrefetchNextPages";
import { Seo } from "../../components/common/Seo";
import { getProductPath } from "../../utils/slugUtils";
import "./HomePage.css";

const QuoteModal = lazy(() =>
  import("../../components/common/customer/QuoteModal/QuoteModal").then((m) => ({
    default: m.QuoteModal,
  }))
);

export function HomePage() {
  usePrefetchNextPages();
  const { data: sections = [], isLoading: loading } = useHomeSectionsQuery();
  const { data: largeSirenProducts = [], isLoading: loadingLargeSirens } =
    useCategoryProductsBySlugQuery("coi-bao-dong-co-lon");
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  // Match API sections if available
  const { sirenProducts, blowerProducts, mattressProducts } = useMemo(() => {
    if (!sections || sections.length === 0) {
      return { sirenProducts: [], blowerProducts: [], mattressProducts: [] };
    }

    const sirens =
      sections.find(
        (s) =>
          s.categorySlug?.includes("coi") ||
          s.categoryName?.toLowerCase().includes("còi")
      )?.products || [];

    const blowers =
      sections.find(
        (s) =>
          s.categorySlug?.includes("thoi") ||
          s.categoryName?.toLowerCase().includes("thổi") ||
          s.categoryName?.toLowerCase().includes("quạt")
      )?.products || [];

    const mattress =
      sections.find(
        (s) =>
          s.categorySlug?.includes("dem") ||
          s.categoryName?.toLowerCase().includes("đệm")
      )?.products || [];

    return { sirenProducts: sirens, blowerProducts: blowers, mattressProducts: mattress };
  }, [sections]);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const homeJsonLd = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://coihubaodong.com";
    const featured = [
      ...(largeSirenProducts || []).slice(0, 4),
      ...(sirenProducts || []).slice(0, 4),
      ...(blowerProducts || []).slice(0, 2),
      ...(mattressProducts || []).slice(0, 2),
    ];
    const uniqueFeatured = [];
    const seenIds = new Set();
    for (const p of featured) {
      const key = p?.id || p?.slug || p?.name;
      if (key && !seenIds.has(key)) {
        seenIds.add(key);
        uniqueFeatured.push(p);
      }
    }

    const graphs = [
      {
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: "Còi hú báo động công suất lớn & Thiết bị PCCC Lion King | Thành Công Việt Nam",
        url: `${origin}/`,
        description:
          "Công ty TNHH Thành Công Việt Nam — đại lý ủy quyền Lion King. Chuyên còi hú báo động công suất lớn, còi báo xả lũ thủy điện, thiết bị PCCC, máy thổi khí và đệm hơi cứu hộ.",
        inLanguage: "vi-VN",
      },
    ];

    if (uniqueFeatured.length > 0) {
      graphs.push({
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: "Sản phẩm nổi bật Thành Công Việt Nam",
        itemListElement: uniqueFeatured.map((item, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: item.name,
          url: `${origin}${getProductPath(item)}`,
        })),
      });
    }

    return graphs;
  }, [largeSirenProducts, sirenProducts, blowerProducts, mattressProducts]);

  return (
    <>
      <Seo
        title="Còi hú báo động công suất lớn & Thiết bị PCCC Lion King"
        description="Công ty TNHH Thành Công Việt Nam — đại lý ủy quyền Lion King. Còi hú báo động công suất lớn, còi báo xả lũ, thiết bị PCCC, máy thổi khí, đệm hơi. Hotline 0865 130 088"
        keywords="còi hú báo động, còi báo động công suất lớn, còi hú Lion King, còi báo xả lũ thủy điện, thiết bị PCCC, máy thổi khí PCCC, đệm hơi cứu hộ, Thành Công Việt Nam"
        path="/"
        jsonLd={homeJsonLd}
      />

      {/* Semantic H1 heading for SEO & Accessibility */}
      <h1 className="tc-sr-only">
        Còi hú báo động &amp; Thiết bị PCCC Thành Công Việt Nam - Đại lý ủy quyền Lion King
      </h1>

      {/* 1. Hero 2-column card matching mockup */}
      <HeroBanner onOpenQuote={() => setQuoteModalOpen(true)} />

      {/* 2. 4 Value Proposition Badges */}
      <InfoStrip />

      {/* 3. Category Filter Section ("Danh mục sản phẩm") matching mockup */}
      <section className="tc-home-cat-filter-section">
        <div className="tc-home-cat-filter-container">
          <div className="tc-section-title-wrap">
            <span className="tc-title-indicator" />
            <h2 className="tc-section-title-text">Danh mục sản phẩm</h2>
          </div>
          <div className="tc-home-cat-pills-row">
            <button
              type="button"
              className="tc-home-cat-pill-btn"
              onClick={() => scrollToSection("section-coi-bao-dong-co-lon")}
            >
              Còi báo động
            </button>
            <button
              type="button"
              className="tc-home-cat-pill-btn"
              onClick={() => scrollToSection("section-coi-bao-dong-quay-tay")}
            >
              Còi quay tay
            </button>
            <button
              type="button"
              className="tc-home-cat-pill-btn"
              onClick={() => scrollToSection("section-may-thoi-khi")}
            >
              Máy thổi khí
            </button>
            <button
              type="button"
              className="tc-home-cat-pill-btn"
              onClick={() => scrollToSection("section-dem-hoi-cuu-ho-cuu-nan")}
            >
              Đệm hơi
            </button>
            <Link
              to="/san-pham/thiet-bi-bao-chay"
              className="tc-home-cat-pill-btn"
            >
              Thiết bị báo cháy
            </Link>
          </div>
        </div>
      </section>

      {/* 4. Section: Còi báo động (Cỡ lớn - coi-bao-dong-co-lon) */}
      <ProductSection
        title="Còi báo động"
        categorySlug="coi-bao-dong-co-lon"
        products={largeSirenProducts}
        showButton={true}
        loading={loadingLargeSirens}
        isScrollableOnMobile={false}
      />

      {/* 4b. Section: Còi báo động quay tay */}
      <ProductSection
        title="Còi báo động quay tay"
        categorySlug="coi-bao-dong-quay-tay"
        products={sirenProducts}
        showButton={true}
        loading={loading}
        isScrollableOnMobile={true}
      />

      {/* 5. Section: Máy thổi khí (Cuộn ngang trên mobile) */}
      <ProductSection
        title="Máy thổi khí"
        categorySlug="may-thoi-khi"
        products={blowerProducts}
        showButton={true}
        loading={loading}
        isScrollableOnMobile={true}
      />

      {/* 6. Section: Đệm hơi (Cuộn ngang trên mobile) */}
      <ProductSection
        title="Đệm hơi"
        categorySlug="dem-hoi-cuu-ho-cuu-nan"
        products={mattressProducts}
        showButton={true}
        loading={loading}
        isScrollableOnMobile={true}
      />

      {/* 8. Section: Tin tức (Matching mockup Ảnh 2) */}
      <NewsSection />

      {/* 9. Section: Các đối tác lâu năm của công ty */}
      <PartnersSection />

      {/* 10. Section: Cần báo giá nhanh? (Inline callout card matching mockup) */}
      <FastQuoteBanner />

      {/* Quick Quote Modal loaded on-demand */}
      {quoteModalOpen && (
        <Suspense fallback={null}>
          <QuoteModal
            isOpen={quoteModalOpen}
            onClose={() => setQuoteModalOpen(false)}
          />
        </Suspense>
      )}
    </>
  );
}
