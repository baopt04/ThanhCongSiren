import apiClient from "../../api/client";
const API_ENDPOINT = "/customer/product";

// Module-level caches with TTL (3 phút)
const CACHE_TTL = 3 * 60 * 1000;

let _categorySectionsCache = null;
let _categorySectionsTime = 0;

const _productDetailCache = new Map();
const _categoryProductsCache = new Map();

function extractPaginatedList(payload) {
    if (Array.isArray(payload)) return payload;
    if (Array.isArray(payload?.data)) return payload.data;
    if (Array.isArray(payload?.content)) return payload.content;
    if (Array.isArray(payload?.result)) return payload.result;
    return [];
}

function dedupeProductsById(items) {
    const seen = new Set();
    const out = [];
    for (const item of items) {
        if (!item || typeof item !== "object") continue;
        const key = item.id ?? item.slug ?? item.name;
        if (key && seen.has(key)) continue;
        if (key) seen.add(key);
        out.push(item);
    }
    return out;
}

export const getAllProductsForCustomer = async (params = {}) => {
    try {
        const queryParams = typeof params === "number" ? { page: params } : params;
        const response = await apiClient.get(`${API_ENDPOINT}`, { params: queryParams });
        return response.data;
    } catch (error) {
        console.log("Error getAll products for customer", error);
        throw error;
    };
};

export const getAllProductsComplete = async ({ size = 50 } = {}) => {
    const first = await getAllProductsForCustomer({ page: 0, size });
    const firstList = extractPaginatedList(first);
    const totalPages = Number(first?.pagination?.totalPages) || 1;

    if (totalPages <= 1) {
        return first;
    }

    const restPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, i) =>
            getAllProductsForCustomer({ page: i + 1, size })
        )
    );
    const merged = dedupeProductsById([
        ...firstList,
        ...restPages.flatMap((res) => extractPaginatedList(res)),
    ]);

    return {
        ...first,
        data: merged,
        pagination: {
            page: 0,
            size: merged.length,
            totalPages: 1,
            totalElements: merged.length,
        },
    };
};

export const detailProductForId = async (id, { force = false } = {}) => {
    const now = Date.now();
    if (!force && _productDetailCache.has(id)) {
        const cached = _productDetailCache.get(id);
        if (now - cached.time < CACHE_TTL) {
            return cached.data;
        }
    }
    const response = await apiClient.get(`${API_ENDPOINT}/detail/${id}`);
    _productDetailCache.set(id, { data: response.data, time: now });
    return response.data;
};

export const searchProducts = async (keyword, signal = null) => {
    const response = await apiClient.get(`${API_ENDPOINT}/search`, {
        params: { keyword },
        signal: signal || undefined,
    });
    return response.data;
};

export const searchCategoryBySlug = async (slug, params = {}) => {
    const queryParams = typeof params === "number" ? { page: params } : (params || {});
    const isExplicitPage = queryParams.page !== undefined;
    const requestParams = isExplicitPage
        ? queryParams
        : { page: 0, size: 50, ...queryParams };

    const response = await apiClient.get(`${API_ENDPOINT}/category/${slug}`, {
        params: requestParams,
    });
    const first = response.data;
    if (isExplicitPage) return first;

    const totalPages = Number(first?.pagination?.totalPages) || 1;
    if (totalPages <= 1) return first;

    const restPages = await Promise.all(
        Array.from({ length: totalPages - 1 }, (_, i) =>
            apiClient
                .get(`${API_ENDPOINT}/category/${slug}`, {
                    params: { ...requestParams, page: i + 1 },
                })
                .then((r) => r.data)
        )
    );
    const merged = dedupeProductsById([
        ...extractPaginatedList(first),
        ...restPages.flatMap((res) => extractPaginatedList(res)),
    ]);

    return {
        ...first,
        data: merged,
        pagination: {
            page: 0,
            size: merged.length,
            totalPages: 1,
            totalElements: merged.length,
        },
    };
};

