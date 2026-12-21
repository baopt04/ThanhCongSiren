import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { queryClient } from "../../config/queryClient";
import {
  getAllProductsForCustomer,
  getAllProductsComplete,
  getByProductForCategeroy,
  detailProductForId,
  categorySections,
  searchCategoryBySlug,
  searchProducts,
} from "../../services/customer/CustomerProductService";
import { getAllCategoriesForCustomer } from "../../services/customer/CustomerCategoryService";
import { getAllPostsForCustomer } from "../../services/customer/CustomerPostService";
import { toSlug, getProductSlugOrId } from "../../utils/slugUtils";
import { preloadRouteChunks } from "../../utils/preloadChunks";

// ══════════════════════════════════════════════════════════════
// NHÓM 1: DỮ LIỆU TĨNH / ÍT THAY ĐỔI (Categories, Home Sections)
// ══════════════════════════════════════════════════════════════

// 1.1 Cây danh mục khách hàng
export const CATEGORIES_QUERY_KEY = ["customer", "categories"];

export function useCustomerCategoriesQuery() {
  return useQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: async () => {
      const res = await getAllCategoriesForCustomer();
      const raw = res?.data || res?.result || res || [];
      return Array.isArray(raw) ? raw : [];
    },
    staleTime: 15 * 60 * 1000, // 15 phút không cần gọi lại
    gcTime: 60 * 60 * 1000,    // Giữ trong RAM 60 phút
  });
}

export function getCachedCategoriesDirect() {
  return queryClient.getQueryData(CATEGORIES_QUERY_KEY);
}

export function prefetchCustomerCategories() {
  return queryClient.prefetchQuery({
    queryKey: CATEGORIES_QUERY_KEY,
    queryFn: async () => {
      const res = await getAllCategoriesForCustomer();
      const raw = res?.data || res?.result || res || [];
      return Array.isArray(raw) ? raw : [];
    },
    staleTime: 15 * 60 * 1000,
  });
}

// 1.2 Sections sản phẩm trang chủ
export const HOME_SECTIONS_QUERY_KEY = ["customer", "home-sections"];

export function useHomeSectionsQuery() {
  return useQuery({
    queryKey: HOME_SECTIONS_QUERY_KEY,
    queryFn: async () => {
      const res = await categorySections();
      const data = res?.data || (Array.isArray(res) ? res : []);
      return Array.isArray(data) ? data : [];
    },
    staleTime: 10 * 60 * 1000, // 10 phút
    gcTime: 30 * 60 * 1000,
  });
}

export function prefetchHomeSections() {
  return queryClient.prefetchQuery({
    queryKey: HOME_SECTIONS_QUERY_KEY,
    queryFn: async () => {
      const res = await categorySections();
      const data = res?.data || (Array.isArray(res) ? res : []);
      return Array.isArray(data) ? data : [];
    },
    staleTime: 10 * 60 * 1000,
  });
}


// ══════════════════════════════════════════════════════════════
// NHÓM 2: DANH SÁCH & CHI TIẾT (Products, Category Products, Posts)
// ══════════════════════════════════════════════════════════════

// 2.1 Tất cả sản phẩm phân trang
export const productListQueryKey = (page = 0, size = 12) => [
  "customer",
  "products",
  { page, size },
];

export function useCustomerProductsQuery(page = 0, size = 12, options = {}) {
  return useQuery({
    queryKey: productListQueryKey(page, size),
    queryFn: async () => {
      const res = await getAllProductsForCustomer({ page, size });
      return res;
    },
    staleTime: 5 * 60 * 1000, // 5 phút (override riêng cho danh sách sản phẩm)
    gcTime: 20 * 60 * 1000,
    placeholderData: keepPreviousData, // Giữ trang cũ hiển thị mượt mà khi đổi trang
    ...options,
  });
}

export const ALL_PRODUCTS_COMPLETE_KEY = ["customer", "products", "all-complete"];

export function useAllCustomerProductsQuery(options = {}) {
  return useQuery({
    queryKey: ALL_PRODUCTS_COMPLETE_KEY,
    queryFn: () => getAllProductsComplete({ size: 50 }),
    staleTime: 5 * 60 * 1000,
    gcTime: 20 * 60 * 1000,
    ...options,
  });
}

