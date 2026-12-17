import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { queryClient } from "../../config/queryClient";
import { getAllProducts, getProductImages } from "../../services/ProductService";
import { getAllBrands } from "../../services/BrandsService";
import { getAllCategories, categoryTree } from "../../services/CategoryService";
import { getAllPosts } from "../../services/PostsService";
import { getAllCategoriesNew } from "../../services/CategoryNewService";
import { getAllUser } from "../../services/UserService";
import { getAllBills } from "../../services/BillService";
import { getAllProductSpecs } from "../../services/ProductSpecs";
import { getProductCategories } from "../../services/ProductCategoryService";

export const ADMIN_STALE_TIME = 5 * 60 * 1000; // 5 phút
export const ADMIN_GC_TIME = 30 * 60 * 1000; // 30 phút

export const adminQueryKeys = {
  all: ["admin"],
  productsAll: ["admin", "products", "all"],
  productImages: (productId) => ["admin", "product-images", productId],
  productCategories: (productId) => ["admin", "product-categories", productId],
  productSpecs: ["admin", "product-specs"],
  brands: ["admin", "brands"],
  categories: ["admin", "categories"],
  categoryTree: ["admin", "category-tree"],
  posts: ["admin", "posts"],
  newsCategories: ["admin", "news-categories"],
  users: ["admin", "users"],
  billsRoot: ["admin", "bills"],
  bills: (params = {}) => ["admin", "bills", params],
};

export function extractList(res) {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.result)) return res.result;
  return [];
}

export async function fetchAllProductsNormalized() {
  const res = await getAllProducts({ page: 0, size: 1000, sort: "createdAt,desc" });
  let list = extractList(res);

  if (
    res?.pagination &&
    res.pagination.totalPages > 1 &&
    list.length < (res.pagination.totalElements ?? 0)
  ) {
    const totalPages = res.pagination.totalPages;
    const pageSize = res.pagination.size || list.length || 1000;
    const startPage = res.pagination.page === 0 ? 1 : 2;
    const endPage = res.pagination.page === 0 ? totalPages - 1 : totalPages;
    const promises = [];
    for (let p = startPage; p <= endPage; p++) {
      promises.push(getAllProducts({ page: p, size: pageSize, sort: "createdAt,desc" }));
    }
    const results = await Promise.all(promises);
    results.forEach((r) => {
      list = list.concat(extractList(r));
    });
  }

  return list;
}

export function useAdminProductsAllQuery(options = {}) {
  return useQuery({
    queryKey: adminQueryKeys.productsAll,
    queryFn: fetchAllProductsNormalized,
    staleTime: ADMIN_STALE_TIME,
    gcTime: ADMIN_GC_TIME,
    ...options,
  });
}

export function useAdminBrandsQuery(options = {}) {
  return useQuery({
    queryKey: adminQueryKeys.brands,
    queryFn: async () => extractList(await getAllBrands()),
    staleTime: ADMIN_STALE_TIME,
    gcTime: ADMIN_GC_TIME,
    ...options,
  });
}

export function useAdminCategoriesQuery(options = {}) {
  return useQuery({
    queryKey: adminQueryKeys.categories,
    queryFn: async () => extractList(await getAllCategories({ size: 1000 })),
    staleTime: ADMIN_STALE_TIME,
    gcTime: ADMIN_GC_TIME,
    ...options,
  });
}

export function useAdminCategoryTreeQuery(options = {}) {
  return useQuery({
    queryKey: adminQueryKeys.categoryTree,
    queryFn: async () => extractList(await categoryTree()),
    staleTime: ADMIN_STALE_TIME,
    gcTime: ADMIN_GC_TIME,
    ...options,
  });
}

export function useAdminPostsQuery(options = {}) {
  return useQuery({
    queryKey: adminQueryKeys.posts,
    queryFn: async () => extractList(await getAllPosts()),
    staleTime: ADMIN_STALE_TIME,
    gcTime: ADMIN_GC_TIME,
    ...options,
  });
}

export function useAdminNewsCategoriesQuery(options = {}) {
  return useQuery({
    queryKey: adminQueryKeys.newsCategories,
    queryFn: async () => extractList(await getAllCategoriesNew()),
    staleTime: ADMIN_STALE_TIME,
    gcTime: ADMIN_GC_TIME,
    ...options,
  });
}

