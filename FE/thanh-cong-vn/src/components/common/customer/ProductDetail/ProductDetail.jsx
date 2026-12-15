import { useState, useEffect, useMemo } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import {
  PhoneOutlined,
  PhoneFilled,
  LeftOutlined,
  RightOutlined,
  LoadingOutlined,
  ShoppingCartOutlined,
  ThunderboltOutlined,
  FileTextOutlined,
  MailOutlined,
  GlobalOutlined,
  CarOutlined,
  MessageOutlined
} from "@ant-design/icons";
import { message } from "antd";
import { embedYoutubeInHtml } from "../../../../utils/youtubeUtils";
import {
  optimizeCloudinary,
  cloudinarySrcSet,
  optimizeCloudinaryInHtml,
} from "../../../../utils/cloudinary";
import { addToCart } from "../../../../utils/cartUtils";
import { isCustomerAuthenticated } from "../../../../utils/auth";
import { createCartItem } from "../../../../services/customer/CustomerCartService";
import { QuoteModal } from "../QuoteModal/QuoteModal";
import { CustomerDetailSkeleton } from "../../RouteSkeleton";
import { Seo } from "../../Seo";
import { useProductDetailQuery } from "../../../../hooks/queries/customerQueries";
import "./ProductDetail.css";

export default function ProductDetail() {
  const { id, param } = useParams();
  const productId = id || param;
  return <ProductDetailContent key={productId} productId={productId} />;
}

