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

const HOME_FAQS = [
  {
    key: "faq-siren-apps",
    question: "Còi hú báo động công suất lớn Lion King thường dùng cho những công trình nào?",
    answer:
      "Còi hú động cơ điện Lion King công suất lớn (3kW–15kW, độ ồn 123–140dB, tầm vang 1–8km) được lắp đặt phổ biến cho hệ thống cảnh báo xả lũ hồ chứa thủy điện, khu vực phòng không quân đội, khu công nghiệp, cảng biển và khu khai thác khoáng sản.",
  },
  {
    key: "faq-voltage-choice",
    question: "Nên chọn còi báo động dùng điện 220V hay 380V và có tủ điều khiển từ xa không?",
    answer:
      "Các dòng còi cỡ nhỏ và tầm trung dùng điện 1 pha 220V phù hợp nhà xưởng, trường học; dòng công suất lớn từ 3kW trở lên sử dụng điện 3 pha 380V để đảm bảo lực quay và tuổi thọ động cơ. Thành Công Việt Nam cung cấp kèm tủ điều khiển GSM/4G kích hoạt qua điện thoại và tích hợp SCADA.",
  },
  {
    key: "faq-warranty-cocq",
    question: "Sản phẩm tại Thành Công Việt Nam có đầy đủ CO/CQ và bảo hành bao lâu?",
    answer:
      "Tất cả sản phẩm còi báo động Lion King, máy thổi khí và đệm hơi cứu hộ đều nhập khẩu chính hãng, cấp đầy đủ chứng nhận xuất xứ (CO), chứng nhận chất lượng (CQ), hóa đơn VAT và bảo hành chính hãng 12 tháng, hỗ trợ kỹ thuật trọn đời.",
  },
  {
    key: "faq-shipping-payment",
    question: "Công ty có giao hàng toàn quốc và hỗ trợ tư vấn lắp đặt tận nơi không?",
    answer:
      "Chúng tôi hỗ trợ vận chuyển toàn quốc với đóng gói an toàn, gửi sơ đồ đấu nối kỹ thuật chi tiết và tư vấn lắp đặt 24/7 qua hotline 0865.130.088. Khách hàng mua còi báo động thanh toán trước 100% giá trị đơn hàng trước khi xuất kho.",
  },
];

export function HomePage() {
  usePrefetchNextPages();
  const { data: sections = [], isLoading: loading } = useHomeSectionsQuery();
  const { data: largeSirenProducts = [], isLoading: loadingLargeSirens } =
    useCategoryProductsBySlugQuery("coi-bao-dong-co-lon");
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [openFaqKeys, setOpenFaqKeys] = useState({});

  const toggleHomeFaq = (key) => {
    setOpenFaqKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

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

    graphs.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: HOME_FAQS.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: {
          "@type": "Answer",
          text: faq.answer,
        },
      })),
    });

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

      {/* 1. Hero 2-column card matching mockup */}
      <HeroBanner onOpenQuote={() => setQuoteModalOpen(true)} />

      {/* Semantic visible H1 band for Google SEO & Clear Value Proposition */}
      <section className="tc-home-seo-hero-bar">
        <div className="tc-home-seo-hero-inner">
          <h1 className="tc-home-main-h1">
            Còi hú báo động công suất lớn &amp; Thiết bị PCCC Lion King
          </h1>
          <p className="tc-home-main-subtitle">
            Công ty TNHH Thành Công Việt Nam — Đại lý ủy quyền chính hãng, đầy đủ CO/CQ, bảo hành 12 tháng, giao hàng toàn quốc. Hotline{" "}
            <a href="tel:0865130088">0865.130.088</a>
          </p>
        </div>
      </section>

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

      {/* 9b. Section SEO: Giải pháp & Câu hỏi thường gặp */}
      <section className="tc-home-faq-section" aria-labelledby="tc-home-faq-heading">
        <div className="tc-home-faq-container">
          <div className="tc-section-header-modern">
            <div className="tc-section-title-wrap">
              <span className="tc-title-indicator" />
              <h2 id="tc-home-faq-heading" className="tc-section-title-text">
                Giải pháp Lion King chính hãng &amp; Câu hỏi thường gặp
              </h2>
            </div>
            <Link to="/san-pham" className="tc-section-more-link" aria-label="Xem toàn bộ danh mục sản phẩm">
              Xem danh mục →
            </Link>
          </div>

          <div className="tc-home-faq-links" aria-label="Danh mục giải pháp phổ biến">
            <Link to="/san-pham/coi-bao-dong-co-lon" className="tc-home-faq-link-pill">
              Còi báo động cỡ lớn 380V
            </Link>
            <Link to="/san-pham/coi-bao-dong-quay-tay" className="tc-home-faq-link-pill">
              Còi báo động quay tay
            </Link>
            <Link to="/san-pham/coi-bao-dong-co-nho" className="tc-home-faq-link-pill">
              Còi báo động cỡ nhỏ 220V
            </Link>
            <Link to="/san-pham/tu-dieu-khien" className="tc-home-faq-link-pill">
              Tủ điều khiển GSM/4G
            </Link>
            <Link to="/san-pham/may-thoi-khi" className="tc-home-faq-link-pill">
              Máy thổi khí PCCC
            </Link>
            <Link to="/san-pham/dem-hoi-cuu-ho-cuu-nan" className="tc-home-faq-link-pill">
              Đệm hơi cứu hộ cứu nạn
            </Link>
            <Link to="/san-pham/thiet-bi-bao-chay" className="tc-home-faq-link-pill">
              Thiết bị báo cháy
            </Link>
          </div>

          <div className="tc-home-faq-list">
            {HOME_FAQS.map((item) => {
              const isOpen = Boolean(openFaqKeys[item.key]);
              return (
                <div key={item.key} className={`tc-home-faq-item ${isOpen ? "is-open" : ""}`}>
                  <button
                    type="button"
                    className="tc-home-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => toggleHomeFaq(item.key)}
                  >
                    <h3 className="tc-home-faq-question">{item.question}</h3>
                    <span className="tc-home-faq-chevron" aria-hidden="true">
                      {isOpen ? "−" : "+"}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="tc-home-faq-answer">
                      <p>{item.answer}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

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