export function useAdminUsersQuery(options = {}) {
  return useQuery({
    queryKey: adminQueryKeys.users,
    queryFn: async () => extractList(await getAllUser()),
    staleTime: ADMIN_STALE_TIME,
    gcTime: ADMIN_GC_TIME,
    ...options,
  });
}

export function useAdminProductSpecsQuery(options = {}) {
  return useQuery({
    queryKey: adminQueryKeys.productSpecs,
    queryFn: async () => {
      const res = extractList(await getAllProductSpecs());
      return [...res].sort((a, b) => {
        if (a.productId !== b.productId) return a.productId - b.productId;
        return (a.displayOrder || 0) - (b.displayOrder || 0);
      });
    },
    staleTime: ADMIN_STALE_TIME,
    gcTime: ADMIN_GC_TIME,
    ...options,
  });
}

export function useAdminBillsQuery(params, options = {}) {
  return useQuery({
    queryKey: adminQueryKeys.bills(params),
    queryFn: async () => {
      const res = await getAllBills(params);
      return {
        data: extractList(res),
        pagination: res?.pagination || null,
      };
    },
    staleTime: 2 * 60 * 1000,
    gcTime: ADMIN_GC_TIME,
    placeholderData: keepPreviousData,
    ...options,
  });
}

export async function fetchCachedProductImages(productId) {
  if (!productId) return [];
  return queryClient.fetchQuery({
    queryKey: adminQueryKeys.productImages(productId),
    queryFn: async () => {
      const res = await getProductImages(productId);
      return Array.isArray(res) ? res : extractList(res);
    },
    staleTime: 10 * 60 * 1000,
    gcTime: ADMIN_GC_TIME,
  });
}

export async function fetchCachedProductThumbnail(productId) {
  const imgs = await fetchCachedProductImages(productId);
  if (!imgs || imgs.length === 0) return null;
  const primary = imgs.find((img) => img.isPrimary === 1);
  return primary ? primary.imageUrl : imgs[0].imageUrl;
}

export async function fetchCachedProductCategories(productId) {
  if (!productId) return [];
  return queryClient.fetchQuery({
    queryKey: adminQueryKeys.productCategories(productId),
    queryFn: async () => {
      const res = await getProductCategories(productId);
      return Array.isArray(res) ? res : extractList(res);
    },
    staleTime: ADMIN_STALE_TIME,
    gcTime: ADMIN_GC_TIME,
  });
}

export function getCachedProductCategoriesSync(productId) {
  return queryClient.getQueryData(adminQueryKeys.productCategories(productId));
}

// ─── Cache Patch Helpers (Instant UI updates after CRUD) ───

export function patchListCache(queryKey, updater) {
  queryClient.setQueryData(queryKey, (old) => {
    if (!Array.isArray(old)) return old;
    return updater(old);
  });
}

export function removeFromListCache(queryKey, id) {
  patchListCache(queryKey, (old) => old.filter((item) => item.id !== id));
}

export function upsertInListCache(queryKey, record, { prepend = true } = {}) {
  if (!record || record.id == null) return;
  patchListCache(queryKey, (old) => {
    const exists = old.some((item) => item.id === record.id);
    if (exists) {
      return old.map((item) => (item.id === record.id ? { ...item, ...record } : item));
    }
    return prepend ? [record, ...old] : [...old, record];
  });
}

export function clearAdminQueryCache() {
  queryClient.removeQueries({ queryKey: adminQueryKeys.all });
}

// ─── Prefetching Helpers ───

export function prefetchAdminCoreData() {
  const tasks = [
    queryClient.prefetchQuery({
      queryKey: adminQueryKeys.productsAll,
      queryFn: fetchAllProductsNormalized,
      staleTime: ADMIN_STALE_TIME,
    }),
    queryClient.prefetchQuery({
      queryKey: adminQueryKeys.brands,
      queryFn: async () => extractList(await getAllBrands()),
      staleTime: ADMIN_STALE_TIME,
    }),
    queryClient.prefetchQuery({
      queryKey: adminQueryKeys.categories,
      queryFn: async () => extractList(await getAllCategories({ size: 1000 })),
      staleTime: ADMIN_STALE_TIME,
    }),
    queryClient.prefetchQuery({
      queryKey: adminQueryKeys.posts,
      queryFn: async () => extractList(await getAllPosts()),
      staleTime: ADMIN_STALE_TIME,
    }),
    queryClient.prefetchQuery({
      queryKey: adminQueryKeys.users,
      queryFn: async () => extractList(await getAllUser()),
      staleTime: ADMIN_STALE_TIME,
    }),
    queryClient.prefetchQuery({
      queryKey: adminQueryKeys.bills({ page: 0, size: 10, sort: "createdAt,desc" }),
      queryFn: async () => {
        const res = await getAllBills({ page: 0, size: 10, sort: "createdAt,desc" });
        return { data: extractList(res), pagination: res?.pagination || null };
      },
      staleTime: 2 * 60 * 1000,
    }),
  ];
  return Promise.allSettled(tasks);
}

