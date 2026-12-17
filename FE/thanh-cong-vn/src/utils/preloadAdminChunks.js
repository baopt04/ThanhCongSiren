import { prefetchAdminRouteData } from "../hooks/queries/adminQueries";

const adminChunkLoaders = {
  "/admin": () => import("../pages/admin/DashboardPage"),
  "/admin/bills": () => import("../pages/admin/BillsPage"),
  "/admin/products": () => import("../pages/admin/ProductsPage"),
  "/admin/product-categories": () => import("../pages/admin/ProductCategoriesPage"),
  "/admin/product-specs": () => import("../pages/admin/ProductSpecsPage"),
  "/admin/categories": () => import("../pages/admin/CategoriesPage"),
  "/admin/brands": () => import("../pages/admin/BrandsPage"),
  "/admin/posts": () => import("../pages/admin/PostsPage"),
  "/admin/news-categories": () => import("../pages/admin/NewsCategoriesPage"),
  "/admin/users": () => import("../pages/admin/UsersPage"),
};

const preloadedChunks = new Set();

export function preloadAdminChunk(routeKey) {
  const loader = adminChunkLoaders[routeKey];
  if (!loader || preloadedChunks.has(routeKey)) return;
  preloadedChunks.add(routeKey);
  loader().catch(() => {
    preloadedChunks.delete(routeKey);
  });
}

export function preloadAdminRoute(routeKey) {
  if (!routeKey || routeKey.startsWith("grp-")) return;
  preloadAdminChunk(routeKey);
  prefetchAdminRouteData(routeKey);
}

export function preloadAdminShellChunks() {
  import("../layouts/admin/AdminLayout").catch(() => {});
  preloadAdminChunk("/admin");
}