export const categorySections = async ({ force = false } = {}) => {
    const now = Date.now();
    if (!force && _categorySectionsCache && (now - _categorySectionsTime) < CACHE_TTL) {
        return _categorySectionsCache;
    }
    const response = await apiClient.get(`${API_ENDPOINT}/home/category-sections`);
    _categorySectionsCache = response.data;
    _categorySectionsTime = now;
    return response.data;
};

export function normalizeVietnamPhone(rawPhone) {
    if (!rawPhone) return "";
    let cleaned = String(rawPhone).trim().replace(/[\s.()-]/g, "");
    if (cleaned.startsWith("+84")) {
        cleaned = "0" + cleaned.slice(3);
    } else if (cleaned.startsWith("84") && cleaned.length >= 10) {
        cleaned = "0" + cleaned.slice(2);
    }
    return cleaned;
}

export const notificationTelegramQuote = async (data = {}) => {
    const rawName = String(data.name || data.fullName || "").trim();
    const normalizedPhone = normalizeVietnamPhone(
        data.numberPhone || data.phone || data.phoneNumber || ""
    );
    const project = String(data.project || data.subject || "Yêu cầu báo giá").trim();
    const note = String(data.note || data.message || "").trim();

    if (!normalizedPhone) {
        throw new Error("Vui lòng nhập số điện thoại liên hệ.");
    }

    const payload = {
        name: rawName || "Khách hàng yêu cầu báo giá",
        numberPhone: normalizedPhone,
        project,
        note: note || `Số điện thoại liên hệ: ${normalizedPhone}`,
    };

    const response = await apiClient.post(`${API_ENDPOINT}/quote`, payload, {
        skipAuth: true,
    });

    if (response.data && response.data.success === false) {
        throw new Error(response.data.message || "Không thể gửi yêu cầu báo giá.");
    }

    return response.data;
};

export const getByProductForCategeroy = async (idCategory, params = {}, { force = false } = {}) => {
    const queryParams = typeof params === "number" ? { page: params } : (params || {});
    const isExplicitPage = queryParams.page !== undefined;
    const requestParams = isExplicitPage
        ? queryParams
        : { page: 0, size: 50, ...queryParams };
    const cacheKey = `${idCategory}_${JSON.stringify(requestParams)}_${isExplicitPage ? "page" : "all"}`;
    const now = Date.now();

    if (!force && _categoryProductsCache.has(cacheKey)) {
        const cached = _categoryProductsCache.get(cacheKey);
        if (now - cached.time < CACHE_TTL) {
            return cached.data;
        }
    }

    try {
        const response = await apiClient.get(
            `${API_ENDPOINT}/${idCategory}/products`,
            { params: requestParams }
        );
        let result = response.data;
        const totalPages = Number(result?.pagination?.totalPages) || 1;

        if (!isExplicitPage && totalPages > 1) {
            const restPages = await Promise.all(
                Array.from({ length: totalPages - 1 }, (_, i) =>
                    apiClient
                        .get(`${API_ENDPOINT}/${idCategory}/products`, {
                            params: { ...requestParams, page: i + 1 },
                        })
                        .then((r) => r.data)
                )
            );
            const merged = dedupeProductsById([
                ...extractPaginatedList(result),
                ...restPages.flatMap((res) => extractPaginatedList(res)),
            ]);
            result = {
                ...result,
                data: merged,
                pagination: {
                    page: 0,
                    size: merged.length,
                    totalPages: 1,
                    totalElements: merged.length,
                },
            };
        }

        _categoryProductsCache.set(cacheKey, { data: result, time: now });
        return result;
    } catch (error) {
        console.error(`Error getByProductForCategeroy for category ${idCategory}:`, error);
        throw error;
    }
};

export const getByProductForCategory = getByProductForCategeroy;

export const clearCustomerProductCache = () => {
    _categorySectionsCache = null;
    _categorySectionsTime = 0;
    _productDetailCache.clear();
    _categoryProductsCache.clear();
};
