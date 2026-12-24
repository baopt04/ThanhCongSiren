import { useState, Suspense, lazy } from "react";
import { Header } from "../../components/layout/Header";
import { Footer } from "../../components/layout/Footer";
import { Outlet } from "react-router-dom";
import { RouteSkeleton } from "../../components/common/RouteSkeleton";
import { CloseOutlined } from "@ant-design/icons";
import zaloLogo from "../../assets/images/Logo_Zalo.png";
import phoneLogo from "../../assets/images/telephoner.png";
import messengerLogo from "../../assets/messenger-logo-icon-png_31773.png";
import "./MainLayout.css";

const loadAiChatbotChunk = () =>
  import("../../components/common/customer/AiChatbot/AiChatbot");
const AiChatbot = lazy(() =>
  loadAiChatbotChunk().then((m) => ({ default: m.AiChatbot }))
);

const ZALO_URL = "https://zalo.me/0865130088";
const MESSENGER_URL = "https://www.facebook.com/pcccchchthanhcong";
const HOTLINE_DISPLAY = "0865.130.088";
const HOTLINE_TEL = "0865130088";

export function MainLayout() {
  const [chatOpen, setChatOpen] = useState(false);
  const [aiMounted, setAiMounted] = useState(false);
  const [showFloatWidgets] = useState(true);

  return (
    <div className="tc-layout">
      <Header />
      <main className="tc-layout-main">
        <Suspense fallback={<RouteSkeleton />}>
          <Outlet />
        </Suspense>
      </main>

      {showFloatWidgets && (
        <>
          {/* Floating contact matching mockup — cạnh phải */}
          <div className="tc-floating-widget" aria-label="Liên hệ nhanh">
            <a
              href={`tel:${HOTLINE_TEL}`}
              className="tc-float-btn tc-mock-call-btn"
              title={`Gọi Hotline ${HOTLINE_DISPLAY}`}
              aria-label={`Gọi Hotline ${HOTLINE_DISPLAY}`}
            >
              <img
                src={phoneLogo}
                alt={`Gọi Hotline ${HOTLINE_DISPLAY}`}
                className="tc-float-icon-img"
                width={48}
                height={48}
              />
            </a>

            <a
              href={ZALO_URL}
              target="_blank"
              rel="noreferrer"
              className="tc-float-btn tc-mock-zalo-btn"
              title="Chat Zalo Tư Vấn Báo Giá"
              aria-label="Chat Zalo tư vấn báo giá"
            >
              <img
                src={zaloLogo}
                alt="Chat Zalo"
                className="tc-float-icon-img"
                width={48}
                height={48}
              />
            </a>

            <a
              href={MESSENGER_URL}
              target="_blank"
              rel="noreferrer"
              className="tc-float-btn tc-mock-messenger-btn"
              title="Chat Facebook Messenger"
              aria-label="Chat Facebook Messenger"
            >
              <img
                src={messengerLogo}
                alt="Chat Facebook Messenger"
                className="tc-float-icon-img"
                width={48}
                height={48}
              />
            </a>
          </div>

          {/* Widget Zalo kiểu chat bubble */}
          <div className="tc-zalo-chat-widget">
            {chatOpen && (
              <div className="tc-zalo-chat-bubble" role="dialog" aria-label="Tin nhắn hỗ trợ">
                <button
                  type="button"
                  className="tc-zalo-chat-close"
                  aria-label="Đóng"
                  onClick={() => setChatOpen(false)}
                >
                  <CloseOutlined />
                </button>
                <p>Xin chào! tôi có thể giúp gì cho bạn?</p>
                <p>Nếu bạn chờ quá lâu vui lòng liên hệ</p>
                <p>hoặc add zalo số điện thoại:</p>
                <a href={`tel:${HOTLINE_TEL}`} className="tc-zalo-chat-phone">
                  {HOTLINE_DISPLAY.replace(/\./g, "")}
                </a>
              </div>
            )}

            <a
              href={ZALO_URL}
              target="_blank"
              rel="noreferrer"
              className="tc-zalo-chat-launcher"
              title="Chat Zalo tư vấn nhanh"
              aria-label="Chat Zalo tư vấn nhanh"
              onClick={() => setChatOpen(true)}
            >
              <span className="tc-zalo-chat-icon" aria-hidden="true">
                <svg viewBox="0 0 48 48" width="28" height="28" fill="none">
                  <path
                    d="M24 8C14.6 8 7 14.5 7 22.5c0 4.6 2.5 8.7 6.4 11.4-.2 1.8-.9 4.2-2.6 6.1 0 0 4.1-.5 7.3-2.7 1.8.5 3.8.7 5.9.7 9.4 0 17-6.5 17-14.5S33.4 8 24 8z"
                    fill="#fff"
                  />
                  <path
                    d="M16.5 23.2c1.4 1.6 3.6 2.6 7.5 2.6s6.1-1 7.5-2.6"
                    stroke="#00b14f"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              </span>
              <span className="tc-zalo-chat-badge" aria-hidden="true">1</span>
            </a>
          </div>

          {/* Trợ lý AI khai thác dữ liệu sản phẩm trực tiếp trên web (tải lười khi tương tác) */}
          {aiMounted ? (
            <Suspense fallback={null}>
              <AiChatbot defaultOpen />
            </Suspense>
          ) : (
            <div className="tc-ai-chat-widget tc-ai-placeholder-widget">
              <button
                type="button"
                className="tc-ai-launcher"
                onMouseEnter={() => {
                  loadAiChatbotChunk().catch(() => {});
                }}
                onTouchStart={() => {
                  loadAiChatbotChunk().catch(() => {});
                }}
                onClick={() => setAiMounted(true)}
                aria-label="Mở Trợ lý AI tư vấn sản phẩm"
                title="Trợ lý AI tư vấn sản phẩm 24/7"
              >
                <span className="tc-ai-launcher-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="19" height="19" fill="currentColor">
                    <path d="M12 2a1 1 0 0 1 1 1v1h3a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3h3V3a1 1 0 0 1 1-1zm-4 6v7h8V8H8zm2 2a1.25 1.25 0 1 1 0 2.5A1.25 1.25 0 0 1 10 10zm4 0a1.25 1.25 0 1 1 0 2.5A1.25 1.25 0 0 1 14 10zm-4 4h4v1h-4v-1z" />
                  </svg>
                </span>
                <span className="tc-ai-launcher-label">Trợ lý AI</span>
                <span className="tc-ai-launcher-badge" aria-hidden="true">AI</span>
              </button>
            </div>
          )}
        </>
      )}

      <Footer />
    </div>
  );
}
