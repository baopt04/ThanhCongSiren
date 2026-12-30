import axios from "axios";
import { API_BASE_URL } from "../api/config";

const FAILURE_WINDOW_MS = 45 * 1000;
const OUTAGE_RECOVERY_GRACE_MS = 2500;
const OUTAGE_THRESHOLD = 2;
const STORAGE_KEY = "tc_admin_maintenance_mode";
const CHANNEL_NAME = "tc-maintenance-channel";

const isEnvMaintenance =
  typeof import.meta !== "undefined" &&
  import.meta.env?.VITE_MAINTENANCE_MODE === "true";

function readAdminMaintenanceStorage() {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "true";
  } catch {
    return false;
  }
}

const initialAdminMaint = readAdminMaintenanceStorage();
const initialManualMaint = isEnvMaintenance || initialAdminMaint;

let state = {
  status: initialManualMaint ? "outage" : "healthy", // "healthy" | "degraded" | "outage"
  reason: initialManualMaint ? "maintenance" : null, // "ddos" | "timeout" | "backend" | "offline" | "maintenance" | null
  failureCount: 0,
  firstFailureAt: 0,
  lastFailureAt: 0,
  hasSuccessfulData: false,
  bannerDismissed: false,
  lastStatusCode: null,
  lastErrorMessage: "",
  envMaintenance: isEnvMaintenance,
  adminMaintenance: initialAdminMaint,
  manualMaintenance: initialManualMaint,
};

const listeners = new Set();

function notifyListeners() {
  const snapshot = { ...state };
  listeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch {
      // ignore subscriber errors
    }
  });
}

let broadcastChannel = null;
if (typeof window !== "undefined") {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      broadcastChannel = new BroadcastChannel(CHANNEL_NAME);
      broadcastChannel.addEventListener("message", (event) => {
        if (event?.data?.type === "ADMIN_MAINTENANCE_CHANGE") {
          syncAdminMaintenanceState(Boolean(event.data.enabled));
        }
      });
    }
  } catch {
    // ignore BroadcastChannel unsupported errors
  }

  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY) {
      syncAdminMaintenanceState(event.newValue === "true");
    }
  });
}

function syncAdminMaintenanceState(enabled) {
  const nextAdmin = Boolean(enabled);
  const nextManual = state.envMaintenance || nextAdmin;

  state = {
    ...state,
    adminMaintenance: nextAdmin,
    manualMaintenance: nextManual,
    status: nextManual
      ? "outage"
      : state.failureCount >= OUTAGE_THRESHOLD
        ? "outage"
        : "healthy",
    reason: nextManual
      ? "maintenance"
      : state.failureCount >= OUTAGE_THRESHOLD
        ? state.reason || "backend"
        : null,
  };
  notifyListeners();
}

