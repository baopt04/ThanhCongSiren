import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ProductListingLayout } from "../../components/common/customer/ProductListingLayout/ProductListingLayout";
import { SafetyCertificateOutlined, PhoneOutlined } from "@ant-design/icons";
import { useAllCustomerProductsQuery } from "../../hooks/queries/customerQueries";
import { Seo } from "../../components/common/Seo";
import { getProductPath } from "../../utils/slugUtils";

function isRescueMattressProduct(p) {
  const cat = (p.categoryName || "").toLowerCase();
  const name = (p.name || "").toLowerCase();
  return (
    cat.includes("đệm") ||
    cat.includes("dem") ||
    cat.includes("cứu hộ") ||
    cat.includes("cuu ho") ||
    cat.includes("cứu nạn") ||
    cat.includes("cuu nan") ||
    name.includes("đệm hơi") ||
    name.includes("dem hoi") ||
    name.includes("cứu hộ") ||
    name.includes("cuu ho")
  );
}

export function AirMattressPage() {
  const [searchParams] = useSearchParams();
  const typeParam = searchParams.get("type") || "all";

  const { data: res, isLoading: loading } = useAllCustomerProductsQuery();

  const products = useMemo(() => {
    const rawList = Array.isArray(res)
      ? res
      : res?.data || res?.result || res?.content || [];
    const list = Array.isArray(rawList) ? rawList : [];
    return list.filter(isRescueMattressProduct);
  }, [res]);

  const guideCard = (
    <div className="tc-siren-guide-card">
      <div className="tc-guide-header">
        <SafetyCertificateOutlined className="tc-guide-ic" />
        <h2>ĐỆM HƠI CỨU HỘ CỨU NẠN</h2>
      </div>
      <div className="tc-guide-body">
        <p>
          Đệm hơi cứu hộ cứu nạn giúp lực lượng PCCC & CNCH sơ tán an toàn từ nhà cao tầng khi xảy ra sự cố.
        </p>
        <div className="tc-guide-cta">
          <span>Tư vấn thiết bị cứu hộ:</span>
          <a href="tel:0865130088" className="tc-guide-phone-btn">
            <PhoneOutlined /> Gọi Hotline: 0865.130.088
          </a>
        </div>
      </div>
    </div>
  );

  const seoJsonLd = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://coihubaodong.com";
    return [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: "Đệm hơi cứu hộ cứu nạn",
        url: `${origin}/dem-hoi-cuu-ho-cuu-nan`,
        description: "Đệm hơi cứu hộ cứu nạn PCCC & CNCH — Công ty TNHH Thành Công Việt Nam.",
        inLanguage: "vi-VN",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${origin}/` },
          { "@type": "ListItem", position: 2, name: "Đệm hơi cứu hộ cứu nạn", item: `${origin}/dem-hoi-cuu-ho-cuu-nan` },
        ],
      },
      ...(products.length > 0
        ? [
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Đệm hơi cứu hộ cứu nạn",
            itemListElement: products.slice(0, 12).map((item, idx) => ({
              "@type": "ListItem",
              position: idx + 1,
              name: item.name,
              url: `${origin}${getProductPath(item)}`,
            })),
          },
        ]
        : []),
    ];
  }, [products]);

  return (
    <>
      <Seo
        title="Đệm hơi cứu hộ cứu nạn"
        description="Đệm hơi cứu hộ cứu nạn PCCC & CNCH — Công ty TNHH Thành Công Việt Nam."
        keywords="đệm hơi cứu hộ, đệm hơi cứu nạn nhà cao tầng, thiết bị CNCH PCCC"
        path="/dem-hoi-cuu-ho-cuu-nan"
        jsonLd={seoJsonLd}
      />
      <ProductListingLayout
        pageTitle="Đệm hơi cứu hộ cứu nạn"
        breadcrumbItems={[
          { label: "Trang chủ", path: "/" },
          { label: "Đệm hơi cứu hộ cứu nạn", path: null },
        ]}
        defaultCategoryId={typeParam}
        products={products}
        loading={loading}
        pageSize={12}
        guideCard={guideCard}
      />
    </>
  );
}
