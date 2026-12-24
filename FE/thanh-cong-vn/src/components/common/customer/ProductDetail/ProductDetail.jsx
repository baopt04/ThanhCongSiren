import { useState, useEffect, useMemo, useRef } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import {
  LeftOutlined,
  RightOutlined,
  ShoppingCartOutlined,
  DownOutlined,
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
import {
  useProductDetailQuery,
  useCategoryProductsBySlugQuery,
  useCategoryProductsQuery,
  useAllCustomerProductsQuery,
  prefetchProductDetail,
} from "../../../../hooks/queries/customerQueries";
import { buildDetailedProductSpecs } from "../../../../utils/productSpecsBuilder";
import { getProductPath, getProductSlugOrId } from "../../../../utils/slugUtils";
import { preloadRouteChunks } from "../../../../utils/preloadChunks";
import { startFaviconSpinner } from "../../../../utils/faviconSpinner";
import { PLACEHOLDER_IMAGE } from "../../../../utils/placeholder";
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
  const error =
    queryError && (!product || isPlaceholderData)
      ? "Không thể tải thông tin sản phẩm. Vui lòng thử lại sau."
      : null;

  const [activeImgIndex, setActiveImgIndex] = useState(0);
  const [activeSection, setActiveSection] = useState("description");
  const [openFaqKeys, setOpenFaqKeys] = useState({});
  const [quantity, setQuantity] = useState(1);
  const [addingToCart, setAddingToCart] = useState(false);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const touchStartRef = useRef({ x: 0, y: 0 });

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    document.body.classList.add("has-pd-sticky-bar");
    return () => {
      document.body.classList.remove("has-pd-sticky-bar");
    };
  }, []);

  useEffect(() => {
    if (product?.slug) {
      const targetPath = `/san-pham/${product.slug}`;
      if (location.pathname !== targetPath) {
        navigate(targetPath, { replace: true, state: location.state });
      }
    }
  }, [product?.slug, location.pathname, location.state, navigate]);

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

  // Chuẩn hóa mã SKU sản phẩm (tuyệt đối không lấy nhầm slug)
  const productSku = useMemo(() => {
    const raw = product?.sku || product?.productCode || product?.code || "";
    return raw && raw !== product?.slug && raw !== String(product?.id) ? raw : "";
  }, [product?.sku, product?.productCode, product?.code, product?.slug, product?.id]);

  // Build detailed specifications table matching manufacturer data for current product
  const technicalSpecs = useMemo(
    () => buildDetailedProductSpecs(product, productSku),
    [product, productSku]
  );

  // Tải danh sách sản phẩm cùng danh mục để hiển thị ở mục "Sản phẩm liên quan" cuối trang
  const { data: categoryProductsBySlug = [], isLoading: loadingRelatedBySlug } =
    useCategoryProductsBySlugQuery(product?.categorySlug, {
      enabled: Boolean(product?.categorySlug),
    });
  const { data: categoryProductsById = [], isLoading: loadingRelatedById } =
    useCategoryProductsQuery(product?.categoryId, {
      enabled: Boolean(!product?.categorySlug && product?.categoryId),
    });

  const sameCategoryRaw = product?.categorySlug ? categoryProductsBySlug : categoryProductsById;
  const needCatalogFallback =
    Boolean(product) &&
    !loadingRelatedBySlug &&
    !loadingRelatedById &&
    sameCategoryRaw.filter((item) => item?.id !== product.id).length < 4;

  const { data: allCatalogRes } = useAllCustomerProductsQuery({
    enabled: needCatalogFallback,
  });

  const relatedProducts = useMemo(() => {
    if (!product) return [];

    const currentTokens = `${product.name || ""} ${productSku || ""}`
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[đĐ]/g, "d")
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2 && !["coi", "bao", "dong", "lion", "king"].includes(t));

    const scoreItem = (item, isSameCategory) => {
      let score = isSameCategory ? 100 : 0;
      const hay = `${item.name || ""} ${item.categoryName || ""}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[đĐ]/g, "d");
      for (const tk of currentTokens) {
        if (hay.includes(tk)) score += 12;
      }
      return score;
    };

    const seen = new Set();
    const collected = [];
    const pushIfValid = (item, isSameCategory) => {
      if (!item || typeof item !== "object" || item.isActive === 0) return;
      if (
        (product.id && item.id === product.id) ||
        (product.slug && item.slug && item.slug === product.slug) ||
        (product.name && item.name === product.name)
      ) {
        return;
      }
      const key = item.id ?? item.slug ?? item.name;
      if (!key || seen.has(key)) return;
      seen.add(key);
      collected.push({ item, score: scoreItem(item, isSameCategory) });
    };

    sameCategoryRaw.forEach((item) => pushIfValid(item, true));

    if (collected.length < 4) {
      const allItems = Array.isArray(allCatalogRes)
        ? allCatalogRes
        : allCatalogRes?.data || allCatalogRes?.content || [];
      allItems.forEach((item) => {
        const sameCat =
          (product.categoryId && item.categoryId === product.categoryId) ||
          (product.categoryName && item.categoryName === product.categoryName);
        pushIfValid(item, Boolean(sameCat));
      });
    }

    collected.sort((a, b) => b.score - a.score);
    return collected.slice(0, 4).map((x) => x.item);
  }, [product, productSku, sameCategoryRaw, allCatalogRes]);

  const loadingRelated = loadingRelatedBySlug || loadingRelatedById;

  const processedDescription = useMemo(
    () =>
      optimizeCloudinaryInHtml(
        embedYoutubeInHtml(product?.longDescription || ""),
        960,
        product?.name || ""
      ),
    [product?.longDescription, product?.name]
  );

  const hasPricedOffer =
    (Number(product?.salePrice) > 0) || (Number(product?.price) > 0);

  const eyebrowLabel = useMemo(() => {
    const parts = [
      product?.brandName,
      product?.categoryName,
    ].filter(Boolean);
    return parts.join(" · ");
  }, [product?.brandName, product?.categoryName]);

  const scrollToSection = (sectionKey, elementId) => {
    setActiveSection(sectionKey);
    if (typeof document === "undefined") return;
    const el = document.getElementById(elementId);
    if (el) {
      const headerHeight = document.querySelector(".tc-header")?.getBoundingClientRect().height || 156;
      const y = el.getBoundingClientRect().top + window.scrollY - headerHeight - 16;
      window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
    }
  };

  const faqItems = useMemo(() => {
    if (!product?.name) return [];
    const productName = product.name;
    const categoryLabel = product.categoryName || "Còi động cơ điện cỡ lớn";

    const combinedText = [
      productName,
      product.description || "",
      product.longDescription || "",
      ...technicalSpecs.map((s) => `${s.label} ${s.value}`),
    ]
      .join(" ")
      .toLowerCase();

    const has380V = /380\s*v|3\s*pha/.test(combinedText);
    const has220V = /220\s*v|1\s*pha/.test(combinedText);
    const isLargeCategory = /cỡ lớn|co-lon|xả lũ|phòng không/i.test(
      `${product.categoryName || ""} ${product.categorySlug || ""}`
    );
    const use380Answer = has380V || (!has220V && isLargeCategory);

    const powerAnswer =
      has220V && has380V
        ? `${productName} hỗ trợ phiên bản dùng điện 220V (thích hợp nơi dùng điện dân sinh) và phiên bản công suất lớn dùng điện 380V để tối ưu hiệu suất và tuổi thọ của còi.`
        : use380Answer
          ? `${productName} là loại còi công suất lớn nên sẽ dùng điện 380V để tối ưu nhất cho còi và tuổi thọ của còi.`
          : `${productName} được sử dụng điện 220V thích hợp với nhiều nơi dùng điện dân sinh.`;

    return [
      {
        key: "co-cq",
        question: `${productName} | ${categoryLabel} có đầy đủ chứng nhận CO/CQ và hóa đơn không?`,
        answer:
          "Sản phẩm được cung cấp chính hãng kèm đầy đủ chứng nhận xuất xứ (CO), chứng nhận chất lượng (CQ) và hóa đơn VAT phục vụ nghiệm thu công trình.",
      },
      {
        key: "warranty",
        question: "Sản phẩm được bảo hành bao lâu?",
        answer: "Bảo hành chính hãng 24 tháng, hỗ trợ kỹ thuật trọn đời.",
      },
      {
        key: "brand-origin",
        question: "Còi báo động này của hãng nào? Hàng gia công hay nhập khẩu?",
        answer:
          "Sản phẩm còi báo động của hãng LIONKING. Chúng tôi là đại lý chuyên cung cấp hàng còi báo động và thiết bị cứu hộ cứu nạn của hãng tại Việt Nam.",
      },
      {
        key: "power-supply",
        question: "Còi này dùng nguồn điện như nào?",
        answer: powerAnswer,
      },
      {
        key: "delivery",
        question: "Có hỗ trợ lắp đặt và giao hàng toàn quốc không?",
        answer:
          "Có tư vấn giải pháp lắp đặt, sơ đồ đấu nối và giao hàng toàn quốc, đóng thùng bảo vệ an toàn.",
      },
    ];
  }, [product?.name, product?.categoryName, product?.categorySlug, product?.description, product?.longDescription, technicalSpecs]);

  const toggleFaqItem = (key) => {
    setOpenFaqKeys((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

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

  const handleImageTouchStart = (e) => {
    if (productImages.length <= 1 || !e.touches?.[0]) return;
    touchStartRef.current = {
      x: e.touches[0].clientX,
      y: e.touches[0].clientY,
    };
  };

  const handleImageTouchEnd = (e) => {
    if (productImages.length <= 1 || !e.changedTouches?.[0]) return;
    const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
    const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
    if (Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) handleNextImage();
      else handlePrevImage();
    }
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
    const nextYear = new Date().getFullYear() + 1;
    const jsonLd = [
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name: product.name,
        description: cleanDesc,
        image: productImages.slice(0, 5),
        ...(productSku ? { sku: productSku, mpn: productSku } : {}),
        ...(product.categoryName ? { category: product.categoryName } : {}),
        brand: {
          "@type": "Brand",
          name: product.brandName || "Lion King",
        },
        offers: {
          "@type": "Offer",
          url: `${origin}${productPath}`,
          priceCurrency: "VND",
          ...(offerPrice > 0
            ? {
              price: Number(offerPrice),
              priceValidUntil: `${nextYear}-12-31`,
            }
            : {}),
          itemCondition: "https://schema.org/NewCondition",
          availability:
            product.isActive === 0
              ? "https://schema.org/OutOfStock"
              : "https://schema.org/InStock",
          seller: {
            "@type": "Organization",
            name: "Công ty TNHH Thành Công Việt Nam",
            url: origin,
          },
          shippingDetails: {
            "@type": "OfferShippingDetails",
            shippingDestination: {
              "@type": "DefinedRegion",
              addressCountry: "VN",
            },
            deliveryTime: {
              "@type": "ShippingDeliveryTime",
              handlingTime: {
                "@type": "QuantitativeValue",
                minValue: 0,
                maxValue: 1,
                unitCode: "DAY",
              },
              transitTime: {
                "@type": "QuantitativeValue",
                minValue: 1,
                maxValue: 5,
                unitCode: "DAY",
              },
            },
          },
          hasMerchantReturnPolicy: {
            "@type": "MerchantReturnPolicy",
            applicableCountry: "VN",
            returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
            merchantReturnDays: 365,
            returnMethod: "https://schema.org/ReturnByMail",
          },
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
      ...(faqItems.length > 0
        ? [
          {
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: faqItems.map((item) => ({
              "@type": "Question",
              name: item.question,
              acceptedAnswer: {
                "@type": "Answer",
                text: item.answer,
              },
            })),
          },
        ]
        : []),
    ];
    return {
      title: product.name,
      description: cleanDesc,
      image: productImages[0] || undefined,
      path: productPath,
      jsonLd,
    };
  }, [product, productId, productImages, productSku, faqItems]);

  // === Loading State: Hiển thị skeleton gọn nhẹ khi chưa có dữ liệu cache ===
  if (loading && !product) {
    return <CustomerDetailSkeleton />;
  }

  // === Error State ===
  if (error || !product) {
    return (
      <div className="pd-page">
        <Seo
          title="Không tìm thấy sản phẩm"
          description="Sản phẩm không tồn tại hoặc đã ngừng kinh doanh tại Thành Công Việt Nam."
          noindex
        />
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
          <span className="pd-crumb-sep pd-mobile-only-sep">|</span>
          <Link to="/" className="pd-crumb-link">Trang chủ</Link>
          <span className="pd-crumb-sep">/</span>
          {product.categoryName && (
            <>
              <Link
                to={product.categorySlug ? `/san-pham/${product.categorySlug}` : "/san-pham"}
                className="pd-crumb-link"
              >
                {product.categoryName}
              </Link>
              <span className="pd-crumb-sep">/</span>
            </>
          )}
          <span className="pd-crumb-active">{productSku || product.name}</span>
        </div>
      </nav>

      <div className="pd-container">
        {/* Main 2-Column Product Section */}
        <div className="pd-main-grid">

          {/* CỘT TRÁI: ẢNH CHÍNH TRÊN + DẢI THUMBNAIL NGANG DƯỚI */}
          <div className="pd-gallery-col">
            <div
              className="pd-main-image-wrap"
              onTouchStart={handleImageTouchStart}
              onTouchEnd={handleImageTouchEnd}
              style={
                activeImg
                  ? {
                    backgroundColor: "#ffffff",
                    backgroundImage: `url("${optimizeCloudinary(activeImg, 140)}")`,
                    backgroundSize: "contain",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                  }
                  : { backgroundColor: "#ffffff" }
              }
            >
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
                  width={560}
                  height={560}
                />
              ) : (
                <div className="pd-no-image">Chưa có ảnh sản phẩm</div>
              )}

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

            {productImages.length > 1 && (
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
                      src={optimizeCloudinary(img, 180)}
                      srcSet={cloudinarySrcSet(img, [120, 200])}
                      sizes="130px"
                      alt={`${product.name} - Ảnh ${i + 1}`}
                      loading="lazy"
                      decoding="async"
                      width={84}
                      height={84}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* CỘT PHẢI: THÔNG TIN SẢN PHẨM */}
          <div className="pd-info-col">
            {eyebrowLabel && (
              <div className="pd-eyebrow">{eyebrowLabel}</div>
            )}

            <h1 className="pd-title">
              {product.name}
            </h1>

            <div className="pd-meta-bar">
              {productSku && (
                <>
                  <span className="pd-meta-item">
                    Mã SP: <strong>{productSku}</strong>
                  </span>
                  <span className="pd-meta-divider">·</span>
                </>
              )}
              {product.brandName && (
                <>
                  <span className="pd-meta-item">
                    Thương hiệu: <strong>{product.brandName}</strong>
                  </span>
                  <span className="pd-meta-divider">·</span>
                </>
              )}
              <span className={`pd-meta-item pd-stock-tag ${product.isActive === 1 ? "in-stock" : "out-stock"}`}>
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

            {/* Mô tả ngắn gọn dạng gạch đầu dòng */}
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

            {/* Nhóm nút hành động chính theo mẫu */}
            <div className="pd-action-section">
              <div className="pd-primary-cta-row">
                <button
                  type="button"
                  className="pd-btn-quote"
                  onClick={() => setQuoteModalOpen(true)}
                >
                  Yêu cầu báo giá dự án
                </button>

                <a href="tel:0865130088" className="pd-btn-hotline" title="Gọi kỹ thuật tư vấn">
                  Gọi 0865 130 088
                </a>
              </div>

              {hasPricedOffer && (
                <div className="pd-cart-cta-row">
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
                </div>
              )}
            </div>

            {/* Cam kết chất lượng */}
            <div className="pd-commitments">
              <div className="pd-commit-item">
                <span className="pd-commit-check">✓</span>
                <span>Hồ sơ CO/CQ bản gốc công chứng</span>
              </div>
              <div className="pd-commit-item">
                <span className="pd-commit-check">✓</span>
                <span>Bảo hành chính hãng 24 tháng</span>
              </div>
              <div className="pd-commit-item">
                <span className="pd-commit-check">✓</span>
                <span>Tư vấn lắp đặt, sơ đồ đấu nối</span>
              </div>
              <div className="pd-commit-item">
                <span className="pd-commit-check">✓</span>
                <span>Giao hàng toàn quốc</span>
              </div>
            </div>

          </div>

        </div>

        {/* Thanh điều hướng mục chi tiết */}
        <div className="pd-section-nav">
          <button
            type="button"
            className={`pd-section-nav-btn ${activeSection === "description" ? "active" : ""}`}
            onClick={() => scrollToSection("description", "pd-section-description")}
          >
            Mô tả
          </button>
          <button
            type="button"
            className={`pd-section-nav-btn ${activeSection === "specs" ? "active" : ""}`}
            onClick={() => scrollToSection("specs", "pd-section-specs")}
          >
            Thông số kỹ thuật
          </button>
          <button
            type="button"
            className={`pd-section-nav-btn ${activeSection === "applications" ? "active" : ""}`}
            onClick={() => scrollToSection("applications", "pd-section-applications")}
          >
            Ứng dụng
          </button>
          <button
            type="button"
            className={`pd-section-nav-btn ${activeSection === "faq" ? "active" : ""}`}
            onClick={() => scrollToSection("faq", "pd-section-faq")}
          >
            Câu hỏi thường gặp
          </button>
        </div>

        {/* Bố cục 2 cột: Thông số kỹ thuật (Trái) & Mô tả sản phẩm (Phải) */}
        <div className="pd-details-grid">
          {/* Cột Trái: Bảng thông số kỹ thuật chi tiết theo dữ liệu sản phẩm đang xem */}
          <section id="pd-section-specs" className="pd-specs-col">
            <h2 className="pd-section-heading">
              {productSku
                ? `Bảng thông số kỹ thuật chi tiết ${productSku}`
                : "Thông số kỹ thuật"}
            </h2>
            {technicalSpecs.length > 0 ? (
              <div className="pd-spec-table-wrap">
                <table className="pd-spec-table">
                  <thead>
                    <tr>
                      <th scope="col" className="pd-tbl-th-label">Thông số kỹ thuật</th>
                      <th scope="col" className="pd-tbl-th-value">Chi tiết từ nhà sản xuất</th>
                    </tr>
                  </thead>
                  <tbody>
                    {technicalSpecs.map((item, index) => (
                      <tr key={item.label || index}>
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
              <p className="pd-empty-note">Chưa có thông số kỹ thuật cho sản phẩm này.</p>
            )}
          </section>

          {/* Cột Phải: Mô tả sản phẩm & Ứng dụng */}
          <section id="pd-section-description" className="pd-description-col">
            <h2 className="pd-section-heading">Mô tả sản phẩm</h2>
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
            ) : product.description ? (
              <p className="pd-desc-fallback-text">{product.description}</p>
            ) : (
              <p className="pd-empty-note">Chưa có mô tả chi tiết cho sản phẩm này.</p>
            )}

            <div id="pd-section-applications" className="pd-applications-block">
              <h3 className="pd-applications-heading">Ứng dụng thực tế</h3>
              <ul className="pd-applications-list">
                <li>Cảnh báo dân cư, khu đô thị và các khu vực trọng điểm</li>
                <li>Hệ thống cảnh báo xả lũ hồ chứa, đập thủy điện</li>
                <li>Nhà máy, khu công nghiệp, kho bãi, bến cảng</li>
                <li>Công trình PCCC, cứu hộ cứu nạn và an toàn lao động</li>
              </ul>
            </div>
          </section>
        </div>

        {/* Khối Câu hỏi thường gặp ở cuối trang (Accordion đóng mặc định) */}
        <section id="pd-section-faq" className="pd-faq-section">
          <h2 className="pd-section-heading">
            Câu hỏi thường gặp về {product.name}
          </h2>
          <div className="pd-faq-list">
            {faqItems.map((item) => {
              const isOpen = Boolean(openFaqKeys[item.key]);
              return (
                <div
                  key={item.key}
                  className={`pd-faq-item ${isOpen ? "is-open" : ""}`}
                >
                  <button
                    type="button"
                    className="pd-faq-trigger"
                    aria-expanded={isOpen}
                    onClick={() => toggleFaqItem(item.key)}
                  >
                    <h3 className="pd-faq-question">{item.question}</h3>
                    <span className="pd-faq-chevron" aria-hidden="true">
                      <DownOutlined />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="pd-faq-answer-wrap">
                      <p className="pd-faq-answer">{item.answer}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Sản phẩm liên quan cùng danh mục & dòng sản phẩm */}
        {(loadingRelated || relatedProducts.length > 0) && (
          <section id="pd-section-related" className="pd-related-section">
            <div className="pd-related-header">
              <div className="pd-related-title-wrap">
                <span className="pd-related-indicator" aria-hidden="true" />
                <h2 className="pd-section-heading pd-related-heading">
                  {product.categoryName
                    ? `Sản phẩm ${product.categoryName} liên quan`
                    : "Sản phẩm liên quan"}
                </h2>
              </div>
              <Link
                to={product.categorySlug ? `/san-pham/${product.categorySlug}` : "/san-pham"}
                className="pd-related-more-link"
                onClick={() => startFaviconSpinner()}
              >
                Xem tất cả →
              </Link>
            </div>

            {loadingRelated && relatedProducts.length === 0 ? (
              <div className="pd-related-grid">
                {[1, 2, 3, 4].map((idx) => (
                  <div key={idx} className="pd-related-card">
                    <div className="pd-related-img-wrap">
                      <div className="tc-skeleton-shimmer" style={{ width: "100%", height: "100%", borderRadius: 6 }} />
                    </div>
                    <div className="pd-related-body">
                      <div className="tc-skeleton-shimmer" style={{ height: 18, borderRadius: 4, marginBottom: 8 }} />
                      <div className="tc-skeleton-shimmer" style={{ height: 16, width: "60%", borderRadius: 4, marginBottom: 14 }} />
                      <div className="tc-skeleton-shimmer" style={{ height: 34, borderRadius: 6 }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="pd-related-grid">
                {relatedProducts.map((relItem) => {
                  const targetSlug = getProductSlugOrId(relItem);
                  const relLink = getProductPath(relItem);
                  const relLinkState = {
                    productPreview: {
                      id: relItem.id,
                      slug: targetSlug,
                      name: relItem.name,
                      price: relItem.price,
                      image: relItem.image || relItem.images || relItem.imageUrl,
                      categoryName: relItem.categoryName || product.categoryName,
                      categorySlug: relItem.categorySlug || product.categorySlug,
                    },
                  };

                  let rawImg = PLACEHOLDER_IMAGE;
                  if (Array.isArray(relItem.image) && relItem.image.length > 0) {
                    const primary = relItem.image.find(
                      (img) => img.isPrimary === 1 || img.isPrimary === true || img.isPrimary === "1"
                    );
                    rawImg = primary?.imageUrl || relItem.image[0]?.imageUrl || PLACEHOLDER_IMAGE;
                  } else if (relItem.images?.imageUrl) {
                    rawImg = relItem.images.imageUrl;
                  } else if (typeof relItem.image === "string" && relItem.image) {
                    rawImg = relItem.image;
                  } else if (relItem.imageUrl) {
                    rawImg = relItem.imageUrl;
                  }

                  const imgUrl = optimizeCloudinary(rawImg, 360);
                  const imgSrcSet = cloudinarySrcSet(rawImg, [200, 360, 480]);
                  const numPrice = Number(relItem.salePrice > 0 ? relItem.salePrice : relItem.price);
                  const priceLabel =
                    !isNaN(numPrice) && numPrice > 0
                      ? `${numPrice.toLocaleString("vi-VN")} VNĐ`
                      : "Liên hệ báo giá";

                  return (
                    <article
                      key={relItem.id || targetSlug}
                      className="pd-related-card"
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
                        to={relLink}
                        state={relLinkState}
                        className="pd-related-img-wrap"
                        onClick={() => startFaviconSpinner()}
                      >
                        <img
                          src={imgUrl}
                          srcSet={imgSrcSet}
                          sizes="(max-width: 768px) 48vw, 270px"
                          alt={relItem.name}
                          className="pd-related-img"
                          loading="lazy"
                          decoding="async"
                          width={270}
                          height={270}
                        />
                      </Link>
                      <div className="pd-related-body">
                        <h3 className="pd-related-name">
                          <Link
                            to={relLink}
                            state={relLinkState}
                            title={relItem.name}
                            onClick={() => startFaviconSpinner()}
                          >
                            {relItem.name}
                          </Link>
                        </h3>
                        <div className="pd-related-price">{priceLabel}</div>
                        <Link
                          to={relLink}
                          state={relLinkState}
                          className="pd-related-btn"
                          onClick={() => startFaviconSpinner()}
                        >
                          Xem chi tiết
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

      </div>

      {/* Sticky Mobile Bottom CTA Bar */}
      <div className="pd-mobile-sticky-bar" role="region" aria-label="Liên hệ báo giá nhanh">
        <a href="tel:0865130088" className="pd-sticky-call">
          Gọi ngay
        </a>
        <button
          type="button"
          className="pd-sticky-quote"
          onClick={() => setQuoteModalOpen(true)}
        >
          Yêu cầu báo giá
        </button>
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