export function setAdminMaintenanceMode(enabled) {
  const nextEnabled = Boolean(enabled);
  if (typeof window !== "undefined") {
    try {
      if (nextEnabled) {
        window.localStorage.setItem(STORAGE_KEY, "true");
      } else {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
    try {
      broadcastChannel?.postMessage({
        type: "ADMIN_MAINTENANCE_CHANGE",
        enabled: nextEnabled,
      });
    } catch {
      // ignore broadcast errors
    }
  }
  syncAdminMaintenanceState(nextEnabled);
}

export function getServiceHealthSnapshot() {
  return { ...state };
}

export function subscribeServiceHealth(listener) {
  listeners.add(listener);
  listener({ ...state });
  return () => {
    listeners.delete(listener);
  };
}

function classifyOutageReason(error) {
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    return "offline";
  }
  const status = error?.response?.status;
  if (status === 429) return "ddos";
  if (
    error?.code === "ECONNABORTED" ||
    error?.code === "ETIMEDOUT" ||
    /timeout/i.test(error?.message || "")
  ) {
    return "timeout";
  }
  return "backend";
}

function isOutageError(error) {
  if (!error) return false;
  if (axios.isCancel(error) || error.code === "ERR_CANCELED") {
    return false;
  }

  const config = error.config || {};
  const url = String(config.url || "");
  if (config.skipHealthMonitor === true || url.includes("/quote")) {
    return false;
  }

  const status = error.response?.status;
  if (!error.response) {
    // Mất kết nối mạng, gateway trả về lỗi không kèm CORS header, hoặc timeout
    return true;
  }

  // Bị giới hạn tốc độ (DDoS) hoặc lỗi gateway / server quá tải
  if (status === 429 || status === 502 || status === 503 || status === 504) {
    return true;
  }

  // GET dữ liệu trả về 5xx là backend lỗi không kéo được dữ liệu
  const method = String(config.method || "get").toLowerCase();
  if (status >= 500 && method === "get") {
    return true;
  }

  return false;
}

function hasValidJsonDataPayload(data) {
  if (!data || typeof data === "string") return false;
  if (data.success === false) return false;
  if (Array.isArray(data)) return data.length > 0;
  if (Array.isArray(data.data)) return data.data.length > 0;
  if (Array.isArray(data.content)) return data.content.length > 0;
  if (Array.isArray(data.result)) return data.result.length > 0;
  if (data.data && typeof data.data === "object") return true;
  if (data.id || data.name || data.slug) return true;
  return false;
}

function isPrimaryProductDataResponse(response) {
  const url = String(response?.config?.url || "");
  const method = String(response?.config?.method || "get").toLowerCase();
  if (method !== "get") return false;
  if (!url.includes("/customer/product") || url.includes("/quote")) {
    return false;
  }
  return hasValidJsonDataPayload(response?.data);
}

export function reportApiSuccess(response = null, { verifiedProbe = false } = {}) {
  if (state.manualMaintenance) return;

  // Khi hệ thống đang ở trạng thái bảo trì/sập (outage), KHÔNG tự tắt bởi các request phụ
  // hoặc các response rơi rớt ngay sau thời điểm vừa lỗi. Chỉ tắt khi probe xác nhận
  // hoặc endpoint /customer/product thật sự trả dữ liệu hợp lệ trở lại.
  if (state.status === "outage" && !verifiedProbe) {
    const now = Date.now();
    const pastGraceWindow = now - state.lastFailureAt >= OUTAGE_RECOVERY_GRACE_MS;
    if (!pastGraceWindow || !isPrimaryProductDataResponse(response)) {
      return;
    }
  }

  const nextHasData =
    state.hasSuccessfulData ||
    verifiedProbe ||
    isPrimaryProductDataResponse(response);

  const hadIssue =
    state.status !== "healthy" ||
    state.failureCount > 0 ||
    state.bannerDismissed ||
    state.hasSuccessfulData !== nextHasData;

  if (!hadIssue) return;

  state = {
    ...state,
    status: "healthy",
    reason: null,
    failureCount: 0,
    firstFailureAt: 0,
    lastFailureAt: 0,
    hasSuccessfulData: nextHasData,
    bannerDismissed: false,
    lastStatusCode: null,
    lastErrorMessage: "",
  };
  notifyListeners();
}

export function reportApiFailure(error) {
  if (state.manualMaintenance) return;
  if (!isOutageError(error)) return;

  const now = Date.now();
  const isWithinWindow =
    state.firstFailureAt > 0 && now - state.firstFailureAt <= FAILURE_WINDOW_MS;

  const nextFailureCount = isWithinWindow ? state.failureCount + 1 : 1;
  const firstFailureAt = isWithinWindow ? state.firstFailureAt : now;
  const reason = classifyOutageReason(error);
  const status = error?.response?.status ?? null;

  let nextHealthStatus = state.status;
  if (reason === "ddos" || status === 503 || nextFailureCount >= OUTAGE_THRESHOLD) {
    nextHealthStatus = "outage";
  }

  state = {
    ...state,
    status: nextHealthStatus,
    reason,
    failureCount: nextFailureCount,
    firstFailureAt,
    lastFailureAt: now,
    bannerDismissed: nextHealthStatus === "outage" ? false : state.bannerDismissed,
    lastStatusCode: status,
    lastErrorMessage: error?.message || "",
  };
  notifyListeners();
}

export function dismissDegradedBanner() {
  if (state.status === "degraded") {
    state = { ...state, bannerDismissed: true };
    notifyListeners();
  }
}

export function escalateToCachedView() {
  if (state.hasSuccessfulData && state.status === "outage" && !state.manualMaintenance) {
    state = { ...state, status: "degraded", bannerDismissed: true };
    notifyListeners();
  }
}

export async function probeBackendHealth() {
  if (state.manualMaintenance) return false;
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    state = { ...state, reason: "offline" };
    notifyListeners();
    return false;
  }

  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), 9000) : null;

  try {
    const base = String(API_BASE_URL || "/api/v1").replace(/\/+$/, "");
    // Kiểm tra đúng endpoint kéo dữ liệu sản phẩm thật để đảm bảo backend đã trả về dữ liệu
    const res = await fetch(`${base}/customer/product?page=0&size=1&_hc=${Date.now()}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: controller?.signal,
    });

    if (res.ok) {
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("text/html")) {
        state = { ...state, reason: "backend", lastStatusCode: 502 };
        notifyListeners();
        return false;
      }
      const json = await res.json().catch(() => null);
      if (hasValidJsonDataPayload(json)) {
        reportApiSuccess(null, { verifiedProbe: true });
        return true;
      }
      state = { ...state, reason: "backend", lastStatusCode: res.status };
      notifyListeners();
      return false;
    }

    if (res.status === 429) {
      state = { ...state, reason: "ddos", lastStatusCode: 429 };
    } else if (res.status >= 500) {
      state = { ...state, reason: "backend", lastStatusCode: res.status };
    }
    notifyListeners();
    return false;
  } catch (err) {
    const nextReason =
      err?.name === "AbortError" ? "timeout" : classifyOutageReason(err);
    state = { ...state, reason: nextReason };
    notifyListeners();
    return false;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
