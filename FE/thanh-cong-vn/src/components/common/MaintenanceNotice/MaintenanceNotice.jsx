import { useState, useEffect, useCallback } from "react";
import { useLocation } from "react-router-dom";
import logoZalo from "../../../assets/images/Logo_Zalo.png";
import logoEmail from "../../../assets/images/icon_email.webp";
import logoKiThuat from "../../../assets/images/icon_ki_thuat.webp";
import logo_hotline from "../../../assets/images/icon_hotline.webp";

import { useQueryClient } from "@tanstack/react-query";
import {
  subscribeServiceHealth,
  getServiceHealthSnapshot,
  probeBackendHealth,
  dismissDegradedBanner,
  escalateToCachedView,
} from "../../../utils/serviceHealth";
import "./MaintenanceNotice.css";

const RETRY_INTERVAL_SECONDS = 30;

const REASON_CONTENT = {
  ddos: {
    badge: "BẢO VỆ HỆ THỐNG · LƯU LƯỢNG CAO",
    title: "Website đang bảo trì — Sẽ quay trở lại trong thời gian sớm nhất",
    description:
      "Hệ thống đang kích hoạt lớp bảo vệ do lưu lượng truy cập tăng đột biến bất thường hoặc tạm quá tải. Chúng tôi đang khẩn trương tối ưu để Website hoạt động ổn định trở lại ngay.",
  },
  timeout: {
    badge: "THÔNG BÁO BẢO TRÌ HỆ THỐNG",
    title: "Website đang bảo trì — Sẽ quay trở lại trong thời gian sớm nhất",
    description:
      "Máy chủ dữ liệu đang phản hồi chậm hơn bình thường nên tạm thời chưa thể tải thông tin sản phẩm. Mong quý khách thông cảm và thử lại sau ít phút.",
  },
  offline: {
    badge: "MẤT KẾT NỐI INTERNET",
    title: "Không thể kết nối mạng — Website sẽ tự khôi phục khi có mạng",
    description:
      "Thiết bị của bạn hiện đang ngoại tuyến hoặc đường truyền bị gián đoạn. Vui lòng kiểm tra lại Wi-Fi / 4G rồi nhấn Thử tải lại ngay.",
  },
  crash: {
    badge: "KHẮC PHỤC SỰ CỐ HIỂN THỊ",
    title: "Website đang bảo trì — Sẽ quay trở lại trong thời gian sớm nhất",
    description:
      "Trang vừa gặp sự cố kỹ thuật tạm thời hoặc vừa được cập nhật phiên bản mới. Quý khách vui lòng nhấn Tải lại trang hoặc liên hệ trực tiếp Hotline bên dưới.",
  },
  maintenance: {
    badge: "NÂNG CẤP & BẢO TRÌ ĐỊNH KỲ",
    title: "Website đang bảo trì — Sẽ quay trở lại trong thời gian sớm nhất",
    description:
      "Thành Công Việt Nam đang tiến hành bảo trì và nâng cấp hệ thống để phục vụ quý khách tốt hơn. Trong lúc chờ đợi, quý khách vui lòng liên hệ trực tiếp Hotline bên dưới.",
  },
  backend: {
    badge: "THÔNG BÁO BẢO TRÌ HỆ THỐNG",
    title: "Website đang bảo trì — Sẽ quay trở lại trong thời gian sớm nhất",
    description:
      "Máy chủ dữ liệu đang tạm thời bảo trì và nâng cấp nên tạm thời chưa thể truy cập. Hệ thống sẽ tự động quay trở lại trong thời gian sớm nhất. Mong quý khách thông cảm cho sự cố không mong muốn!",
  },
};

