import { memo, useState } from "react";
import { Link } from "react-router-dom";
import "./ProductSection.css";
import { PLACEHOLDER_IMAGE } from "../../../../utils/placeholder";
import { optimizeCloudinary, cloudinarySrcSet } from "../../../../utils/cloudinary";
import { toSlug } from "../../../../utils/slugUtils";
import { startFaviconSpinner } from "../../../../utils/faviconSpinner";
import { preloadRouteChunks } from "../../../../utils/preloadChunks";
import { prefetchProductDetail } from "../../../../hooks/queries/customerQueries";

const getCardImage = (product) => {
  let img = null;
  if (product.image && typeof product.image === "string") img = product.image;
  else if (Array.isArray(product.image) && product.image.length > 0) {
    const primary = product.image.find(
      (item) => item.isPrimary === 1 || item.isPrimary === true || item.isPrimary === "1"
    );
    img = primary?.imageUrl || product.image[0]?.imageUrl || null;
  } else if (product.images?.imageUrl) img = product.images.imageUrl;
  else if (product.imageUrl) img = product.imageUrl;
  else if (product.thumbnail) img = product.thumbnail;
  if (!img) img = PLACEHOLDER_IMAGE;
  return optimizeCloudinary(img, 320);
};

const formatCardPrice = (price) => {
  if (price === null || price === undefined || price === "") return "Liên hệ báo giá";
  const num = Number(price);
  if (!isNaN(num)) {
    return num > 0 ? `${num.toLocaleString("vi-VN")} VNĐ` : "Liên hệ báo giá";
  }
  const str = String(price).trim();
  if (!str || /liên hệ/i.test(str)) return "Liên hệ báo giá";
  return /vn[dđ]/i.test(str) ? str : `${str} VNĐ`;
};

