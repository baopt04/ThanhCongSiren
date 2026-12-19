import News from "../../components/common/customer/News/News";
import { Link } from "react-router-dom";
import { Seo } from "../../components/common/Seo";
import "./NewsPage.css";

export function NewsPage() {
  const origin = typeof window !== "undefined" ? window.location.origin : "https://coihubaodong.com";
  const newsJsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "Blog",
      name: "Tin tức PCCC & còi hú báo động | Thành Công Việt Nam",
      url: `${origin}/tin-tuc`,
      description: "Tin tức, hướng dẫn kỹ thuật và kiến thức PCCC từ Công ty TNHH Thành Công Việt Nam.",
      inLanguage: "vi-VN",
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${origin}/` },
        { "@type": "ListItem", position: 2, name: "Tin tức", item: `${origin}/tin-tuc` },
      ],
    },
  ];

  return (
    <div className="news-page">
      <Seo
        title="Tin tức PCCC & còi hú báo động"
        description="Tin tức, hướng dẫn kỹ thuật và kiến thức PCCC từ Công ty TNHH Thành Công Việt Nam."
        keywords="tin tức PCCC, kiến thức còi hú báo động, giải pháp báo động xả lũ, Lion King"
        path="/tin-tuc"
        jsonLd={newsJsonLd}
      />
      {/* Breadcrumb */}
      <div className="news-page-breadcrumb">
        <div className="news-page-breadcrumb-inner">
          <Link to="/">Trang chủ</Link>
          <span className="news-page-sep">/</span>
          <span>Tin tức</span>
        </div>
      </div>

      <News />
    </div>
  );
}