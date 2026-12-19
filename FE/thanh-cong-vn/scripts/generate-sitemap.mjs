import { writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = resolve(__dirname, "..");

const SITE_URL = (process.env.SITE_URL || "https://coihubaodong.com").replace(/\/+$/, "");
const API_BASE = (process.env.API_BASE_URL || "https://thanhcongsiren.onrender.com/api/v1").replace(/\/+$/, "");

function toSlug(str) {
  if (!str) return "";
  return str
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function formatLastMod(raw) {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().split("T")[0];
}

function escapeXml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

async function fetchJson(path) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${path}`);
  }
  return res.json();
}

async function fetchAllProducts() {
  const all = [];
  let page = 0;
  let totalPages = 1;

  while (page < totalPages && page < 50) {
    const json = await fetchJson(`/customer/product?page=${page}&size=50`);
    const list = Array.isArray(json?.data)
      ? json.data
      : Array.isArray(json?.content)
        ? json.content
        : [];
    all.push(...list);

    const pTotal = json?.pagination?.totalPages;
    totalPages = typeof pTotal === "number" && pTotal > 0 ? pTotal : 1;
    if (list.length === 0) break;
    page += 1;
  }

  return all;
}

async function fetchAllPosts() {
  const all = [];
  let page = 0;
  let totalPages = 1;

  while (page < totalPages && page < 50) {
    const json = await fetchJson(`/customer/post?page=${page}&size=50`);
    const data = json?.data || json;
    const list = Array.isArray(data?.content)
      ? data.content
      : Array.isArray(data)
        ? data
        : [];
    all.push(...list);

    const pTotal = data?.totalPages ?? json?.pagination?.totalPages;
    totalPages = typeof pTotal === "number" && pTotal > 0 ? pTotal : 1;
    if (list.length === 0) break;
    page += 1;
  }

  return all;
}

function collectCategories(nodes, out = []) {
  if (!Array.isArray(nodes)) return out;
  for (const item of nodes) {
    if (item?.slug) {
      out.push(item);
    }
    if (Array.isArray(item?.children) && item.children.length > 0) {
      collectCategories(item.children, out);
    }
  }
  return out;
}

async function main() {
  const today = new Date().toISOString().split("T")[0];
  const urlMap = new Map();

  const addUrl = (path, { changefreq = "weekly", priority = "0.7", lastmod = today } = {}) => {
    const cleanPath = path.startsWith("/") ? path : `/${path}`;
    const loc = `${SITE_URL}${cleanPath === "/" ? "/" : cleanPath.replace(/\/+$/, "")}`;
    const existing = urlMap.get(loc);
    if (!existing || Number(priority) > Number(existing.priority)) {
      urlMap.set(loc, { loc, changefreq, priority, lastmod: lastmod || today });
    }
  };

  // 1. Static customer routes
  addUrl("/", { changefreq: "daily", priority: "1.0" });
  addUrl("/san-pham", { changefreq: "daily", priority: "0.9" });
  addUrl("/thiet-bi-bao-chay", { changefreq: "weekly", priority: "0.9" });
  addUrl("/may-thoi-khi", { changefreq: "weekly", priority: "0.85" });
  addUrl("/dem-hoi-cuu-ho-cuu-nan", { changefreq: "weekly", priority: "0.85" });
  addUrl("/tin-tuc", { changefreq: "daily", priority: "0.85" });
  addUrl("/gioi-thieu", { changefreq: "monthly", priority: "0.8" });
  addUrl("/lien-he", { changefreq: "monthly", priority: "0.8" });

  // 2. Categories from live API
  try {
    const treeRes = await fetchJson("/customer/categories/tree");
    const categories = collectCategories(treeRes?.data || treeRes || []);
    for (const cat of categories) {
      const slug = cat.slug || toSlug(cat.name);
      if (slug) {
        addUrl(`/san-pham/${slug}`, {
          changefreq: "weekly",
          priority: "0.85",
          lastmod: formatLastMod(cat.updatedAt || cat.createdAt) || today,
        });
      }
    }
    console.log(`Fetched ${categories.length} category nodes.`);
  } catch (err) {
    console.warn("Could not fetch categories:", err.message);
  }

  // 3. Products from live API
  try {
    const products = await fetchAllProducts();
    let count = 0;
    for (const prod of products) {
      if (prod?.isActive === 0) continue;
      const target = prod?.slug || toSlug(prod?.name) || prod?.id;
      if (target) {
        addUrl(`/san-pham/${target}`, {
          changefreq: "weekly",
          priority: "0.8",
          lastmod: formatLastMod(prod.updatedAt || prod.createdAt) || today,
        });
        count += 1;
      }
    }
    console.log(`Fetched ${count} active product URLs.`);
  } catch (err) {
    console.warn("Could not fetch products:", err.message);
  }

  // 4. News posts from live API
  try {
    const posts = await fetchAllPosts();
    let count = 0;
    for (const post of posts) {
      if (post?.isActive === 0 || post?.status === "DRAFT") continue;
      const slug = post?.slug || toSlug(post?.title);
      if (slug) {
        addUrl(`/tin-tuc/${slug}`, {
          changefreq: "weekly",
          priority: "0.75",
          lastmod: formatLastMod(post.updatedAt || post.publishedAt || post.createdAt) || today,
        });
        count += 1;
      }
    }
    console.log(`Fetched ${count} published post URLs.`);
  } catch (err) {
    console.warn("Could not fetch posts:", err.message);
  }

  // 5. Render XML
  const entries = [...urlMap.values()]
    .map(
      (item) => `  <url>
    <loc>${escapeXml(item.loc)}</loc>
    <lastmod>${item.lastmod}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
  </url>`
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries}
</urlset>
`;

  const outPath = resolve(PROJECT_ROOT, "public", "sitemap.xml");
  writeFileSync(outPath, xml, "utf8");
  console.log(`Generated ${outPath} with ${urlMap.size} URLs.`);
}

main().catch((err) => {
  console.error("Failed to generate sitemap:", err);
  process.exit(1);
});