function ProductDetailContent({ productId }) {
  const navigate = useNavigate();
  const location = useLocation();
  const previewFallback = location.state?.productPreview;

  const {
    data: productData,
    isLoading: loading,
    isFetching,
    isPlaceholderData,
    error: queryError,
  } = useProductDetailQuery(productId, { previewFallback });
  const product = productData?.data || productData;
  const isWaitingFullDetail = Boolean(isPlaceholderData && isFetching);
  const error = queryError && !product ? "Không thể tải thông tin sản phẩm. Vui lòng thử lại sau." : null;

  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [activeTab, setActiveTab] = useState("description");
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);

  useEffect(() => {
    if (product?.slug) {
      const targetPath = `/san-pham/${product.slug}`;
      if (location.pathname !== targetPath) {
        navigate(targetPath, { replace: true, state: location.state });
      }
    }
  }, [product?.slug, location.pathname, location.state, navigate]);

  useEffect(() => {
    if (product?.name) {
      document.title = `${product.name} | Thành Công Việt Nam`;
    }
  }, [product?.name]);

  // === Derived data from API response (Memoized để tránh tính toán lại khi đổi ảnh/số lượng/tab) ===
  const productImages = useMemo(() => {
    return product?.images
      ? [...product.images]
        .sort((a, b) => {
          if (a.isPrimary !== b.isPrimary) return b.isPrimary - a.isPrimary;
          return (a.displayOrder || 0) - (b.displayOrder || 0);
        })
        .map((img) => img.imageUrl)
      : [];
  }, [product?.images]);

  const activeImg = productImages[activeImgIndex] || productImages[0] || "";

  // Preload tất cả ảnh còn lại trong gallery ở nền ngay sau khi mở sản phẩm
  // để khi người dùng bấm chọn thumbnail trên mobile/desktop ảnh chuyển tức thì 0ms
  useEffect(() => {
    if (typeof window === "undefined" || productImages.length <= 1) return;
    const isNarrow = window.innerWidth <= 640;
    const targetWidth = isNarrow ? 400 : 720;
    const preloaded = [];
    productImages.forEach((url, idx) => {
      if (!url || idx === 0) return;
      const img = new Image();
      img.decoding = "async";
      img.src = optimizeCloudinary(url, targetWidth);
      preloaded.push(img);
    });
    return () => {
      preloaded.length = 0;
    };
  }, [productImages]);

  // Build specifications list from API map
  const technicalSpecs = useMemo(() => {
    const list = [];
    if (product?.specifications) {
      Object.entries(product.specifications).forEach(([groupName, specs]) => {
        specs.forEach((spec) => {
          list.push({
            label: spec.specName,
            value: spec.specValue,
          });
        });
      });
    }
    return list;
  }, [product?.specifications]);

  const processedDescription = useMemo(
    () => optimizeCloudinaryInHtml(embedYoutubeInHtml(product?.longDescription || ""), 960),
    [product?.longDescription]
  );

  // Chuẩn hóa mã SKU sản phẩm (tuyệt đối không lấy nhầm slug)
  const productSku = useMemo(() => {
    const raw = product?.sku || product?.productCode || product?.code || "";
    return raw && raw !== product?.slug && raw !== String(product?.id) ? raw : "";
  }, [product?.sku, product?.productCode, product?.code, product?.slug, product?.id]);

  // Format price
  const formatPrice = (price) => {
    if (!price || price === 0) return "Liên hệ báo giá";
    return `${price.toLocaleString("vi-VN")} VND`;
  };

  // Calculate discount percentage
  const discountPercent = (product?.price && product?.salePrice && product.price > product.salePrice && product.salePrice > 0)
    ? Math.round((1 - product.salePrice / product.price) * 100)
    : 0;

  const handlePrevImage = () => {
    setActiveImgIndex((prev) => (prev > 0 ? prev - 1 : productImages.length - 1));
  };

  const handleNextImage = () => {
    setActiveImgIndex((prev) => (prev < productImages.length - 1 ? prev + 1 : 0));
  };

  const handleDecrease = () => {
    if (quantity > 1) setQuantity(quantity - 1);
  };

  const handleIncrease = () => {
    setQuantity(quantity + 1);
  };

  const handleAddToCart = async () => {
    if (!product) return;
    try {
      setAddingToCart(true);
      if (isCustomerAuthenticated()) {
        await createCartItem({
          productId: product.id,
          quantity: Number(quantity) || 1,
        });
        window.dispatchEvent(new Event("tc_cart_updated"));
      } else {
        addToCart({ ...product, sku: productSku }, quantity);
      }
      message.success(`Đã thêm ${quantity} sản phẩm vào giỏ hàng thành công!`);
    } catch (err) {
      console.error("Lỗi khi thêm vào giỏ hàng:", err);
      message.error(
        err?.response?.data?.message ||
        err?.message ||
        "Thêm sản phẩm vào giỏ hàng thất bại!"
      );
    } finally {
      setAddingToCart(false);
    }
  };

  const handleBuyNow = async () => {
    if (!product) return;
    try {
      setAddingToCart(true);
      if (isCustomerAuthenticated()) {
        await createCartItem({
          productId: product.id,
          quantity: Number(quantity) || 1,
        });
        window.dispatchEvent(new Event("tc_cart_updated"));
      } else {
        addToCart({ ...product, sku: productSku }, quantity);
      }
      navigate("/gio-hang");
    } catch (err) {
      console.error("Lỗi khi mua ngay:", err);
      message.error(
        err?.response?.data?.message ||
        err?.message ||
        "Không thể thực hiện mua ngay!"
      );
    } finally {
      setAddingToCart(false);
    }
  };

  const seoMeta = useMemo(() => {
    if (!product) return null;
    const rawDesc =
      product.description ||
      (product.longDescription ? product.longDescription.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : "");
    const cleanDesc = rawDesc
      ? rawDesc.slice(0, 155)
      : `${product.name} chính hãng tại Thành Công Việt Nam — đầy đủ CO/CQ, bảo hành 24 tháng. Hotline 0865.130.088.`;
    const canonicalSlug = product.slug || productId;
    const productPath = `/san-pham/${canonicalSlug}`;
    const origin = typeof window !== "undefined" ? window.location.origin : "https://coihubaodong.com";
    const offerPrice = product.salePrice > 0 ? product.salePrice : product.price;
    const jsonLd = [
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description: cleanDesc,
        image: productImages.slice(0, 5),
        ...(productSku ? { sku: productSku } : {}),
        brand: {
          "@type": "Brand",
          name: product.brandName || "Lion King",
        },
        offers: {
          "@type": "Offer",
          url: `${origin}${productPath}`,
          priceCurrency: "VND",
          ...(offerPrice > 0 ? { price: Number(offerPrice) } : {}),
          availability:
            product.isActive === 0
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
        },
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${origin}/` },
          ...(product.categoryName
            ? [
              {
                "@type": "ListItem",
                position: 2,
                name: product.categoryName,
                item: `${origin}${product.categorySlug ? `/san-pham/${product.categorySlug}` : "/san-pham"}`,
              },
              { "@type": "ListItem", position: 3, name: product.name, item: `${origin}${productPath}` },
            ]
            : [{ "@type": "ListItem", position: 2, name: product.name, item: `${origin}${productPath}` }]),
        ],
      },
    ];
    return {
      title: product.name,
      description: cleanDesc,
      image: productImages[0] || undefined,
      path: productPath,
      jsonLd,
    };
  }, [product, productId, productImages, productSku]);

  // === Loading State: Hiển thị skeleton gọn nhẹ khi chưa có dữ liệu cache ===
  if (loading && !product) {
    return <CustomerDetailSkeleton />;
  }

  // === Error State ===
  if (error || !product) {
    return (
      <div className="pd-page">
        <div className="pd-error-state">
          <h2>😔 {error || "Không tìm thấy sản phẩm"}</h2>
          <Link to="/" className="pd-btn-back">← Quay lại trang chủ</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="pd-page">
      {seoMeta && (
        <Seo
          title={seoMeta.title}
          description={seoMeta.description}
          image={seoMeta.image}
          path={seoMeta.path}
          type="product"
          jsonLd={seoMeta.jsonLd}
        />
      )}
      {/* Breadcrumb Navigation */}
      <nav className="pd-breadcrumb" aria-label="Breadcrumb">
        <div className="pd-breadcrumb-inner">
          <button
            type="button"
            className="pd-back-btn"
            id="pd-btn-back-history"
            onClick={() => {
              if (window.history.length > 1) {
                navigate(-1);
              } else {
                navigate(product?.categorySlug ? `/san-pham/${product.categorySlug}` : "/san-pham");
              }
            }}
            title="Quay lại danh sách sản phẩm"
          >
            <LeftOutlined /> Quay lại
          </button>
          <span className="pd-crumb-sep">|</span>
          <Link to="/" className="pd-crumb-link">Trang chủ</Link>
          <span className="pd-crumb-sep">›</span>
          {product.categoryName && (
            <>
              <Link
                to={product.categorySlug ? `/san-pham/${product.categorySlug}` : "/san-pham"}
                className="pd-crumb-link"
              >
                {product.categoryName}
              </Link>
              <span className="pd-crumb-sep">›</span>
            </>
          )}
          <span className="pd-crumb-active">{product.name}</span>
        </div>
      </nav>

      <div className="pd-container">
        {/* Main 2-Column Product Section */}
        <div className="pd-main-grid">

          {/* CỘT TRÁI: ẢNH SẢN PHẨM */}
          <div className="pd-gallery-col">
            {/* Dải ảnh thu nhỏ xếp theo chiều dọc */}
            {productImages.length > 0 && (
              <div className="pd-thumb-strip">
                {productImages.map((img, i) => (
                  <button
                    type="button"
                    key={i}
                    className={`pd-thumb-btn ${activeImgIndex === i ? "active" : ""}`}
                    onClick={() => setActiveImgIndex(i)}
                    onMouseEnter={() => {
                      if (typeof window !== "undefined" && window.matchMedia?.("(hover: hover)")?.matches) {
                        setActiveImgIndex(i);
                      }
                    }}
                    title={`Xem ảnh ${i + 1}`}
                  >
                    <img
                      src={optimizeCloudinary(img, 140)}
                      srcSet={cloudinarySrcSet(img, [100, 160])}
                      sizes="80px"
                      alt={`Ảnh nhỏ ${i + 1}`}
                      loading="lazy"
                      decoding="async"
                    />
                  </button>
                ))}
              </div>
            )}

            {/* Khung ảnh chính to */}
            <div
              className="pd-main-image-wrap"
              style={
                activeImg
                  ? {
                    backgroundImage: `url("${optimizeCloudinary(activeImg, 140)}")`,
                    backgroundSize: "contain",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                  }
                  : undefined
              }
            >
              {product.isActive === 1 && <span className="pd-image-badge">Nổi Bật</span>}
              {activeImg ? (
                <img
                  key={activeImg}
                  src={optimizeCloudinary(activeImg, 720)}
                  srcSet={cloudinarySrcSet(activeImg, [400, 720])}
                  sizes="(max-width: 640px) 100vw, 560px"
                  alt={product.name}
                  className="pd-main-image"
                  fetchPriority="high"
                  decoding="async"
                />
              ) : (
                <div className="pd-no-image">Chưa có ảnh sản phẩm</div>
              )}

              {/* Nút điều hướng ảnh Trước / Sau */}
              {productImages.length > 1 && (
                <>
                  <button
                    type="button"
                    className="pd-nav-arrow pd-nav-prev"
                    onClick={handlePrevImage}
                    title="Xem ảnh trước"
                    aria-label="Previous image"
                  >
                    <LeftOutlined />
                  </button>
                  <button
                    type="button"
                    className="pd-nav-arrow pd-nav-next"
                    onClick={handleNextImage}
                    title="Xem ảnh kế tiếp"
                    aria-label="Next image"
                  >
                    <RightOutlined />
                  </button>
                </>
              )}
            </div>
          </div>

          {/* CỘT PHẢI: THÔNG TIN SẢN PHẨM */}
          <div className="pd-info-col">
            <h1 className="pd-title">
              {product.name}
            </h1>

            <div className="pd-meta-bar">
              {productSku && (
                <>
                  <span className="pd-meta-item">
                    Mã SP: <strong>{productSku}</strong>
                  </span>
                  <span className="pd-meta-divider">•</span>
                </>
              )}
              {product.brandName && (
                <>
                  <span className="pd-meta-item">Thương hiệu: <strong>{product.brandName}</strong></span>
                  <span className="pd-meta-divider">•</span>
                </>
              )}
              <span className="pd-meta-item pd-stock-tag">
                {product.isActive === 1 ? "Còn hàng" : "Hết hàng"}
              </span>
            </div>

            {/* Giá sản phẩm */}
            <div className="pd-price-box">
              {product.salePrice > 0 ? (
                <>
                  <span className="pd-price-current">{formatPrice(product.salePrice)}</span>
                  {product.price > 0 && product.price !== product.salePrice && (
                    <span className="pd-price-old">{formatPrice(product.price)}</span>
                  )}
                  {discountPercent > 0 && (
                    <span className="pd-price-save">Tiết kiệm {discountPercent}%</span>
                  )}
                </>
              ) : product.price > 0 ? (
                <span className="pd-price-current">{formatPrice(product.price)}</span>
              ) : (
                <span className="pd-price-current pd-price-contact">Liên hệ báo giá</span>
              )}
            </div>

            {/* Tóm tắt ngắn gọn */}
            {product.description && (
              <div className="pd-short-desc">
                {product.description.split("\n").map((line, idx) => {
                  const trimmed = line.trim();
                  if (!trimmed) return <div key={idx} className="pd-desc-empty-line" />;
                  if (trimmed.startsWith("•") || trimmed.startsWith("-") || trimmed.startsWith("*")) {
                    return (
                      <div key={idx} className="pd-desc-bullet-item">
                        <span className="pd-desc-bullet-dot">•</span>
                        <span>{trimmed.replace(/^[•\-*]\s*/, "")}</span>
                      </div>
                    );
                  }
                  const numMatch = trimmed.match(/^(\d+)\.\s*(.*)$/);
                  if (numMatch) {
                    return (
                      <div key={idx} className="pd-desc-bullet-item">
                        <span className="pd-desc-bullet-num">{numMatch[1]}.</span>
                        <span>{numMatch[2]}</span>
                      </div>
                    );
                  }
                  return (
                    <p key={idx} className="pd-desc-text-line">
                      {line}
                    </p>
                  );
                })}
              </div>
            )}

            {/* Bảng tóm tắt thông số nhanh từ specifications */}
            {technicalSpecs.length > 0 && (
              <div className="pd-quick-specs">
                {technicalSpecs.slice(0, 6).map((spec, idx) => (
                  <div className="pd-spec-row" key={idx}>
                    <span className="pd-spec-label">{spec.label}:</span>
                    <span className="pd-spec-val">{spec.value}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Cam kết chất lượng tối giản */}
            <div className="pd-commitments">
              <div className="pd-commit-item">✓ Hồ sơ chứng nhận xuất xứ CO/CQ bản gốc công chứng</div>
              <div className="pd-commit-item">✓ Bảo hành chính hãng 24 tháng - Hỗ trợ kỹ thuật trọn đời</div>
              <div className="pd-commit-item">✓ Tư vấn giải pháp lắp đặt & sơ đồ đấu nối tủ GSM từ xa</div>
              <div className="pd-commit-item">✓ Giao hàng toàn quốc - Đóng thùng gỗ bảo vệ an toàn</div>
            </div>

            {/* Nhóm nút hành động */}
            <div className="pd-action-section">
              <div className="pd-qty-selector">
                <button type="button" onClick={handleDecrease} className="pd-qty-btn" title="Giảm số lượng">−</button>
                <span className="pd-qty-value">{quantity}</span>
                <button type="button" onClick={handleIncrease} className="pd-qty-btn" title="Tăng số lượng">+</button>
              </div>

              <button
                type="button"
                className="pd-btn-add-cart"
                onClick={handleAddToCart}
                disabled={addingToCart}
              >
                <ShoppingCartOutlined /> {addingToCart ? "ĐANG THÊM..." : "THÊM VÀO GIỎ"}
              </button>

              {/* <button
                type="button"
                className="pd-btn-buy-now"
                onClick={handleBuyNow}
                disabled={addingToCart}
              >
                <ThunderboltOutlined /> MUA NGAY
              </button> */}

              <button
                type="button"
                className="pd-btn-quote"
                onClick={() => setQuoteModalOpen(true)}
              >
                <FileTextOutlined /> BÁO GIÁ DỰ ÁN
              </button>

              <a href="tel:0865130088" className="pd-btn-hotline" title="Gọi kỹ thuật tư vấn">
                <PhoneOutlined /> 0865.130.088
              </a>
            </div>

          </div>

        </div>

        {/* Tabs Chi Tiết */}
        <div className="pd-tabs-section">
          <div className="pd-tab-nav">
            <button
              type="button"
              className={`pd-tab-btn ${activeTab === "description" ? "active" : ""}`}
              onClick={() => setActiveTab("description")}
            >
              Mô tả chi tiết sản phẩm
            </button>
            <button
              type="button"
              className={`pd-tab-btn ${activeTab === "spec" ? "active" : ""}`}
              onClick={() => setActiveTab("spec")}
            >
              Thông số kỹ thuật
            </button>
          </div>

          <div className="pd-tab-body">
            {activeTab === "description" && (
              <div className="pd-tab-panel">
                {product.longDescription ? (
                  <div
                    className="pd-long-description"
                    dangerouslySetInnerHTML={{ __html: processedDescription }}
                  />
                ) : isWaitingFullDetail ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: "8px 0" }}>
                    <div className="tc-skeleton-shimmer" style={{ width: "65%", height: 20 }} />
                    <div className="tc-skeleton-shimmer" style={{ width: "100%", height: 14 }} />
                    <div className="tc-skeleton-shimmer" style={{ width: "92%", height: 14 }} />
                    <div className="tc-skeleton-shimmer" style={{ width: "80%", height: 14 }} />
                  </div>
                ) : (
                  <p>Chưa có mô tả chi tiết cho sản phẩm này.</p>
                )}
              </div>
            )}

            {activeTab === "spec" && (
              <div className="pd-tab-panel">
                <h3 className="pd-panel-title">Bảng thông số kỹ thuật chi tiết</h3>
                {technicalSpecs.length > 0 ? (
                  <div className="pd-spec-table-wrap">
                    <table className="pd-spec-table">
                      <tbody>
                        {technicalSpecs.map((item, index) => (
                          <tr key={index}>
                            <td className="pd-tbl-label">{item.label}</td>
                            <td className="pd-tbl-value">{item.value}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : isWaitingFullDetail ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: 10, padding: "8px 0" }}>
                    <div className="tc-skeleton-shimmer" style={{ width: "100%", height: 28 }} />
                    <div className="tc-skeleton-shimmer" style={{ width: "100%", height: 28 }} />
                    <div className="tc-skeleton-shimmer" style={{ width: "100%", height: 28 }} />
                  </div>
                ) : (
                  <p>Chưa có thông số kỹ thuật cho sản phẩm này.</p>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Khối liên hệ tư vấn cuối trang - Thiết kế thân thiện theo mẫu */}
        <div className="pd-consult-section">
          <div className="pd-consult-card">
            <h3 className="pd-consult-title">HÃY LIÊN HỆ VỚI CHÚNG TÔI ĐỂ ĐƯỢC TƯ VẤN</h3>

            {/* Hotline Badge Lớn Nổi Bật */}
            <div className="pd-consult-hotline-wrap">
              <a href="tel:0865130088" className="pd-consult-hotline-badge" title="Bấm để gọi ngay Hotline 0865 130 088">
                <span className="pd-consult-phone-icon">
                  <PhoneFilled />
                </span>
                <span className="pd-consult-hotline-num">0865 130 088</span>
              </a>
            </div>

            {/* Thông tin liên hệ chi tiết */}
            <div className="pd-consult-info-list">
              <p className="pd-consult-info-item">
                <span className="pd-consult-item-label">
                  <PhoneOutlined className="pd-consult-ic" /> Điện thoại:
                </span>{" "}
                <a href="tel:0865130088" className="pd-consult-link">
                  0865 130 088
                </a>
                <span className="pd-consult-divider">-</span>
                <span className="pd-consult-item-label">
                  <MailOutlined className="pd-consult-ic" /> Email:
                </span>{" "}
                <a href="mailto:coibaodongvn@gmail.com" className="pd-consult-link">
                  coibaodongvn@gmail.com
                </a>
              </p>

              <p className="pd-consult-info-item">
                <span className="pd-consult-item-label">
                  <GlobalOutlined className="pd-consult-ic" /> Website:
                </span>{" "}
                <a href="https://coihubaodong.com" target="_blank" rel="noreferrer" className="pd-consult-link">
                  coihubaodong.com
                </a>
                <span className="pd-consult-space">hoặc</span>
                <a href="https://anninhthanhcong.com" target="_blank" rel="noreferrer" className="pd-consult-link">
                  anninhthanhcong.com
                </a>
              </p>

              <p className="pd-consult-shipping">
                <CarOutlined className="pd-consult-shipping-ic" /> Giao hàng toàn quốc - Miễn phí vận chuyển trong nội thành Hà Nội
              </p>
            </div>

            {/* Các nút liên hệ & báo giá nhanh */}
            <div className="pd-consult-actions">
              <button
                type="button"
                className="pd-cbtn pd-cbtn-quote"
                onClick={() => setQuoteModalOpen(true)}
              >
                <FileTextOutlined /> Yêu cầu báo giá dự án
              </button>
              <a
                href="https://zalo.me/0865130088"
                target="_blank"
                rel="noreferrer"
                className="pd-cbtn pd-cbtn-zalo"
              >
                <MessageOutlined /> Chat Zalo tư vấn
              </a>
              <a
                href="tel:0865130088"
                className="pd-cbtn pd-cbtn-call"
              >
                <PhoneFilled /> Gọi 0865 130 088
              </a>
            </div>
          </div>
        </div>

      </div>

      {/* Modal Báo Giá Dự Án Nhanh */}
      <QuoteModal
        isOpen={quoteModalOpen}
        onClose={() => setQuoteModalOpen(false)}
        product={product}
        quantity={quantity}
      />
    </div>
  );
}