export const ProductSection = memo(function ProductSection({
  title,
  categorySlug,
  products = [],
  fallbackProducts = [],
  showButton = true,
  loading = false,
  isScrollableOnMobile = false,
}) {
  const targetSlug = categorySlug || "all";
  const viewAllPath = targetSlug === "all" ? "/san-pham" : `/san-pham/${targetSlug}`;
  const [scrollProgress, setScrollProgress] = useState(0);

  const handleScroll = (e) => {
    const { scrollLeft, scrollWidth, clientWidth } = e.currentTarget;
    const maxScroll = scrollWidth - clientWidth;
    if (maxScroll > 0) {
      const progress = Math.min(Math.max(scrollLeft / maxScroll, 0), 1);
      setScrollProgress(progress);
    }
  };

  // Chỉ hiển thị dữ liệu thật mới nhất từ API; khi đang tải chưa có dữ liệu thì render Skeleton thay cho dữ liệu cứng
  const liveItems = Array.isArray(products) ? products.slice(0, 4) : [];
  if (loading && liveItems.length === 0) {
    return (
      <ProductSectionSkeleton
        title={title}
        isScrollableOnMobile={isScrollableOnMobile}
      />
    );
  }

  const displayItems = liveItems.length > 0 ? liveItems : fallbackProducts.slice(0, 4);

  if (!loading && displayItems.length === 0) {
    return null;
  }

  return (
    <section className="tc-home-section" id={`section-${targetSlug}`}>
      <div className="tc-section-container">
        {/* Section Header with red vertical bar indicator */}
        <div className="tc-section-header-modern">
          <div className="tc-section-title-wrap">
            <span className="tc-title-indicator" />
            <h2 className="tc-section-title-text">{title || "Sản phẩm"}</h2>
          </div>
          <Link
            to={viewAllPath}
            className="tc-section-more-link"
            aria-label={`Xem tất cả ${title || "sản phẩm"}`}
          >
            Xem tất cả →
          </Link>
        </div>

        {/* 4-Column Product Grid (Hoặc cuộn ngang trên mobile nếu isScrollableOnMobile) */}
        <div
          className={`tc-product-grid-4 ${isScrollableOnMobile ? "tc-product-scroll-mobile" : ""
            }`}
          onScroll={isScrollableOnMobile ? handleScroll : undefined}
        >
          {displayItems.map((item, idx) => {
            const targetSlug = item.slug || (item.name ? toSlug(item.name) : item.id);
            const productLink = targetSlug ? `/san-pham/${targetSlug}` : viewAllPath;
            const linkState = {
              productPreview: {
                id: item.id,
                slug: targetSlug,
                name: item.name,
                price: item.price,
                image: item.image || item.images || item.imageUrl,
                categoryName: title,
              },
            };

            const imgSrc = getCardImage(item);
            const isPlaceholder = imgSrc === PLACEHOLDER_IMAGE || !imgSrc;
            const cardSrcSet = item.srcSet || (!isPlaceholder ? cloudinarySrcSet(imgSrc, [200, 320, 480]) : undefined);

            return (
              <div
                key={item.id || item.code || item.slug || idx}
                className="tc-mock-product-card"
                onMouseEnter={() => {
                  preloadRouteChunks.productDetail?.();
                  if (targetSlug) prefetchProductDetail(targetSlug);
                }}
                onTouchStart={() => {
                  preloadRouteChunks.productDetail?.();
                  if (targetSlug) prefetchProductDetail(targetSlug);
                }}
              >
                <Link
                  to={productLink}
                  state={linkState}
                  className="tc-mock-card-img-wrap"
                  onClick={() => startFaviconSpinner()}
                >
                  {!isPlaceholder ? (
                    <img
                      src={imgSrc}
                      srcSet={cardSrcSet}
                      sizes="(max-width: 640px) 48vw, 280px"
                      alt={item.name || "Sản phẩm"}
                      className="tc-mock-card-img"
                      loading="lazy"
                      decoding="async"
                      width={280}
                      height={280}
                      onError={(e) => {
                        e.target.style.display = "none";
                      }}
                    />
                  ) : (
                    <span className="tc-mock-img-placeholder">Ảnh sản phẩm</span>
                  )}
                </Link>

                <div className="tc-mock-card-body">
                  <h3 className="tc-mock-card-name" title={item.name}>
                    <Link to={productLink} state={linkState} onClick={() => startFaviconSpinner()}>
                      {item.name || "Tên sản phẩm"}
                    </Link>
                  </h3>
                  <div className="tc-mock-card-price">
                    {formatCardPrice(item.price)}
                  </div>
                  {showButton && (
                    <Link
                      to={productLink}
                      state={linkState}
                      className="tc-mock-card-btn"
                      aria-label={`Xem chi tiết ${item.name || "sản phẩm"}`}
                      onClick={() => startFaviconSpinner()}
                    >
                      Xem chi tiết
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Thanh chỉ báo cuộn ngang trên mobile */}
        {isScrollableOnMobile && (
          <div className="tc-mobile-scroll-indicator" aria-hidden="true">
            <span
              className="tc-scroll-bar-thumb"
              style={{
                transform: `translateX(${scrollProgress * 36}px)`,
                transition: "transform 0.05s ease-out",
              }}
            />
          </div>
        )}
      </div>
    </section>
  );
});

export function ProductSectionSkeleton({ title = "Sản phẩm", isScrollableOnMobile = false }) {
  return (
    <section className="tc-home-section" aria-hidden="true">
      <div className="tc-section-container">
        <div className="tc-section-header-modern">
          <div className="tc-section-title-wrap">
            <span className="tc-title-indicator" />
            <h2 className="tc-section-title-text">{title}</h2>
          </div>
        </div>

        <div
          className={`tc-product-grid-4 ${isScrollableOnMobile ? "tc-product-scroll-mobile" : ""}`}
        >
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="tc-mock-product-card">
              <div className="tc-mock-card-img-wrap">
                <div className="tc-skeleton-shimmer" style={{ width: "100%", height: "100%", borderRadius: 6 }} />
              </div>
              <div className="tc-mock-card-body">
                <div className="tc-skeleton-shimmer" style={{ height: 18, borderRadius: 4, marginBottom: 8 }} />
                <div className="tc-skeleton-shimmer" style={{ height: 16, width: "60%", borderRadius: 4, marginBottom: 14 }} />
                <div className="tc-skeleton-shimmer" style={{ height: 36, borderRadius: 6 }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