export function MaintenanceScreen({
  reason = "backend",
  checking = false,
  countdown = null,
  canViewCached = false,
  onRetry,
  onViewCached,
}) {
  const copy = REASON_CONTENT[reason] || REASON_CONTENT.backend;

  useEffect(() => {
    if (typeof document === "undefined") return undefined;
    let robotsMeta = document.querySelector('meta[name="robots"]');
    const prevContent = robotsMeta?.getAttribute("content") || "";
    let created = false;
    if (!robotsMeta) {
      robotsMeta = document.createElement("meta");
      robotsMeta.setAttribute("name", "robots");
      document.head.appendChild(robotsMeta);
      created = true;
    }
    robotsMeta.setAttribute("content", "noindex,nofollow");
    return () => {
      if (created) {
        robotsMeta.remove();
      } else if (prevContent) {
        robotsMeta.setAttribute("content", prevContent);
      }
    };
  }, []);

  return (
    <div
      className="tc-maint-overlay"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="tc-maint-heading"
    >
      <div className="tc-maint-card">
        <div className="tc-maint-brand">
          <img
            src="/logo.png"
            alt="Logo Thành Công Việt Nam"
            className="tc-maint-logo"
            width={44}
            height={44}
          />
          <div className="tc-maint-brand-text">
            <span className="tc-maint-brand-name">THÀNH CÔNG VIỆT NAM</span>
            <span className="tc-maint-brand-sub">Còi Hú Báo Động · PCCC &amp; CNCH Lion King</span>
          </div>
        </div>

        <div className="tc-maint-icon-ring" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" />
          </svg>
        </div>

        <div className="tc-maint-badge">
          <span className="tc-maint-pulse-dot" aria-hidden="true" />
          <span>{copy.badge}</span>
        </div>

        <h1 id="tc-maint-heading" className="tc-maint-title">
          {copy.title}
        </h1>
        <p className="tc-maint-desc">{copy.description}</p>

        {typeof countdown === "number" && (
          <div className="tc-maint-status-pill">
            {checking ? (
              <span>Đang kiểm tra kết nối máy chủ...</span>
            ) : (
              <span>Tự động kiểm tra kết nối lại sau {countdown}s</span>
            )}
          </div>
        )}

        <div className="tc-maint-actions">
          <button
            type="button"
            className="tc-maint-btn-primary"
            onClick={onRetry}
            disabled={checking}
          >
            <svg
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={checking ? "tc-maint-spin" : undefined}
              aria-hidden="true"
            >
              <path d="M21 12a9 9 0 1 1-2.64-6.36" />
              <polyline points="21 3 21 9 15 9" />
            </svg>
            <span>{checking ? "Đang kết nối lại..." : "Thử tải lại ngay"}</span>
          </button>
          {/* 
          {canViewCached && (
            <button
              type="button"
              className="tc-maint-btn-secondary"
              onClick={onViewCached}
            >
              Xem tạm nội dung đã tải
            </button>
          )} */}
        </div>

        <div className="tc-maint-contact-box">
          <h2 className="tc-maint-contact-heading">
            Bạn cần tư vấn hoặc báo giá gấp? Liên hệ trực tiếp 24/7
          </h2>
          <div className="tc-maint-contact-grid">
            <a href="tel:0865130088" className="tc-maint-contact-item">
              <span className="tc-maint-contact-icon is-zalo" aria-hidden="true">
                <img src={logo_hotline} alt="" />
              </span>
              <span className="tc-maint-contact-meta">
                <span className="tc-maint-contact-label">Hotline CSKH &amp; Báo giá</span>
                <span className="tc-maint-contact-val">0865.130.088</span>
              </span>
            </a>

            <a href="tel:0364862148" className="tc-maint-contact-item">
              <span className="tc-maint-contact-icon is-zalo" aria-hidden="true">
                <img src={logoKiThuat} alt="" />
              </span>
              <span className="tc-maint-contact-meta">
                <span className="tc-maint-contact-label">Hotline kĩ thuật</span>
                <span className="tc-maint-contact-val">0364.862.148</span>
              </span>
            </a>

            <a
              href="https://zalo.me/0865130088"
              target="_blank"
              rel="noreferrer"
              className="tc-maint-contact-item"
            >
              <span className="tc-maint-contact-icon is-zalo" aria-hidden="true">
                <img src={logoZalo} alt="" />
              </span>
              <span className="tc-maint-contact-meta">
                <span className="tc-maint-contact-label">Tư vấn nhanh qua Zalo</span>
                <span className="tc-maint-contact-val">0865.130.088</span>
              </span>
            </a>

            <a href="mailto:coihubaodong@gmail.com" className="tc-maint-contact-item">
              <span className="tc-maint-contact-icon" aria-hidden="true">
                <span className="tc-maint-contact-icon is-zalo" aria-hidden="true">
                  <img src={logoEmail} alt="" />
                </span>
              </span>
              <span className="tc-maint-contact-meta">
                <span className="tc-maint-contact-label">Email tiếp nhận hồ sơ</span>
                <span className="tc-maint-contact-val">coihubaodong@gmail.com</span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export function ServiceOutageGuard() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const [health, setHealth] = useState(() => getServiceHealthSnapshot());
  const [checking, setChecking] = useState(false);
  const [countdown, setCountdown] = useState(RETRY_INTERVAL_SECONDS);

  const isAdminRoute = location.pathname.startsWith("/admin");

  useEffect(() => {
    return subscribeServiceHealth((next) => {
      setHealth(next);
      if (next.status === "healthy" || next.manualMaintenance) {
        setCountdown(RETRY_INTERVAL_SECONDS);
      }
    });
  }, []);

  const handleRetry = useCallback(async () => {
    if (checking) return;
    if (health.manualMaintenance) {
      window.location.reload();
      return;
    }
    setChecking(true);
    const recovered = await probeBackendHealth();
    setChecking(false);
    setCountdown(RETRY_INTERVAL_SECONDS);
    if (recovered) {
      queryClient.invalidateQueries();
    }
  }, [checking, health.manualMaintenance, queryClient]);

  // Tự động kiểm tra lại khi thiết bị khôi phục Internet hoặc tab được mở lại
  useEffect(() => {
    if (health.status === "healthy" || health.manualMaintenance) return undefined;

    const handleOnline = () => {
      handleRetry();
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [health.status, health.manualMaintenance, handleRetry]);

  // Đếm ngược & tự động thăm dò máy chủ mỗi 30 giây khi gặp sự cố
  useEffect(() => {
    if (health.status === "healthy" || health.manualMaintenance) {
      return undefined;
    }

    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      setCountdown((prev) => {
        if (prev <= 1) {
          handleRetry();
          return RETRY_INTERVAL_SECONDS;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [health.status, health.manualMaintenance, handleRetry]);

  // Không che màn hình toàn trang tại khu vực /admin để Admin luôn vào tắt bảo trì được
  if (isAdminRoute) {
    if (health.status !== "healthy" && !health.manualMaintenance && !health.bannerDismissed) {
      return (
        <div className="tc-maint-top-banner" role="status" aria-live="polite">
          <div className="tc-maint-top-banner-inner">
            <div className="tc-maint-top-msg">
              <span aria-hidden="true">⚠️</span>
              <span>
                Kết nối máy chủ đang gián đoạn hoặc quá tải — Trang khách hàng đang hiển thị thông báo bảo trì cho tới khi backend phản hồi dữ liệu trở lại.
              </span>
            </div>
            <div className="tc-maint-top-actions">
              <button
                type="button"
                className="tc-maint-top-btn"
                onClick={handleRetry}
                disabled={checking}
              >
                {checking ? "Đang kiểm tra..." : "Kiểm tra lại ngay"}
              </button>
              <button
                type="button"
                className="tc-maint-top-btn is-close"
                onClick={dismissDegradedBanner}
                aria-label="Ẩn thông báo tạm thời"
                title="Ẩn thông báo"
              >
                ✕
              </button>
            </div>
          </div>
        </div>
      );
    }
    return null;
  }

  if (health.manualMaintenance || health.status === "outage") {
    return (
      <MaintenanceScreen
        reason={health.reason || "backend"}
        checking={checking}
        countdown={health.manualMaintenance ? null : countdown}
        canViewCached={health.hasSuccessfulData && !health.manualMaintenance}
        onRetry={handleRetry}
        onViewCached={escalateToCachedView}
      />
    );
  }

  if (health.status === "degraded" && !health.bannerDismissed) {
    return (
      <div className="tc-maint-top-banner" role="status" aria-live="polite">
        <div className="tc-maint-top-banner-inner">
          <div className="tc-maint-top-msg">
            <span aria-hidden="true">⚠️</span>
            <span>
              Web đang bảo trì hoặc máy chủ tải cao, một số dữ liệu mới tạm thời chưa cập nhật — Hệ thống sẽ quay trở lại ổn định trong thời gian sớm nhất. Hotline:{" "}
              <strong>0865.130.088</strong>
            </span>
          </div>
          <div className="tc-maint-top-actions">
            <button
              type="button"
              className="tc-maint-top-btn"
              onClick={handleRetry}
              disabled={checking}
            >
              {checking ? "Đang thử lại..." : "Thử tải lại"}
            </button>
            <a href="tel:0865130088" className="tc-maint-top-btn">
              Gọi 0865.130.088
            </a>
            <button
              type="button"
              className="tc-maint-top-btn is-close"
              onClick={dismissDegradedBanner}
              aria-label="Ẩn thông báo tạm thời"
              title="Ẩn thông báo"
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
}
