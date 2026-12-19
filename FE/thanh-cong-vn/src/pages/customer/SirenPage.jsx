import { useState, useEffect, useMemo } from "react";
import { useSearchParams, useParams } from "react-router-dom";
import { ProductListingLayout } from "../../components/common/customer/ProductListingLayout/ProductListingLayout";
import { SafetyCertificateOutlined, PhoneOutlined } from "@ant-design/icons";
import {
  useCustomerProductsQuery,
  prefetchCustomerProductsPage,
} from "../../hooks/queries/customerQueries";
import { getCachedCustomerCategories, findCategoryInTree } from "../../utils/categoriesCache";
import { Seo } from "../../components/common/Seo";
import { getProductPath } from "../../utils/slugUtils";

export function SirenPage() {
  const { param, slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeCategorySlug = param || slug || searchParams.get("type") || "all";
  const [categoryName, setCategoryName] = useState("");

  const pageFromUrl = parseInt(searchParams.get("page") || "1", 10);
  const currentPage = isNaN(pageFromUrl) || pageFromUrl < 1 ? 1 : pageFromUrl;
  const backendPage = Math.max(0, currentPage - 1);
  const isAllCategory = activeCategorySlug === "all";

  // Tải sản phẩm phân trang qua TanStack Query cache
  const { data: res, isLoading: loading } = useCustomerProductsQuery(
    backendPage,
    12,
    { enabled: isAllCategory }
  );

  const rawList = useMemo(() => {
    if (!res) return [];
    return Array.isArray(res)
      ? res
      : res?.data || res?.result || res?.content || [];
  }, [res]);

  const products = useMemo(
    () => (isAllCategory && Array.isArray(rawList) ? rawList : []),
    [isAllCategory, rawList]
  );

  const pagination = useMemo(() => {
    if (res?.pagination) {
      return {
        page: (res.pagination.page ?? backendPage) + 1,
        size: res.pagination.size ?? 12,
        total: res.pagination.totalElements ?? rawList.length,
        totalPages: res.pagination.totalPages ?? 1,
      };
    }
    return {
      page: currentPage,
      size: 12,
      total: rawList.length,
      totalPages: Math.ceil(rawList.length / 12) || 1,
    };
  }, [res, backendPage, currentPage, rawList.length]);

  // Prefetch trang kế tiếp (Next page) ở background để khi bấm là hiển thị tức thì
  useEffect(() => {
    if (isAllCategory && pagination.page < pagination.totalPages) {
      prefetchCustomerProductsPage(backendPage + 1, 12);
    }
  }, [isAllCategory, backendPage, pagination.page, pagination.totalPages]);

  // Tải tên danh mục để hiển thị breadcrumb và title thân thiện
  useEffect(() => {
    if (!activeCategorySlug || activeCategorySlug === "all") return undefined;
    let active = true;
    getCachedCustomerCategories()
      .then((treeRes) => {
        if (!active) return;
        const raw = treeRes?.data || treeRes?.result || treeRes || [];
        const found = findCategoryInTree(Array.isArray(raw) ? raw : [], activeCategorySlug);
        setCategoryName(found?.name || "");
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [activeCategorySlug]);

  const handlePageChange = (newPage) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (newPage === 1) {
        next.delete("page");
      } else {
        next.set("page", String(newPage));
      }
      return next;
    });
    window.scrollTo({ top: 200, behavior: "smooth" });
  };

  const guideCard = (
    <section className="tc-siren-guide-card" aria-label="Hướng dẫn lựa chọn còi hú báo động">
      <div className="tc-guide-header">

        <div>
          <h2>Hướng dẫn lựa chọn còi hú báo động cho dự án</h2>
          <p className="tc-guide-subtitle">
            4 tiêu chí kỹ thuật quan trọng khi chọn còi cho thủy điện, hồ chứa nước &amp; khu quân sự
          </p>
        </div>
      </div>

      <div className="tc-guide-body">
        <ul className="tc-guide-grid">
          <li>
            <strong>Bán kính âm thanh</strong>
            <span>Chọn công suất phát âm từ 1km đến 8km tùy địa hình cảnh báo xả lũ.</span>
          </li>
          <li>
            <strong>Công suất &amp; Điện áp</strong>
            <span>Còi cỡ lớn vận hành điện 3 pha 380V với dải công suất từ 3kW đến 10kW.</span>
          </li>
          <li>
            <strong>Tủ điều khiển GSM/4G/WIFI</strong>
            <span>Hỗ trợ kích hoạt từ xa qua điện thoại hoặc tích hợp hệ thống SCADA.</span>
          </li>
          <li>
            <strong>Hồ sơ CO/CQ gốc</strong>
            <span>Đầy đủ chứng nhận xuất xứ, chất lượng Lion King phục vụ nghiệm thu dự án.</span>
          </li>
        </ul>

        <div className="tc-guide-cta">
          <div className="tc-guide-cta-text">
            <strong>Cần tư vấn bản vẽ kỹ thuật &amp; báo giá dự án?</strong>
            <span>Kỹ sư Thành Công Việt Nam hỗ trợ khảo sát &amp; lên phương án 24/7</span>
          </div>
          <a href="tel:0865130088" className="tc-guide-phone-btn">
            <PhoneOutlined />
            <span>Hotline: 0865.130.088</span>
          </a>
        </div>
      </div>
    </section>
  );

  const resolvedCategoryName = activeCategorySlug && activeCategorySlug !== "all" ? categoryName : "";
  const searchQuery = (searchParams.get("search") || "").trim();
  const displayTitle = resolvedCategoryName || (activeCategorySlug !== "all" ? activeCategorySlug : "Danh sách sản phẩm");
  const basePath =
    activeCategorySlug && activeCategorySlug !== "all"
      ? `/san-pham/${activeCategorySlug}`
      : "/san-pham";
  const canonicalPath =
    isAllCategory && currentPage > 1 ? `${basePath}?page=${currentPage}` : basePath;
  const pageTitleText = resolvedCategoryName
    ? resolvedCategoryName
    : activeCategorySlug !== "all"
      ? displayTitle
      : currentPage > 1
        ? `Sản phẩm còi hú báo động - Trang ${currentPage}`
        : "Sản phẩm còi hú báo động & Thiết bị PCCC";
  const pageDescription = resolvedCategoryName
    ? `${resolvedCategoryName} chính hãng Lion King tại Thành Công Việt Nam — đầy đủ CO/CQ, bảo hành 24 tháng, giao hàng toàn quốc. Hotline 0865.130.088.`
    : "Danh mục còi hú báo động công suất lớn Lion King, còi báo xả lũ, thiết bị PCCC, máy thổi khí, đệm hơi cứu hộ chính hãng — Thành Công Việt Nam.";

  const sirenJsonLd = useMemo(() => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://coihubaodong.com";
    const graphs = [
      {
        "@context": "https://schema.org",
        "@type": "CollectionPage",
        name: pageTitleText,
        description: pageDescription,
        url: `${origin}${canonicalPath}`,
        inLanguage: "vi-VN",
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${origin}/` },
          { "@type": "ListItem", position: 2, name: "Sản phẩm", item: `${origin}/san-pham` },
          ...(activeCategorySlug && activeCategorySlug !== "all"
            ? [{ "@type": "ListItem", position: 3, name: displayTitle, item: `${origin}${basePath}` }]
            : []),
        ],
      },
    ];

    if (products.length > 0) {
      graphs.push({
        "@context": "https://schema.org",
        "@type": "ItemList",
        name: pageTitleText,
        numberOfItems: products.length,
        itemListElement: products.slice(0, 12).map((item, idx) => ({
          "@type": "ListItem",
          position: idx + 1,
          name: item.name,
          url: `${origin}${getProductPath(item)}`,
        })),
      });
    }

    return graphs;
  }, [pageTitleText, pageDescription, canonicalPath, activeCategorySlug, displayTitle, basePath, products]);

  return (
    <>
      <Seo
        title={searchQuery ? `Tìm kiếm: ${searchQuery}` : pageTitleText}
        description={pageDescription}
        path={canonicalPath}
        noindex={Boolean(searchQuery)}
        jsonLd={sirenJsonLd}
      />
      <ProductListingLayout
        pageTitle={displayTitle}
        breadcrumbItems={[
          { label: "Trang chủ", path: "/" },
          { label: "Sản phẩm", path: "/san-pham" },
          ...(activeCategorySlug && activeCategorySlug !== "all"
            ? [{ label: resolvedCategoryName || activeCategorySlug, path: null }]
            : []),
        ]}
        defaultCategoryId={activeCategorySlug}
        products={products}
        loading={loading}
        pageSize={12}
        totalItems={pagination.total}
        currentPage={pagination.page}
        onPageChange={handlePageChange}
        guideCard={guideCard}
      />
    </>
  );
}
