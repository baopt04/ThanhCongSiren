import { useState, useRef, useEffect, lazy, Suspense, Fragment } from "react";
import { Link } from "react-router-dom";
import {
  RobotOutlined,
  SendOutlined,
  CloseOutlined,
  LoadingOutlined,
  ArrowRightOutlined,
  PhoneOutlined,
  FileTextOutlined,
  ReloadOutlined,
  ThunderboltOutlined,
  CheckCircleOutlined,
} from "@ant-design/icons";
import {
  DEFAULT_AI_WELCOME,
  askWebsiteAiAssistant,
  loadWebsiteKnowledge,
  submitAiLeadToTelegram,
} from "../../../../utils/aiCatalogEngine";
import { optimizeCloudinary } from "../../../../utils/cloudinary";
import { PLACEHOLDER_IMAGE } from "../../../../utils/placeholder";
import { startFaviconSpinner } from "../../../../utils/faviconSpinner";
import { preloadRouteChunks } from "../../../../utils/preloadChunks";
import { prefetchProductDetail } from "../../../../hooks/queries/customerQueries";
import "./AiChatbot.css";

const QuoteModal = lazy(() =>
  import("../QuoteModal/QuoteModal").then((m) => ({
    default: m.QuoteModal,
  }))
);

const QUICK_PROMPTS = [
  "Tôi muốn tìm còi báo động lớn",
  "Công ty có những loại còi nào?",
  "Chính sách bảo hành bao lâu?",
  "Hình thức thanh toán & giao hàng",
  "Tôi muốn nhân viên gọi lại",
];

const WELCOME_MESSAGE = {
  id: "welcome",
  role: "assistant",
  text: DEFAULT_AI_WELCOME,
  products: [],
  posts: [],
  matchedCategory: null,
  showQuoteAction: false,
  askPhoneForm: false,
};

function renderFormattedText(text) {
  if (!text) return null;
  const lines = String(text).split("\n");
  return lines.map((line, lineIdx) => {
    const parts = [];
    const regex = /(\*\*[^*]+\*\*|\*[^*]+\*)/g;
    let lastIndex = 0;
    let match;
    let tokenIdx = 0;
    while ((match = regex.exec(line)) !== null) {
      if (match.index > lastIndex) {
        parts.push(line.slice(lastIndex, match.index));
      }
      const token = match[0];
      if (token.startsWith("**")) {
        parts.push(<strong key={tokenIdx++}>{token.slice(2, -2)}</strong>);
      } else {
        parts.push(<em key={tokenIdx++}>{token.slice(1, -1)}</em>);
      }
      lastIndex = regex.lastIndex;
    }
    if (lastIndex < line.length) {
      parts.push(line.slice(lastIndex));
    }
    return (
      <Fragment key={lineIdx}>
        {parts.length > 0 ? parts : line}
        {lineIdx < lines.length - 1 && <br />}
      </Fragment>
    );
  });
}

function InlinePhoneLeadForm({ productName, categoryName, userQueryNote }) {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [sending, setSending] = useState(false);
  const [sentPhone, setSentPhone] = useState("");
  const [errMsg, setErrMsg] = useState("");

  const handleSubmitPhone = async (e) => {
    e.preventDefault();
    if (sending || sentPhone) return;
    setErrMsg("");
    setSending(true);
    try {
      await submitAiLeadToTelegram({
        phone,
        name,
        note: userQueryNote || "",
        productName,
        categoryName,
      });
      setSentPhone(phone.trim());
    } catch (err) {
      setErrMsg(err?.response?.data?.message || err?.message || "Số điện thoại chưa hợp lệ.");
    } finally {
      setSending(false);
    }
  };

  if (sentPhone) {
    return (
      <div className="tc-ai-lead-success">
        <CheckCircleOutlined />
        <span>
          Đã gửi SĐT <strong>{sentPhone}</strong> về bộ phận tư vấn. Nhân viên sẽ liên hệ lại sớm nhất!
        </span>
      </div>
    );
  }

  return (
    <form className="tc-ai-lead-form" onSubmit={handleSubmitPhone} noValidate>
      <div className="tc-ai-lead-title">Để lại số điện thoại nhân viên gọi lại ngay:</div>
      <div className="tc-ai-lead-fields">
        <input
          type="text"
          className="tc-ai-lead-input"
          placeholder="Họ tên (không bắt buộc)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          disabled={sending}
        />
        <div className="tc-ai-lead-phone-row">
          <input
            type="tel"
            className="tc-ai-lead-input"
            placeholder="Nhập SĐT / Zalo *"
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              if (errMsg) setErrMsg("");
            }}
            disabled={sending}
            required
          />
          <button type="submit" className="tc-ai-lead-submit" disabled={sending || !phone.trim()}>
            {sending ? <LoadingOutlined spin /> : "Gửi SĐT"}
          </button>
        </div>
      </div>
      {errMsg && <div className="tc-ai-lead-error">{errMsg}</div>}
    </form>
  );
}