export function prefetchAdminRouteData(routeKey) {
  switch (routeKey) {
    case "/admin":
      return prefetchAdminCoreData();
    case "/admin/bills":
      return queryClient.prefetchQuery({
        queryKey: adminQueryKeys.bills({ page: 0, size: 10, sort: "createdAt,desc" }),
        queryFn: async () => {
          const res = await getAllBills({ page: 0, size: 10, sort: "createdAt,desc" });
          return { data: extractList(res), pagination: res?.pagination || null };
        },
        staleTime: 2 * 60 * 1000,
      });
    case "/admin/products":
      return Promise.allSettled([
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.productsAll,
          queryFn: fetchAllProductsNormalized,
          staleTime: ADMIN_STALE_TIME,
        }),
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.categories,
          queryFn: async () => extractList(await getAllCategories({ size: 1000 })),
          staleTime: ADMIN_STALE_TIME,
        }),
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.brands,
          queryFn: async () => extractList(await getAllBrands()),
          staleTime: ADMIN_STALE_TIME,
        }),
      ]);
    case "/admin/product-categories":
      return Promise.allSettled([
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.productsAll,
          queryFn: fetchAllProductsNormalized,
          staleTime: ADMIN_STALE_TIME,
        }),
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.categories,
          queryFn: async () => extractList(await getAllCategories({ size: 1000 })),
          staleTime: ADMIN_STALE_TIME,
        }),
      ]);
    case "/admin/product-specs":
      return Promise.allSettled([
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.productsAll,
          queryFn: fetchAllProductsNormalized,
          staleTime: ADMIN_STALE_TIME,
        }),
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.productSpecs,
          queryFn: async () => {
            const res = extractList(await getAllProductSpecs());
            return [...res].sort((a, b) => {
              if (a.productId !== b.productId) return a.productId - b.productId;
              return (a.displayOrder || 0) - (b.displayOrder || 0);
            });
          },
          staleTime: ADMIN_STALE_TIME,
        }),
      ]);
    case "/admin/categories":
      return queryClient.prefetchQuery({
        queryKey: adminQueryKeys.categoryTree,
        queryFn: async () => extractList(await categoryTree()),
        staleTime: ADMIN_STALE_TIME,
      });
    case "/admin/brands":
      return queryClient.prefetchQuery({
        queryKey: adminQueryKeys.brands,
        queryFn: async () => extractList(await getAllBrands()),
        staleTime: ADMIN_STALE_TIME,
      });
    case "/admin/posts":
      return Promise.allSettled([
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.posts,
          queryFn: async () => extractList(await getAllPosts()),
          staleTime: ADMIN_STALE_TIME,
        }),
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.newsCategories,
          queryFn: async () => extractList(await getAllCategoriesNew()),
          staleTime: ADMIN_STALE_TIME,
        }),
        queryClient.prefetchQuery({
          queryKey: adminQueryKeys.users,
          queryFn: async () => extractList(await getAllUser()),
          staleTime: ADMIN_STALE_TIME,
        }),
      ]);
    case "/admin/news-categories":
      return queryClient.prefetchQuery({
        queryKey: adminQueryKeys.newsCategories,
        queryFn: async () => extractList(await getAllCategoriesNew()),
        staleTime: ADMIN_STALE_TIME,
      });
    case "/admin/users":
      return queryClient.prefetchQuery({
        queryKey: adminQueryKeys.users,
        queryFn: async () => extractList(await getAllUser()),
        staleTime: ADMIN_STALE_TIME,
      });
    default:
      return Promise.resolve();
  }
}
