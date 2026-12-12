import { useState, useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";
import "./RouteSkeleton.css";

/**
 * Skeleton cho các trang bảng dữ liệu Admin (Sản phẩm, Thương hiệu, Danh mục, Bài viết, Người dùng...)
 */
export function AdminTableSkeleton() {
  return null;
}

export function AdminDashboardSkeleton() {
  return null;
}

export function CustomerListingSkeleton({ count = 8 }) {
  return (
    <div className="tc-listing-product-grid" aria-busy="true" aria-label="Đang tải sản phẩm...">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="tc-sk-cust-card">
          <div className="tc-skeleton-shimmer tc-sk-cust-card-img" />
          <div className="tc-sk-cust-card-body">
            <div className="tc-skeleton-shimmer tc-sk-cust-card-badge" />
            <div className="tc-skeleton-shimmer tc-sk-cust-card-line1" />
            <div className="tc-skeleton-shimmer tc-sk-cust-card-line2" />
            <div className="tc-skeleton-shimmer tc-sk-cust-card-spec" />
            <div className="tc-sk-cust-card-footer">
              <div className="tc-skeleton-shimmer tc-sk-cust-card-price" />
              <div className="tc-skeleton-shimmer tc-sk-cust-card-btn" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function CustomerDetailSkeleton() {
  return (
    <div className="pd-page" aria-busy="true" aria-label="Đang tải chi tiết sản phẩm...">
      <div className="tc-route-progress-bar" />
      <div className="tc-skeleton-customer">
        <div className="tc-sk-cust-container">
          <div className="tc-sk-cust-crumb" style={{ marginBottom: 24 }}>
            <div className="tc-skeleton-shimmer" style={{ width: 240, height: 16 }} />
          </div>
          <div className="tc-sk-detail-grid">
            <div>
              <div className="tc-skeleton-shimmer tc-sk-detail-main-img" />
              <div className="tc-sk-detail-thumbs">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="tc-skeleton-shimmer tc-sk-detail-thumb" />
                ))}
              </div>
            </div>
            <div>
              <div className="tc-skeleton-shimmer tc-sk-detail-title" />
              <div className="tc-skeleton-shimmer tc-sk-detail-badge" />
              <div className="tc-skeleton-shimmer tc-sk-detail-price" />
              <div className="tc-sk-detail-specs">
                <div className="tc-skeleton-shimmer tc-sk-detail-spec-row" />
                <div className="tc-skeleton-shimmer tc-sk-detail-spec-row" />
                <div className="tc-skeleton-shimmer tc-sk-detail-spec-row" />
              </div>
              <div className="tc-sk-detail-actions">
                <div className="tc-skeleton-shimmer tc-sk-detail-btn" />
                <div className="tc-skeleton-shimmer tc-sk-detail-btn" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * RouteSkeleton: Khung hiển thị khi đang tải (Suspense fallback) cho các trang khách
 * Đảm bảo header/footer không mất và có hiệu ứng shimmer mượt mà.
 */
export function RouteSkeleton({ children }) {
  if (children) return <>{children}</>;
  return (
    <div className="tc-route-skeleton-container" aria-busy="true" aria-label="Đang tải trang...">
      <div className="tc-route-progress-bar" />
      <div className="tc-skeleton-customer">
        <div className="tc-sk-cust-container">
          <div className="tc-sk-cust-banner">
            <div className="tc-skeleton-shimmer tc-sk-cust-crumb" />
            <div className="tc-skeleton-shimmer tc-sk-cust-title" />
            <div className="tc-skeleton-shimmer tc-sk-cust-desc" />
          </div>
          <div className="tc-sk-cust-filters">
            <div className="tc-skeleton-shimmer tc-sk-cust-pill" />
            <div className="tc-skeleton-shimmer tc-sk-cust-pill" />
            <div className="tc-skeleton-shimmer tc-sk-cust-pill" />
            <div className="tc-skeleton-shimmer tc-sk-cust-pill" />
          </div>
          <div className="tc-sk-cust-grid">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="tc-sk-cust-card">
                <div className="tc-skeleton-shimmer tc-sk-cust-card-img" />
                <div className="tc-sk-cust-card-body">
                  <div className="tc-skeleton-shimmer tc-sk-cust-card-badge" />
                  <div className="tc-skeleton-shimmer tc-sk-cust-card-line1" />
                  <div className="tc-skeleton-shimmer tc-sk-cust-card-line2" />
                  <div className="tc-skeleton-shimmer tc-sk-cust-card-spec" />
                  <div className="tc-sk-cust-card-footer">
                    <div className="tc-skeleton-shimmer tc-sk-cust-card-price" />
                    <div className="tc-skeleton-shimmer tc-sk-cust-card-btn" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export default RouteSkeleton;