export function AiChatbot({ defaultOpen = false }) {
  const [isOpen, setIsOpen] = useState(Boolean(defaultOpen));
  const [messages, setMessages] = useState([WELCOME_MESSAGE]);
  const [inputValue, setInputValue] = useState("");
  const [isThinking, setIsThinking] = useState(false);
  const [chatContext, setChatContext] = useState({
    lastCategorySlug: null,
    lastCategoryName: "",
    lastProductName: "",
  });
  const [quoteProduct, setQuoteProduct] = useState(null);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [mobileViewport, setMobileViewport] = useState(null);

  const messagesEndRef = useRef(null);
  const inputRef = useRef(null);

  const handleWarmKnowledge = () => {
    loadWebsiteKnowledge().catch(() => {});
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    handleWarmKnowledge();
    // Chỉ tự focus input trên desktop; trên mobile để người dùng chủ động chạm để bật bàn phím
    const timer = setTimeout(() => {
      if (typeof window !== "undefined" && window.innerWidth > 768) {
        inputRef.current?.focus();
      }
    }, 120);
    return () => clearTimeout(timer);
  }, [isOpen]);

  // Theo dõi VisualViewport trên điện thoại để co khung chat vừa khít phía trên bàn phím ảo
  useEffect(() => {
    if (!isOpen || typeof window === "undefined") {
      setMobileViewport(null);
      return undefined;
    }

    const updateViewport = () => {
      if (window.innerWidth > 768) {
        setMobileViewport(null);
        return;
      }
      const vv = window.visualViewport;
      const vw = vv ? vv.width : window.innerWidth;
      const vh = vv ? vv.height : window.innerHeight;
      const offsetTop = vv ? vv.offsetTop : 0;
      const keyboardOpen = vv ? vv.height < window.innerHeight * 0.8 : false;

      if (keyboardOpen) {
        const usableHeight = Math.max(230, vh - 12);
        setMobileViewport({
          keyboardOpen: true,
          top: Math.max(6, offsetTop + 6),
          width: Math.max(280, vw - 16),
          height: usableHeight,
        });
      } else {
        setMobileViewport({
          keyboardOpen: false,
          top: null,
          width: Math.max(280, vw - 20),
          height: Math.min(460, Math.max(320, Math.round(vh * 0.68))),
        });
      }
    };

    updateViewport();
    const vv = window.visualViewport;
    window.addEventListener("resize", updateViewport);
    if (vv) {
      vv.addEventListener("resize", updateViewport);
      vv.addEventListener("scroll", updateViewport);
    }

    return () => {
      window.removeEventListener("resize", updateViewport);
      if (vv) {
        vv.removeEventListener("resize", updateViewport);
        vv.removeEventListener("scroll", updateViewport);
      }
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isThinking, isOpen, mobileViewport?.keyboardOpen]);

  const sendMessage = async (rawText) => {
    const query = String(rawText ?? inputValue).trim();
    if (!query || isThinking) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      role: "user",
      text: query,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setIsThinking(true);

    try {
      const response = await askWebsiteAiAssistant(query, chatContext);

      setChatContext((prev) => ({
        lastCategorySlug: response.matchedCategory?.slug || prev.lastCategorySlug,
        lastCategoryName: response.matchedCategory?.name || prev.lastCategoryName,
        lastProductName: response.products?.[0]?.name || prev.lastProductName,
      }));

      const aiMsg = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: response.reply,
        products: response.products || [],
        posts: response.posts || [],
        matchedCategory: response.matchedCategory || null,
        showQuoteAction: Boolean(response.showQuoteAction),
        askPhoneForm: Boolean(response.askPhoneForm),
        sourceQuery: query,
        contextProductName: response.products?.[0]?.name || chatContext.lastProductName,
        contextCategoryName: response.matchedCategory?.name || chatContext.lastCategoryName,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      console.error("AI Chatbot error:", err);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          text:
            "Hiện tại tôi chưa có đủ thông tin chính xác về nội dung này. Quý khách vui lòng liên hệ hotline **0865.130.088** để được nhân viên kiểm tra và tư vấn cụ thể.",
          products: [],
          posts: [],
          matchedCategory: null,
          showQuoteAction: true,
          askPhoneForm: true,
          sourceQuery: query,
        },
      ]);
    } finally {
      setIsThinking(false);
    }
  };

  const handleResetChat = () => {
    setMessages([WELCOME_MESSAGE]);
    setChatContext({
      lastCategorySlug: null,
      lastCategoryName: "",
      lastProductName: "",
    });
    setInputValue("");
    inputRef.current?.focus();
  };

  const handleNavigateFromChat = () => {
    startFaviconSpinner();
    if (typeof window !== "undefined" && window.innerWidth <= 768) {
      setIsOpen(false);
    }
  };

  const mobileWidgetStyle =
    isOpen && mobileViewport
      ? mobileViewport.keyboardOpen
        ? {
            top: `${mobileViewport.top}px`,
            bottom: "auto",
            left: "8px",
            right: "8px",
            width: `${mobileViewport.width}px`,
            maxWidth: `${mobileViewport.width}px`,
          }
        : {
            width: `${mobileViewport.width}px`,
            maxWidth: `${mobileViewport.width}px`,
          }
      : undefined;

  const mobileWindowStyle =
    isOpen && mobileViewport
      ? {
          height: `${mobileViewport.height}px`,
          maxHeight: `${mobileViewport.height}px`,
        }
      : undefined;

  return (
    <div
      className={`tc-ai-chat-widget ${isOpen ? "is-open" : ""} ${
        mobileViewport?.keyboardOpen ? "is-keyboard-open" : ""
      }`}
      style={mobileWidgetStyle}
    >
      {isOpen && (
        <section
          className="tc-ai-window"
          style={mobileWindowStyle}
          role="dialog"
          aria-label="Trợ lý AI tư vấn sản phẩm Thành Công Việt Nam"
        >
          {/* Header */}
          <header className="tc-ai-header">
            <div className="tc-ai-header-left">
              <div className="tc-ai-avatar" aria-hidden="true">
                <RobotOutlined />
              </div>
              <div className="tc-ai-header-info">
                <h2 className="tc-ai-title">Trợ lý AI Thành Công VN</h2>
                <p className="tc-ai-subtitle">
                  <span className="tc-ai-online-dot" aria-hidden="true" />
                  Tư vấn trực tuyến · Hotline 0865.130.088
                </p>
              </div>
            </div>

            <div className="tc-ai-header-actions">
              <button
                type="button"
                className="tc-ai-icon-btn"
                onClick={handleResetChat}
                title="Làm mới cuộc trò chuyện"
                aria-label="Làm mới cuộc trò chuyện"
              >
                <ReloadOutlined />
              </button>
              <button
                type="button"
                className="tc-ai-icon-btn"
                onClick={() => setIsOpen(false)}
                title="Thu gọn trợ lý AI"
                aria-label="Thu gọn trợ lý AI"
              >
                <CloseOutlined />
              </button>
            </div>
          </header>

          {/* Message List */}
          <div className="tc-ai-messages">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`tc-ai-msg-row ${msg.role === "user" ? "is-user" : "is-assistant"}`}
              >
                <div className="tc-ai-bubble">
                  <div className="tc-ai-text">{renderFormattedText(msg.text)}</div>

                  {/* Product Recommendations */}
                  {msg.products && msg.products.length > 0 && (
                    <div className="tc-ai-products-list">
                      {msg.products.map((prod) => (
                        <div
                          key={prod.id || prod.slug}
                          className="tc-ai-product-card"
                          onMouseEnter={() => {
                            preloadRouteChunks.productDetail?.();
                            prefetchProductDetail(prod.slug || prod.id);
                          }}
                        >
                          <Link
                            to={prod.path}
                            state={{ productPreview: prod.preview }}
                            className="tc-ai-prod-thumb-wrap"
                            onClick={handleNavigateFromChat}
                          >
                            <img
                              src={
                                prod.image
                                  ? optimizeCloudinary(prod.image, 160)
                                  : PLACEHOLDER_IMAGE
                              }
                              alt={prod.name}
                              className="tc-ai-prod-thumb"
                              loading="lazy"
                              decoding="async"
                              width={60}
                              height={60}
                              onError={(e) => {
                                e.target.src = PLACEHOLDER_IMAGE;
                              }}
                            />
                          </Link>

                          <div className="tc-ai-prod-info">
                            {prod.categoryName && (
                              <span className="tc-ai-prod-cat">{prod.categoryName}</span>
                            )}
                            <Link
                              to={prod.path}
                              state={{ productPreview: prod.preview }}
                              className="tc-ai-prod-name"
                              title={prod.name}
                              onClick={handleNavigateFromChat}
                            >
                              {prod.name}
                            </Link>
                            {prod.specSummary && (
                              <p className="tc-ai-prod-spec">{prod.specSummary}</p>
                            )}
                            <div className="tc-ai-prod-footer">
                              <span className="tc-ai-prod-price">{prod.priceText}</span>
                              <div className="tc-ai-prod-links">
                                <button
                                  type="button"
                                  className="tc-ai-prod-quote-btn"
                                  onClick={() => {
                                    setQuoteProduct(prod.preview || prod);
                                    setQuoteModalOpen(true);
                                  }}
                                >
                                  Báo giá
                                </button>
                                <Link
                                  to={prod.path}
                                  state={{ productPreview: prod.preview }}
                                  className="tc-ai-prod-view-btn"
                                  onClick={handleNavigateFromChat}
                                >
                                  Chi tiết →
                                </Link>
                              </div>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Category View All CTA */}
                  {msg.matchedCategory && (
                    <Link
                      to={msg.matchedCategory.path}
                      className="tc-ai-cat-cta"
                      onClick={handleNavigateFromChat}
                    >
                      <span>
                        Xem tất cả{" "}
                        {msg.matchedCategory.totalCount > 0
                          ? `${msg.matchedCategory.totalCount} `
                          : ""}
                        sản phẩm {msg.matchedCategory.name}
                      </span>
                      <ArrowRightOutlined />
                    </Link>
                  )}

                  {/* Related Articles */}
                  {msg.posts && msg.posts.length > 0 && (
                    <div className="tc-ai-posts-box">
                      <div className="tc-ai-posts-label">
                        <FileTextOutlined /> Tài liệu & Tin tức liên quan:
                      </div>
                      {msg.posts.map((post) => (
                        <Link
                          key={post.id || post.slug}
                          to={post.path}
                          className="tc-ai-post-link"
                          onClick={handleNavigateFromChat}
                        >
                          • {post.title}
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Inline Lead Phone Capture (calls notificationTelegramQuote) */}
                  {msg.askPhoneForm && (
                    <InlinePhoneLeadForm
                      productName={msg.contextProductName}
                      categoryName={msg.contextCategoryName}
                      userQueryNote={msg.sourceQuery}
                    />
                  )}

                  {/* Quote / Hotline CTA */}
                  {msg.showQuoteAction && (
                    <div className="tc-ai-actions-row">
                      <button
                        type="button"
                        className="tc-ai-action-quote"
                        onClick={() => {
                          setQuoteProduct(msg.products?.[0]?.preview || null);
                          setQuoteModalOpen(true);
                        }}
                      >
                        Mở biểu mẫu báo giá chi tiết
                      </button>
                      <a href="tel:0865130088" className="tc-ai-action-call">
                        <PhoneOutlined /> 0865.130.088
                      </a>
                    </div>
                  )}
                </div>
              </div>
            ))}

            {isThinking && (
              <div className="tc-ai-msg-row is-assistant">
                <div className="tc-ai-bubble tc-ai-thinking">
                  <LoadingOutlined spin />
                  <span>Đang tra cứu thông tin trên website...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggestion Chips */}
          <div className="tc-ai-quick-chips" aria-label="Gợi ý câu hỏi nhanh">
            {QUICK_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="tc-ai-chip"
                disabled={isThinking}
                onClick={() => sendMessage(prompt)}
              >
                <ThunderboltOutlined />
                <span>{prompt}</span>
              </button>
            ))}
          </div>

          {/* Input Bar */}
          <form
            className="tc-ai-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <input
              ref={inputRef}
              type="text"
              className="tc-ai-input"
              placeholder="Hỏi sản phẩm, thông số hoặc nhập SĐT..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              disabled={isThinking}
              maxLength={300}
            />
            <button
              type="submit"
              className="tc-ai-send-btn"
              disabled={!inputValue.trim() || isThinking}
              aria-label="Gửi câu hỏi cho AI"
            >
              {isThinking ? <LoadingOutlined spin /> : <SendOutlined />}
            </button>
          </form>
        </section>
      )}

      {/* Floating Launcher Button (bottom-left, clear of right-side Zalo & mobile sticky bar) */}
      <button
        type="button"
        className="tc-ai-launcher"
        onClick={() => setIsOpen((v) => !v)}
        onMouseEnter={handleWarmKnowledge}
        aria-label={isOpen ? "Đóng Trợ lý AI" : "Mở Trợ lý AI tư vấn sản phẩm"}
        title="Trợ lý AI tư vấn sản phẩm 24/7"
      >
        <span className="tc-ai-launcher-icon" aria-hidden="true">
          {isOpen ? <CloseOutlined /> : <RobotOutlined />}
        </span>
        <span className="tc-ai-launcher-label">
          {isOpen ? "Đóng AI" : "Trợ lý AI"}
        </span>
        {!isOpen && <span className="tc-ai-launcher-badge" aria-hidden="true">AI</span>}
      </button>

      {quoteModalOpen && (
        <Suspense fallback={null}>
          <QuoteModal
            isOpen={quoteModalOpen}
            onClose={() => setQuoteModalOpen(false)}
            product={quoteProduct}
            quantity={1}
          />
        </Suspense>
      )}
    </div>
  );
}