export function isAllProductsCacheFresh() {
  const data = queryClient.getQueryData(ALL_PRODUCTS_COMPLETE_KEY);
  const state = queryClient.getQueryState(ALL_PRODUCTS_COMPLETE_KEY);
  if (!data || !state || state.isInvalidated) return false;
  return Date.now() - (state.dataUpdatedAt || 0) < 5 * 60 * 1000;
}

export function prefetchAllCustomerProducts() {
  return queryClient.prefetchQuery({
    queryKey: ALL_PRODUCTS_COMPLETE_KEY,
    queryFn: () => getAllProductsComplete({ size: 50 }),
    staleTime: 5 * 60 * 1000,
    gcTime: 20 * 60 * 1000,
  });
}

function normalizeSearchText(str) {
  return String(str || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Tìm kiếm tức thì (0ms) trên toàn bộ danh sách sản phẩm đã có trong RAM cache
 * (hỗ trợ tìm không dấu, tìm theo mã model dù có hay không có dấu gạch ngang).
 */
export function searchProductsLocalFromCache(keyword) {
  const normQuery = normalizeSearchText(keyword);
  if (!normQuery) return [];
  const compactQuery = normQuery.replace(/[-\s]/g, "");
  const tokens = normQuery.split(/[\s-]+/).filter(Boolean);

  const cachedEntries = [
    [ALL_PRODUCTS_COMPLETE_KEY, queryClient.getQueryData(ALL_PRODUCTS_COMPLETE_KEY)],
    ...queryClient.getQueriesData({ queryKey: ["customer", "home-sections"] }),
    ...queryClient.getQueriesData({ queryKey: ["customer", "products"] }),
    ...queryClient.getQueriesData({ queryKey: ["customer", "search"] }),
  ];

  const byId = new Map();
  for (const [, data] of cachedEntries) {
    const list = extractProductsFromCachedData(data);
    for (const item of list) {
      if (!item || typeof item !== "object" || item.isActive === 0) continue;
      const key = item.id ?? item.slug ?? item.name;
      if (key && !byId.has(key)) {
        byId.set(key, item);
      }
    }
  }

  const scored = [];
  for (const item of byId.values()) {
    const hayRaw = `${item.name || ""} ${item.sku || ""} ${item.categoryName || ""} ${item.slug || ""}`;
    const normHay = normalizeSearchText(hayRaw);
    const compactHay = normHay.replace(/[-\s]/g, "");
    const normName = normalizeSearchText(item.name || "");
    const compactName = normName.replace(/[-\s]/g, "");

    const matchesAllTokens =
      tokens.length > 0 &&
      tokens.every((t) => normHay.includes(t) || compactHay.includes(t));
    if (!matchesAllTokens && !compactHay.includes(compactQuery)) {
      continue;
    }

    let score = 0;
    if (normName === normQuery || compactName === compactQuery) score += 100;
    else if (compactName.includes(compactQuery)) score += 60;
    else if (normName.includes(normQuery)) score += 50;
    if (tokens.every((t) => normName.includes(t))) score += 30;
    score += tokens.length * 5;

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, 12).map((s) => s.item);
}

export function prefetchCustomerProductsPage(page, size = 12) {
  if (typeof page !== "number" || page < 0) return;
  return queryClient.prefetchQuery({
    queryKey: productListQueryKey(page, size),
    queryFn: async () => {
      const res = await getAllProductsForCustomer({ page, size });
      return res;
    },
    staleTime: 5 * 60 * 1000, // 5 phút (khớp với useCustomerProductsQuery)
  });
}

// 2.2 Sản phẩm theo danh mục
export const categoryProductsQueryKey = (categoryId) => [
  "customer",
  "products",
  "category",
  String(categoryId),
];

export function useCategoryProductsQuery(categoryId, options = {}) {
  return useQuery({
    queryKey: categoryProductsQueryKey(categoryId),
    queryFn: async () => {
      if (!categoryId || categoryId === "all") return [];
      const res = await getByProductForCategeroy(categoryId);
      const list = res?.data || (Array.isArray(res) ? res : []);
      return Array.isArray(list) ? list : [];
    },
    enabled: Boolean(categoryId && categoryId !== "all"),
    staleTime: 5 * 60 * 1000, // 5 phút
    gcTime: 25 * 60 * 1000,
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function prefetchCategoryProducts(categoryId) {
  if (!categoryId || categoryId === "all") return;
  return queryClient.prefetchQuery({
    queryKey: categoryProductsQueryKey(categoryId),
    queryFn: async () => {
      const res = await getByProductForCategeroy(categoryId);
      const list = res?.data || (Array.isArray(res) ? res : []);
      return Array.isArray(list) ? list : [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

// 2.2b Sản phẩm theo slug danh mục
export const categoryProductsBySlugQueryKey = (slug) => [
  "customer",
  "products",
  "category-slug",
  String(slug),
];

export function useCategoryProductsBySlugQuery(slug, options = {}) {
  return useQuery({
    queryKey: categoryProductsBySlugQueryKey(slug),
    queryFn: async () => {
      if (!slug || slug === "all") return [];
      const res = await searchCategoryBySlug(slug);
      const list = res?.data || (Array.isArray(res) ? res : []);
      return Array.isArray(list) ? list : [];
    },
    enabled: Boolean(slug && slug !== "all"),
    staleTime: 5 * 60 * 1000,
    gcTime: 25 * 60 * 1000,
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function prefetchCategoryProductsBySlug(slug) {
  if (!slug || slug === "all") return;
  return queryClient.prefetchQuery({
    queryKey: categoryProductsBySlugQueryKey(slug),
    queryFn: async () => {
      const res = await searchCategoryBySlug(slug);
      const list = res?.data || (Array.isArray(res) ? res : []);
      return Array.isArray(list) ? list : [];
    },
    staleTime: 10 * 60 * 1000,
  });
}

// 2.3 Chi tiết sản phẩm
export const productDetailQueryKey = (productId) => [
  "customer",
  "product",
  String(productId),
];

function extractProductsFromCachedData(data) {
  if (!data) return [];
  if (Array.isArray(data)) {
    // home-sections trả về [{ categoryName, products: [...] }, ...]
    if (data.length > 0 && Array.isArray(data[0]?.products)) {
      return data.flatMap((sec) => sec.products || []);
    }
    return data;
  }
  const nested = data?.data || data?.result || data?.content;
  return Array.isArray(nested) ? nested : [];
}

function normalizeProductPreview(item) {
  if (!item || typeof item !== "object") return null;
  let images = [];
  if (Array.isArray(item.images) && item.images.length > 0) {
    images = item.images;
  } else if (Array.isArray(item.image) && item.image.length > 0) {
    images = item.image;
  } else if (typeof item.image === "string" && item.image) {
    images = [{ imageUrl: item.image, isPrimary: 1, displayOrder: 0 }];
  } else if (item.images?.imageUrl) {
    images = [item.images];
  } else if (item.imageUrl) {
    images = [{ imageUrl: item.imageUrl, isPrimary: 1, displayOrder: 0 }];
  }

  return {
    ...item,
    images,
    isActive: item.isActive ?? 1,
    __isPreview: true,
  };
}

function normalizeCompactSlug(value) {
  return toSlug(value).replace(/-/g, "");
}

function isProductSlugMatch(item, target) {
  if (!item || typeof item !== "object" || !target) return false;
  const normalizedTarget = toSlug(target) || String(target).toLowerCase();
  const compactTarget = normalizedTarget.replace(/-/g, "");
  return (
    String(item.id) === String(target) ||
    item.slug === target ||
    (item.slug && item.slug.replace(/-/g, "") === compactTarget) ||
    (item.name && toSlug(item.name) === normalizedTarget) ||
    (item.name && normalizeCompactSlug(item.name) === compactTarget)
  );
}

/**
 * Tìm nhanh dữ liệu cơ bản của sản phẩm từ cache danh sách / trang chủ / tìm kiếm
 * để hiển thị tức thì (0ms) trong lúc API /detail đang tải thông số & mô tả chi tiết.
 */
export function findProductInQueryCache(productIdOrSlug) {
  if (!productIdOrSlug) return undefined;

  const cachedEntries = [
    ...queryClient.getQueriesData({ queryKey: ["customer", "products"] }),
    ...queryClient.getQueriesData({ queryKey: ["customer", "home-sections"] }),
    ...queryClient.getQueriesData({ queryKey: ["customer", "search"] }),
  ];

  for (const [, data] of cachedEntries) {
    const list = extractProductsFromCachedData(data);
    for (const item of list) {
      if (isProductSlugMatch(item, productIdOrSlug)) {
        return normalizeProductPreview(item);
      }
    }
  }
  return undefined;
}

function syncProductDetailAliases(detailData, requestedKey) {
  if (!detailData || typeof detailData !== "object") return;
  const keys = new Set(
    [
      requestedKey,
      detailData.id,
      detailData.slug,
      detailData.name ? toSlug(detailData.name) : null,
    ].filter(Boolean)
  );
  keys.forEach((k) => {
    const qk = productDetailQueryKey(k);
    if (!queryClient.getQueryData(qk)) {
      queryClient.setQueryData(qk, detailData);
    }
  });
}

async function resolveProductIdFromCatalog(productIdOrSlug, previewFallback) {
  const fromPreview = previewFallback?.id || findProductInQueryCache(productIdOrSlug)?.id;
  if (fromPreview && String(fromPreview) !== String(productIdOrSlug)) {
    return fromPreview;
  }

  // Quét danh sách sản phẩm phân trang để đối chiếu slug / tên sản phẩm (kể cả khác dấu '-')
  let page = 0;
  let totalPages = 1;
  while (page < totalPages && page < 10) {
    const res = await getAllProductsForCustomer({ page, size: 50 });
    const list = extractProductsFromCachedData(res);
    const matched = list.find((item) => isProductSlugMatch(item, productIdOrSlug));
    if (matched?.id) {
      return matched.id;
    }
    const pTotal = res?.pagination?.totalPages;
    totalPages = typeof pTotal === "number" && pTotal > 0 ? pTotal : 1;
    if (list.length === 0) break;
    page += 1;
  }

  // Fallback cuối: thử tìm theo mã model/SKU ở phần cuối slug (vd: lk-jdl480)
  const parts = String(productIdOrSlug).split("-").filter(Boolean);
  const tailKeyword = parts.length >= 2 ? parts.slice(-2).join("-") : parts[0];
  if (tailKeyword) {
    try {
      const searchRes = await searchProducts(tailKeyword);
      const searchList = extractProductsFromCachedData(searchRes);
      const matched = searchList.find((item) => isProductSlugMatch(item, productIdOrSlug));
      if (matched?.id) {
        return matched.id;
      }
    } catch {
      // Bỏ qua lỗi search fallback
    }
  }

  return null;
}

async function fetchProductDetailWithFallback(productId, previewFallback) {
  try {
    const res = await detailProductForId(productId);
    const data = res?.data || res;
    syncProductDetailAliases(data, productId);
    return data;
  } catch (err) {
    const isNotFound =
      err?.response?.status === 404 ||
      err?.response?.data?.code === "PRODUCT_NOT_FOUND";
    if (!isNotFound) {
      throw err;
    }

    const resolvedId = await resolveProductIdFromCatalog(productId, previewFallback);
    if (!resolvedId || String(resolvedId) === String(productId)) {
      throw err;
    }

    const res = await detailProductForId(resolvedId);
    const data = res?.data || res;
    syncProductDetailAliases(data, productId);
    return data;
  }
}

export function useProductDetailQuery(productId, options = {}) {
  const { previewFallback, ...queryOptions } = options;
  return useQuery({
    queryKey: productDetailQueryKey(productId),
    queryFn: async () => {
      if (!productId) return null;
      return fetchProductDetailWithFallback(productId, previewFallback);
    },
    enabled: Boolean(productId),
    placeholderData: () =>
      findProductInQueryCache(productId) ||
      (previewFallback ? normalizeProductPreview(previewFallback) : undefined),
    retry: (failureCount, err) => {
      if (err?.response?.status === 404) return false;
      return failureCount < 1;
    },
    staleTime: 10 * 60 * 1000, // 10 phút
    gcTime: 30 * 60 * 1000,
    ...queryOptions,
  });
}

export function prefetchProductDetail(productId) {
  if (!productId) return;
  return queryClient.prefetchQuery({
    queryKey: productDetailQueryKey(productId),
    queryFn: async () => fetchProductDetailWithFallback(productId),
    staleTime: 10 * 60 * 1000,
  });
}

const _prefetchedBatchKeys = new Set();

/**
 * Chủ động tải trước chi tiết các sản phẩm đang hiển thị (tối đa `limit` sản phẩm,
 * chạy nền từng cặp 2 request để không nghẽn mạng), giúp click trên mobile & desktop tức thì.
 */
export function prefetchVisibleProductDetails(products = [], limit = 6) {
  if (!Array.isArray(products) || products.length === 0) return () => {};
  if (typeof navigator !== "undefined") {
    const conn =
      navigator.connection ||
      navigator.mozConnection ||
      navigator.webkitConnection;
    if (conn?.saveData || conn?.effectiveType === "2g" || conn?.effectiveType === "slow-2g") {
      return () => {};
    }
  }

  let cancelled = false;
  preloadRouteChunks.productDetail?.();

  const targets = [];
  for (const item of products) {
    if (targets.length >= limit) break;
    const key = getProductSlugOrId(item);
    if (!key || _prefetchedBatchKeys.has(key)) continue;
    const existing = queryClient.getQueryData(productDetailQueryKey(key));
    if (existing) {
      _prefetchedBatchKeys.add(key);
      continue;
    }
    targets.push(key);
  }

  if (targets.length === 0) return () => {};

  const run = async () => {
    for (let i = 0; i < targets.length; i += 2) {
      if (cancelled) break;
      const chunk = targets.slice(i, i + 2);
      chunk.forEach((k) => _prefetchedBatchKeys.add(k));
      await Promise.allSettled(chunk.map((k) => prefetchProductDetail(k)));
    }
  };

  let timerId = null;
  let idleId = null;
  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    idleId = window.requestIdleCallback(() => {
      if (!cancelled) run();
    }, { timeout: 1500 });
  } else {
    timerId = setTimeout(() => {
      if (!cancelled) run();
    }, 250);
  }

  return () => {
    cancelled = true;
    if (timerId !== null) clearTimeout(timerId);
    if (idleId !== null && typeof window !== "undefined" && "cancelIdleCallback" in window) {
      window.cancelIdleCallback(idleId);
    }
  };
}

// 2.4 Bài viết tin tức
export const NEWS_LIST_QUERY_KEY = ["customer", "posts"];

export function useCustomerPostsQuery(options = {}) {
  return useQuery({
    queryKey: NEWS_LIST_QUERY_KEY,
    queryFn: async () => {
      const res = await getAllPostsForCustomer();
      const rawList =
        res?.data?.content ||
        res?.data ||
        res?.content ||
        (Array.isArray(res) ? res : []);
      return Array.isArray(rawList) ? rawList : [];
    },
    staleTime: 5 * 60 * 1000, // 5 phút
    gcTime: 20 * 60 * 1000,
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function prefetchCustomerPosts() {
  return queryClient.prefetchQuery({
    queryKey: NEWS_LIST_QUERY_KEY,
    queryFn: async () => {
      const res = await getAllPostsForCustomer();
      const rawList =
        res?.data?.content ||
        res?.data ||
        res?.content ||
        (Array.isArray(res) ? res : []);
      return Array.isArray(rawList) ? rawList : [];
    },
    staleTime: 5 * 60 * 1000,
  });
}

export function getCachedPostsDirect() {
  return queryClient.getQueryData(NEWS_LIST_QUERY_KEY);
}

// ══════════════════════════════════════════════════════════════
// 3. PREFETCH TRANG CHỦ & APP START (Chạy song song, không block UI)
// ══════════════════════════════════════════════════════════════
export function prefetchHomepageCriticalData() {
  prefetchCustomerCategories();
  prefetchHomeSections();
  prefetchCategoryProductsBySlug("coi-bao-dong-co-lon");
  prefetchCustomerPosts();
}
