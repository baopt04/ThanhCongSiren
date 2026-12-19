import { useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { ProductListingLayout } from "../../components/common/customer/ProductListingLayout/ProductListingLayout";
import { SafetyCertificateOutlined, PhoneOutlined } from "@ant-design/icons";
import { useAllCustomerProductsQuery } from "../../hooks/queries/customerQueries";
import { Seo } from "../../components/common/Seo";
import { getProductPath } from "../../utils/slugUtils";

function isBlowerProduct(p) {
  const cat = (p.categoryName || "").toLowerCase();
  const name = (p.name || "").toLowerCase();
  return (
    cat.includes("thổi") ||
    cat.includes("thoi") ||
    cat.includes("hút khói") ||
    cat.includes("hut khoi") ||
    cat.includes("quạt") ||
    cat.includes("quat") ||
    name.includes("thổi khí") ||
    name.includes("thoi khi") ||
    name.includes("hút khói") ||
    name.includes("hut khoi") ||
    name.includes("máy thổi") ||
    name.includes("may thoi")
  );
}

export function AirBlowerPage() {
  const [searchParams] = useSearchParams();
  const typeParam = searchParams.get("type") || "all";

  const { data: res, isLoading: loading } = useAllCustomerProductsQuery();

  const products = useMemo(() => {
    const rawList = Array.isArray(res)
      ? res
      : res?.data || res?.result || res?.content || [];
    const list = Array.isArray(rawList) ? rawList : [];
    return list.filter(isBlowerProduct);
  }, [res]);

  const guideCard = (
    <div className="tc-siren-guide-card">
      <div className="tc-guide-header">
        <SafetyCertificateOutlined className="tc-guide-ic" />
        <h2>HƯỚNG DẪN LỰA CHỌN MÁY THỔI KHÍ PCCC</h2>
      </div>
      <div className="tc-guide-body">
        <p>
          Máy thổi khí PCCC trang bị động cơ xăng hoặc áp lực nước giúp xua tan khói độc tại hiện trường đám cháy và thông gió công trình ngầm.
        </p>
        <div className="tc-guide-cta">
          <span>Tư vấn kỹ thuật chọn máy thổi khí:</span>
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
        name: "Máy thổi khí & quạt hút khói PCCC",
        url: `${origin}/may-thoi-khi`,
        description: "Máy thổi khí PCCC, quạt hút khói di động cho cảnh sát PCCC & CNCH — Thành Công Việt Nam.",
        inLanguage: "vi-VN",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${origin}/` },
          { "@type": "ListItem", position: 2, name: "Máy thổi khí & Quạt hút khói", item: `${origin}/may-thoi-khi` },
        ],
      },
      ...(products.length > 0
        ? [
          {
            "@context": "https://schema.org",
            "@type": "ItemList",
            name: "Máy thổi khí & Quạt hút khói PCCC",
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
        title="Máy thổi khí & quạt hút khói PCCC"
        description="Máy thổi khí PCCC, quạt hút khói di động cho cảnh sát PCCC & CNCH — Thành Công Việt Nam."
        keywords="máy thổi khí PCCC, quạt hút khói di động, quạt hút khói chữa cháy, thiết bị CNCH"
        path="/may-thoi-khi"
        jsonLd={seoJsonLd}
      />
      <ProductListingLayout
        pageTitle="Máy thổi khí & Quạt hút khói"
        breadcrumbItems={[
          { label: "Trang chủ", path: "/" },
          { label: "Máy thổi khí & Quạt hút khói", path: null },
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
