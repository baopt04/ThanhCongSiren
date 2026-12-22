import {
  getAllProductsComplete,
  searchCategoryBySlug,
  detailProductForId,
  normalizeVietnamPhone,
  notificationTelegramQuote,
} from "../services/customer/CustomerProductService";
import { getCachedCustomerCategories } from "./categoriesCache";
import { getAllPostsForCustomer } from "../services/customer/CustomerPostService";
import { buildDetailedProductSpecs } from "./productSpecsBuilder";
import { getProductPath, getProductSlugOrId } from "./slugUtils";

export const DEFAULT_AI_WELCOME =
  "Xin chào quý khách! Tôi là trợ lý tư vấn trực tuyến của công ty. Tôi có thể hỗ trợ quý khách tìm hiểu sản phẩm, tra cứu thông số kỹ thuật, báo giá và các thông tin liên quan. Quý khách đang cần tìm hiểu sản phẩm nào ạ?";

export const OUT_OF_SCOPE_REPLY =
  "Cảm ơn bạn đã quan tâm! Câu hỏi này nằm ngoài phạm vi hỗ trợ của tôi. Tôi chỉ hỗ trợ tư vấn về còi báo động, thiết bị cứu hộ cứu nạn (CHCN) và thiết bị báo cháy. Bạn có cần tìm hiểu hoặc tư vấn về các sản phẩm này không ạ?";

export const BOT_IDENTITY_REPLY =
  "Tôi là trợ lý tư vấn trực tuyến của công ty, chuyên hỗ trợ khách hàng tìm hiểu về còi báo động, thiết bị cứu hộ cứu nạn (CHCN) và thiết bị báo cháy.";

export function normalizeVi(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .replace(/[^a-z0-9\s.-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compactStr(text) {
  return normalizeVi(text).replace(/[-\s.]/g, "");
}

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Trích xuất số điện thoại Việt Nam từ tin nhắn tự nhiên của khách hàng.
 * Không nhầm với hotline cố định của công ty (0865130088).
 */
export function extractVietnamPhoneFromText(rawText) {
  if (!rawText) return null;
  const matches = String(rawText).match(/(?:\+?84|0)[\s.-]*(?:\d[\s.-]*){8,10}\d/g);
  if (!matches) return null;

  for (const raw of matches) {
    const cleaned = normalizeVietnamPhone(raw);
    if (cleaned === "0865130088") continue;
    if (/^0[1-9][0-9]{8,9}$/.test(cleaned)) {
      return cleaned;
    }
  }
  return null;
}

// Bản đồ đồng nghĩa ngữ nghĩa tiếng Việt -> slug danh mục thực tế trên website
const CATEGORY_INTENT_RULES = [
  {
    slug: "coi-bao-dong-co-lon",
    label: "Còi báo động cỡ lớn",
    phrases: [
      "coi bao dong lon",
      "coi bao dong co lon",
      "coi bao dong am thanh lon",
      "coi bao dong loai lon",
      "coi bao dong tam lon",
      "coi co lon",
      "coi hu lon",
      "coi hu to",
      "coi to",
      "coi dien co lon",
      "coi cong suat lon",
      "coi hu cong suat lon",
      "coi sieu lon",
      "coi vang xa",
      "coi tam xa",
      "coi xa lu",
      "coi bao lu",
      "am thanh lon",
      "cong suat lon",
      "bao dong lon",
      "thuy dien",
      "ho chua",
      "phong khong",
      "quan doi",
      "bao dong thanh pho",
      "khu vuc cong cong",
      "380v",
      "3 pha",
      "am kep",
    ],
    tokens: ["lon", "to", "xalu", "thuydien", "quandoi", "phongkhong", "380v", "sieulon", "congsuat"],
  },
  {
    slug: "coi-bao-dong-dong-co-dien-chong-chay-no",
    label: "Còi báo động động cơ điện chống cháy nổ",
    phrases: [
      "chong chay no",
      "chay no",
      "phong no",
      "cay xang",
      "xang dau",
      "hoa chat",
      "ham lo",
      "lk ex",
      "moi truong de chay",
    ],
    tokens: ["chongchayno", "ex", "hamlo", "xangdau", "hoachat"],
  },
  {
    slug: "coi-bao-dong-quay-tay",
    label: "Còi báo động quay tay",
    phrases: [
      "quay tay",
      "coi co",
      "khong dung dien",
      "mat dien",
      "cam tay",
      "da ngoai",
      "di dong",
      "fx 200",
      "fx200",
      "lk 100",
      "lk 120",
    ],
    tokens: ["quaytay", "camtay", "dangoai", "fx200"],
  },
  {
    slug: "coi-bao-dong-co-nho",
    label: "Còi báo động cỡ nhỏ",
    phrases: [
      "coi nho",
      "coi co nho",
      "coi mini",
      "xe uu tien",
      "cuu thuong",
      "canh sat",
      "coi 12v",
      "coi 24v",
      "coi 220v nho",
      "ms190",
      "ms290",
      "lk sv",
    ],
    tokens: ["nho", "mini", "12v", "24v", "ms190", "ms290"],
  },
  {
    slug: "coi-hu-xe-gio",
    label: "Còi hú xé gió",
    phrases: ["xe gio", "coi xe gio", "coi hu xe gio"],
    tokens: ["xegio"],
  },
  {
    slug: "tu-dieu-khien",
    label: "Tủ điều khiển còi hú",
    phrases: [
      "tu dieu khien",
      "bo dieu khien",
      "dieu khien tu xa",
      "gsm",
      "4g",
      "kich hoat tu xa",
      "scada",
    ],
    tokens: ["tudieukhien", "bodieukhien", "gsm", "4g", "scada"],
  },
  {
    slug: "may-thoi-khi",
    label: "Máy thổi khí PCCC",
    phrases: [
      "may thoi khi",
      "quat thoi khi",
      "quat hut khoi",
      "hut khoi",
      "thoi gio",
      "ppv",
      "dong co xang",
      "ap luc nuoc",
      "chay pin",
      "efc",
      "bf50",
    ],
    tokens: ["thoikhi", "hutkhoi", "quat", "ppv", "efc", "bf50"],
  },
  {
    slug: "dem-hoi-cuu-ho-cuu-nan",
    label: "Đệm hơi cứu hộ cứu nạn",
    phrases: [
      "dem hoi",
      "dem cuu ho",
      "dem cuu nan",
      "nhay cao tang",
      "so tan nha cao tang",
      "xjd",
    ],
    tokens: ["dem", "demhoi", "cuuho", "cuunan"],
  },
  {
    slug: "thiet-bi-bao-chay",
    label: "Thiết bị báo cháy",
    phrases: [
      "bao chay",
      "dau bao khoi",
      "dau bao nhiet",
      "tu trung tam",
      "to lien gia",
      "horing",
      "dahua",
      "yun yang",
      "chuong bao chay",
      "thiet bi pccc",
    ],
    tokens: ["baochay", "baokhoi", "baonhiet", "trungtam", "horing", "dahua", "yunyang", "chcn", "cnch"],
  },
  {
    slug: "coi-bao-gio",
    label: "Còi báo giờ",
    phrases: ["bao gio", "nha xuong", "truong hoc", "het ca"],
    tokens: ["baogio", "nhaxuong", "truonghoc"],
  },
];

const BROAD_PARENT_SLUGS = new Set([
  "coi-hu-bao-dong",
  "thiet-bi-pccc-va-cnch",
  "may-thoi-khi-va-dem-hoi-cuu-ho",
]);

const GENERAL_STOPWORDS = new Set([
  "toi",
  "minh",
  "em",
  "anh",
  "chi",
  "quy",
  "khach",
  "ban",
  "shop",
  "ad",
  "ai",
  "can",
  "muon",
  "tim",
  "mua",
  "xem",
  "hoi",
  "tu",
  "van",
  "cho",
  "ve",
  "cac",
  "nhung",
  "nhieu",
  "san",
  "pham",
  "loai",
  "nao",
  "tot",
  "nhat",
  "phu",
  "hop",
  "la",
  "gi",
  "co",
  "khong",
  "duoc",
  "voi",
  "va",
  "hoac",
  "o",
  "tai",
  "bao",
  "nhieu",
  "nhe",
  "a",
  "nha",
  "cong",
  "ty",
  "hom",
  "nay",
  "ngay",
  "mai",
  "qua",
  "troi",
  "do",
  "tien",
  "biet",
  "the",
  "ha",
  "noi",
]);

// Từ khóa thuộc các chủ đề ngoài phạm vi (thời tiết, thể thao, giải trí, cá nhân, học tập, lập trình, sức khỏe...)
const RAW_OUT_OF_SCOPE_REGEX =
  /(thời tiết|nhiệt độ|bao nhiêu độ|trời có mưa|có mưa không|trời mưa|nắng nóng|mưa rào|dự báo thời tiết|bóng đá|đá bóng|world cup|ngoại hạng|bóng chuyền|cầu lông|thể thao|chơi game|trò chơi|tin tức thời sự|chính trị|giải trí|showbiz|ca sĩ|diễn viên|xem phim|nghe nhạc|tình yêu|yêu đương|người yêu|tỏ tình|chia tay|tâm sự|kể chuyện|làm bài tập|bài tập|giải toán|toán học|vật lý|hóa học|lập trình|viết code|code\b|python|javascript|sức khỏe|chữa bệnh|uống thuốc|du lịch|ăn uống|món ăn|nấu ăn|xổ số|chứng khoán|tiền ảo|crypto)/i;

const OFF_TOPIC_FILTER_TOKENS = new Set([
  "thoi",
  "tiet",
  "nhiet",
  "do",
  "mua",
  "nang",
  "gio",
  "bong",
  "da",
  "the",
  "thao",
  "game",
  "tro",
  "choi",
  "phim",
  "nhac",
  "tinh",
  "yeu",
  "bai",
  "tap",
  "toan",
  "lap",
  "trinh",
  "code",
  "suc",
  "khoe",
  "benh",
  "thuoc",
  "du",
  "lich",
  "an",
  "uong",
  "nau",
  "xo",
  "so",
  "chung",
  "khoan",
]);

const DOMAIN_SCOPE_REGEX =
  /\b(coi|hu|bao dong|canh bao|pccc|chcn|cnch|chay|khoi|dau bao nhiet|cuu ho|cuu nan|dem hoi|thoi khi|hut khoi|quat|thuy dien|xa lu|ho chua|quan doi|phong khong|cong suat|dien ap|do on|tan so|220v|380v|12v|24v|48v|ip55|lion king|lionking|lk|horing|dahua|yun yang|efc|gf|mt|bf50|fx|jdw|jdl|sth|tu dieu khien|bo dieu khien|gsm|scada|thong so|ky thuat|hinh anh|xem anh|bao gia|gia ban|gia ca|bao nhieu tien|dat hang|mua hang|mua si|muon mua|can mua|giao hang|van chuyen|ship|phi van chuyen|bao lau nhan|thanh toan|cod|nhan hang|tra truoc|bao hanh|bi loi|su co|hu hong|sua chua|lap dat|dau noi|nhan vien|lien he|hotline|goi lai|sdt|so dien thoai|zalo|du an|so luong lon|chiet khau|thanh cong|san pham|thiet bi)\b/i;

function flattenCategories(nodes, out = []) {
  if (!Array.isArray(nodes)) return out;
  for (const node of nodes) {
    if (!node || node.status === 0) continue;
    out.push(node);
    if (Array.isArray(node.children) && node.children.length > 0) {
      flattenCategories(node.children, out);
    }
  }
  return out;
}

function getProductImageUrl(item) {
  if (typeof item?.image === "string" && item.image) return item.image;
  if (Array.isArray(item?.image) && item.image.length > 0) {
    const primary = item.image.find(
      (img) => img.isPrimary === 1 || img.isPrimary === true || img.isPrimary === "1"
    );
    return primary?.imageUrl || item.image[0]?.imageUrl || "";
  }
  if (Array.isArray(item?.images) && item.images.length > 0) {
    const primary = item.images.find(
      (img) => img.isPrimary === 1 || img.isPrimary === true || img.isPrimary === "1"
    );
    return primary?.imageUrl || item.images[0]?.imageUrl || "";
  }
  if (item?.images?.imageUrl) return item.images.imageUrl;
  if (item?.imageUrl) return item.imageUrl;
  if (item?.thumbnail) return item.thumbnail;
  return "";
}

function formatPriceText(item) {
  const price = Number(item?.salePrice > 0 ? item.salePrice : item?.price);
  if (!isNaN(price) && price > 1000) {
    return `${price.toLocaleString("vi-VN")} VNĐ`;
  }
  return "Liên hệ báo giá";
}

function hasPublishedPrice(item) {
  const price = Number(item?.salePrice > 0 ? item.salePrice : item?.price);
  return !isNaN(price) && price > 1000;
}

function extractImportantSpecSnippet(detail, sku = "") {
  if (!detail) return "";
  const built = buildDetailedProductSpecs(detail, sku);
  const pickedLabels = [
    /cường độ âm|độ ồn/i,
    /công suất|điện áp/i,
    /khoảng âm/i,
    /tần số/i,
    /lưu lượng/i,
  ];
  const highlights = [];
  for (const rx of pickedLabels) {
    const found = built.find((row) => rx.test(row.label));
    if (found?.value) {
      highlights.push(found.value);
    }
    if (highlights.length >= 3) break;
  }
  if (highlights.length > 0) {
    return highlights.join(" · ");
  }
  const plainLong = stripHtml(detail.description || detail.longDescription || "");
  return plainLong ? plainLong.slice(0, 140) + (plainLong.length > 140 ? "..." : "") : "";
}

let _knowledgeCache = null;
let _knowledgeTime = 0;
const KNOWLEDGE_TTL = 5 * 60 * 1000;

export async function loadWebsiteKnowledge({ force = false } = {}) {
  const now = Date.now();
  if (!force && _knowledgeCache && now - _knowledgeTime < KNOWLEDGE_TTL) {
    return _knowledgeCache;
  }

  const [catRes, prodRes, postRes] = await Promise.allSettled([
    getCachedCustomerCategories(),
    getAllProductsComplete({ size: 50 }),
    getAllPostsForCustomer(),
  ]);

  const rawTree =
    catRes.status === "fulfilled"
      ? catRes.value?.data || catRes.value?.result || catRes.value || []
      : [];
  const categories = flattenCategories(Array.isArray(rawTree) ? rawTree : []);

  const rawProds =
    prodRes.status === "fulfilled"
      ? prodRes.value?.data || prodRes.value?.content || prodRes.value || []
      : [];
  const products = Array.isArray(rawProds)
    ? rawProds.filter((p) => p && p.isActive !== 0)
    : [];

  const rawPosts =
    postRes.status === "fulfilled"
      ? postRes.value?.data?.content ||
        postRes.value?.data ||
        postRes.value?.content ||
        postRes.value ||
        []
      : [];
  const posts = Array.isArray(rawPosts)
    ? rawPosts.filter((p) => p && p.isActive !== 0 && p.status !== "DRAFT")
    : [];

  const catMapById = new Map();
  const catMapBySlug = new Map();
  categories.forEach((c) => {
    if (c.id) catMapById.set(c.id, c);
    if (c.slug) catMapBySlug.set(c.slug, c);
  });

  const kb = { categories, catMapById, catMapBySlug, products, posts };
  _knowledgeCache = kb;
  _knowledgeTime = now;
  return kb;
}

/**
 * Nhận diện các ý định theo Tài liệu huấn luyện AI Chatbot (Mục III - IX).
 */
function detectTrainingIntents(normQuery, rawLower = "") {
  return {
    asksSensitive: /\b(mat khau|password|otp|ma pin|the tin dung|cvv|so tai khoan ngan hang)\b/i.test(
      normQuery
    ),
    isGreetingOnly: /^(xin chao|chao ban|chao shop|chao ad|chao|hello|hi|alo|good morning|good afternoon|hey)[.!?\s]*$/i.test(
      normQuery
    ),
    asksBotIdentity:
      /^(ban la ai|ban ten gi|ten ban la gi|may la ai|cho hoi ban la ai|gioi thieu ve ban|ban la gi|ban giup duoc gi|ban ho tro gi)\b/i.test(
        normQuery
      ) || /\bban la ai\b/i.test(normQuery),
    asksUsagePurpose: /(co dung de|dung de|co the dung|phu hop cho|co.*duoc khong|ung dung)/i.test(
      normQuery
    ),
    asksCompanyProducts:
      /(cong ty|ben minh|shop|cua hang).*(kinh doanh|ban|cung cap).*(nhung|gi|san pham|loai nao)/i.test(
        normQuery
      ) || /^nhung loai coi nao|^co nhung loai coi bao dong nao|^cong ty co nhung loai coi/i.test(normQuery),
    asksSpecGeneric:
      /(thong so|ky thuat).*(san pham|coi)?/i.test(normQuery) &&
      !/(lk|jdw|jdl|sth|efc|gf|mt|bf50|horing|ah|ms190|ms290|sv|fx|100|120)/i.test(normQuery),
    asksProductImages: /(xem hinh anh|hinh anh san pham|anh that|xem anh)/i.test(normQuery),
    asksHowToOrder: /(lam the nao de dat hang|cach dat hang|dat hang nhu the nao|mua hang ngay|muon mua hang ngay)/i.test(
      normQuery
    ),
    asksBulkPrice: /(so luong lon|mua si|du an|nha thau|gia tot)/i.test(normQuery),
    asksPrice: /(bao gia|gia bao nhieu|gia ban|gia ca|bao nhieu tien|\bgiá\b)/i.test(
      `${normQuery} ${rawLower}`
    ),
    asksQuoteOrConsult:
      /(tu van|bao gia|dat hang|mua ngay|goi lai|lien he lai|de lai so)/i.test(normQuery),
    asksMeetStaff: /(gap nhan vien|noi chuyen truc tiep|nhan vien truc tiep|lien he truc tiep)/i.test(
      normQuery
    ),
    asksCallback: /(goi lai|lien he lai|tu van lai cho toi|cho nguoi goi)/i.test(normQuery),
    asksNationwideShipping: /(giao hang toan quoc|van chuyen toan quoc|ship tinh|tinh thanh)/i.test(
      normQuery
    ),
    asksShippingFee: /(phi van chuyen|phi ship|tien ship|cuoc van chuyen)/i.test(normQuery),
    asksDeliveryTime: /(bao lau.*nhan|thoi gian giao|may ngay nhan|khi nao giao)/i.test(normQuery),
    asksCodPayment: /(thanh toan khi nhan hang|thu ho|\bcod\b|nhan hang tra tien)/i.test(normQuery),
    asksPaymentMethod: /(hinh thuc thanh toan|thanh toan nhu the nao|chuyen khoan|tra tien)/i.test(
      normQuery
    ),
    asksWarrantyDuration: /(bao hanh.*bao lau|thoi gian bao hanh|may thang)/i.test(normQuery),
    asksWarrantyExpired: /(het.*bao hanh|qua han bao hanh)/i.test(normQuery),
    asksWarrantyError: /(bi loi|su co|hong|hu|bao hanh.*lien he|muon bao hanh)/i.test(normQuery),
    asksWarrantyGeneral: /\bbao hanh\b/i.test(normQuery),
    asksInstallTech: /(khong biet lap dat|cach lap dat|huong dan lap dat|ho tro ky thuat|dau noi|ky thuat|sau ban hang|da mua san pham)/i.test(
      normQuery
    ),
    asksContact: /(lien he|hotline|so dien thoai|zalo|goi dien)/i.test(normQuery),
    asksNeedSelectGuide:
      /(chua biet chon|loai nao phu hop|phu hop voi nhu cau|chon loai nao)/i.test(normQuery),
  };
}

function detectMatchedCategoryIntents(normQuery, categories) {
  const compactQ = compactStr(normQuery);
  const matched = new Map();

  const addMatch = (slug, name, score) => {
    if (!slug) return;
    const prev = matched.get(slug);
    if (!prev || score > prev.score) {
      matched.set(slug, { slug, name: name || slug, score });
    }
  };

  for (const cat of categories) {
    const normCat = normalizeVi(cat.name);
    const compCat = compactStr(cat.name);
    if (normQuery.includes(normCat) || compactQ.includes(compCat)) {
      const baseScore = BROAD_PARENT_SLUGS.has(cat.slug) ? 65 : 145;
      addMatch(cat.slug, cat.name, baseScore);
    }
  }

  for (const rule of CATEGORY_INTENT_RULES) {
    let score = 0;
    for (const phrase of rule.phrases) {
      if (normQuery.includes(phrase)) {
        score += 100 + phrase.length;
      }
    }
    const qTokens = normQuery.split(/\s+/).filter(Boolean);
    for (const tk of rule.tokens) {
      if (qTokens.includes(tk) || compactQ.includes(tk)) {
        score += 45;
      }
    }
    if (score > 0) {
      const apiCat = categories.find((c) => c.slug === rule.slug);
      addMatch(rule.slug, apiCat?.name || rule.label, score);
    }
  }

  return [...matched.values()].sort((a, b) => b.score - a.score);
}

/**
 * Gửi thông tin SĐT khách hàng về Telegram qua CustomerProductService.notificationTelegramQuote
 */
export async function submitAiLeadToTelegram({
  phone,
  name = "",
  note = "",
  productName = "",
  categoryName = "",
}) {
  const cleanPhone = normalizeVietnamPhone(phone);
  if (!/^0[1-9][0-9]{8,9}$/.test(cleanPhone)) {
    throw new Error("Số điện thoại chưa đúng định dạng (VD: 0865130088 hoặc 0912345678).");
  }

  const projectLabel = productName
    ? `Tư vấn sản phẩm (AI Chatbot): ${productName}`
    : categoryName
      ? `Tư vấn danh mục (AI Chatbot): ${categoryName}`
      : "Yêu cầu tư vấn / gọi lại từ AI Chatbot";

  const finalNote = [
    note ? `Nội dung khách hỏi: ${note}` : null,
    productName ? `Sản phẩm quan tâm: ${productName}` : null,
  ]
    .filter(Boolean)
    .join(" | ");

  return notificationTelegramQuote({
    name: String(name || "").trim() || "Khách hàng tư vấn qua AI Chatbot",
    numberPhone: cleanPhone,
    project: projectLabel,
    note: finalNote || `Khách để lại SĐT qua AI Chatbot: ${cleanPhone}`,
  });
}

/**
 * Xử lý câu hỏi tự nhiên của khách hàng theo Tài liệu huấn luyện & dữ liệu thật trên website.
 */
export async function askWebsiteAiAssistant(userQuery, context = {}) {
  const rawQuery = String(userQuery || "").trim();
  const rawLower = rawQuery.toLowerCase();
  const normQuery = normalizeVi(rawQuery);
  if (!normQuery) {
    return {
      reply: DEFAULT_AI_WELCOME,
      products: [],
      posts: [],
      matchedCategory: null,
      showQuoteAction: false,
      askPhoneForm: false,
    };
  }

  const intents = detectTrainingIntents(normQuery, rawLower);

  // Quy tắc 8: Bảo mật — không tiếp nhận/yêu cầu mật khẩu, OTP hay thông tin thanh toán nhạy cảm
  if (intents.asksSensitive) {
    return {
      reply:
        "Để bảo mật thông tin, trợ lý **không yêu cầu và không tiếp nhận mật khẩu, mã OTP hay thông tin thẻ/tài khoản nhạy cảm**. Nếu cần hỗ trợ tài khoản hoặc đặt hàng an toàn, quý khách vui lòng liên hệ trực tiếp hotline **0865.130.088**.",
      products: [],
      posts: [],
      matchedCategory: null,
      showQuoteAction: false,
      askPhoneForm: false,
    };
  }

  // Nếu khách gửi kèm SĐT trực tiếp trong tin nhắn -> gửi về Telegram qua notificationTelegramQuote
  const detectedPhone = extractVietnamPhoneFromText(rawQuery);
  if (detectedPhone) {
    try {
      await submitAiLeadToTelegram({
        phone: detectedPhone,
        note: rawQuery,
        productName: context?.lastProductName || "",
        categoryName: context?.lastCategoryName || "",
      });
      return {
        reply: `Đã tiếp nhận số điện thoại **${detectedPhone}** của quý khách và gửi trực tiếp tới bộ phận tư vấn của **CÔNG TY TNHH THÀNH CÔNG VIỆT NAM**.\n\nNhân viên sẽ liên hệ lại với quý khách trong thời gian sớm nhất. Nếu cần hỗ trợ gấp, quý khách có thể gọi ngay hotline **0865.130.088**.`,
        products: [],
        posts: [],
        matchedCategory: null,
        showQuoteAction: false,
        askPhoneForm: false,
        leadSubmittedPhone: detectedPhone,
      };
    } catch (err) {
      return {
        reply:
          err?.message ||
          "Không thể gửi thông tin lúc này. Quý khách vui lòng thử lại hoặc gọi trực tiếp hotline **0865.130.088** để được hỗ trợ ngay.",
        products: [],
        posts: [],
        matchedCategory: null,
        showQuoteAction: true,
        askPhoneForm: true,
      };
    }
  }

  // Tình huống 5: Khách chỉ nhắn lời chào
  if (intents.isGreetingOnly) {
    return {
      reply:
        "Xin chào quý khách! Rất vui được hỗ trợ quý khách. Quý khách đang quan tâm đến sản phẩm còi báo động hay cần tư vấn vấn đề gì ạ?",
      products: [],
      posts: [],
      matchedCategory: null,
      showQuoteAction: false,
      askPhoneForm: false,
    };
  }

  // Mục XII.5: Khách hỏi "Bạn là ai?"
  if (intents.asksBotIdentity) {
    return {
      reply: BOT_IDENTITY_REPLY,
      products: [],
      posts: [],
      matchedCategory: null,
      showQuoteAction: false,
      askPhoneForm: false,
    };
  }

  // Kiểm tra phạm vi câu hỏi ngay từ đầu theo Mục XII (trước khi tìm kiếm sản phẩm để tránh từ nhiễu như "hôm nay", "độ", "thời tiết")
  const hasPolicyIntent =
    intents.asksCompanyProducts ||
    intents.asksSpecGeneric ||
    intents.asksProductImages ||
    intents.asksHowToOrder ||
    intents.asksBulkPrice ||
    intents.asksPrice ||
    intents.asksQuoteOrConsult ||
    intents.asksMeetStaff ||
    intents.asksCallback ||
    intents.asksNationwideShipping ||
    intents.asksShippingFee ||
    intents.asksDeliveryTime ||
    intents.asksCodPayment ||
    intents.asksPaymentMethod ||
    intents.asksWarrantyDuration ||
    intents.asksWarrantyExpired ||
    intents.asksWarrantyError ||
    intents.asksWarrantyGeneral ||
    intents.asksInstallTech ||
    intents.asksContact ||
    intents.asksNeedSelectGuide;

  const isFollowUpSpecQuery =
    Boolean(context?.lastCategorySlug) &&
    /(220\s*v|380\s*v|3\s*pha|1\s*pha|km|db|kw|bao gia|gia|mau nao|loai nao)/i.test(normQuery);

  const hasDomainSignal =
    DOMAIN_SCOPE_REGEX.test(normQuery) ||
    hasPolicyIntent ||
    isFollowUpSpecQuery;

  const matchesRawOutOfScope = RAW_OUT_OF_SCOPE_REGEX.test(rawLower);

  // Mục XII.3 & XII.4: Nếu thuần ngoài phạm vi -> từ chối theo đúng mẫu quy định, không trả lời thêm
  if ((matchesRawOutOfScope && !hasDomainSignal) || !hasDomainSignal) {
    return {
      reply: OUT_OF_SCOPE_REPLY,
      products: [],
      posts: [],
      matchedCategory: null,
      showQuoteAction: false,
      askPhoneForm: false,
    };
  }

  const kb = await loadWebsiteKnowledge();
  const { categories, catMapById, products, posts } = kb;

  let categoryIntents = detectMatchedCategoryIntents(normQuery, categories);
  if (categoryIntents.length === 0 && isFollowUpSpecQuery) {
    const prevCat = categories.find((c) => c.slug === context.lastCategorySlug);
    if (prevCat) {
      categoryIntents = [{ slug: prevCat.slug, name: prevCat.name, score: 80 }];
    }
  }
  const primaryCategoryIntent = categoryIntents[0] || null;

  let categorySlugProducts = [];
  if (primaryCategoryIntent?.slug) {
    try {
      const catProdRes = await searchCategoryBySlug(primaryCategoryIntent.slug);
      const list = catProdRes?.data || (Array.isArray(catProdRes) ? catProdRes : []);
      if (Array.isArray(list)) {
        categorySlugProducts = list.filter((p) => p && p.isActive !== 0);
      }
    } catch {
      // Fallback sang lọc toàn bộ products
    }
  }

  const poolMap = new Map();
  categorySlugProducts.forEach((p) => {
    if (p?.id) poolMap.set(p.id, { ...p, __fromTargetCategory: true });
  });
  products.forEach((p) => {
    if (p?.id && !poolMap.has(p.id)) {
      poolMap.set(p.id, p);
    }
  });

  // Lọc bỏ các từ khóa ngoài phạm vi (nếu là câu hỏi pha trộn cả ngoài phạm vi + sản phẩm)
  const queryTokens = normQuery
    .split(/[\s-]+/)
    .filter(
      (t) =>
        t.length >= 2 &&
        !GENERAL_STOPWORDS.has(t) &&
        !(matchesRawOutOfScope && OFF_TOPIC_FILTER_TOKENS.has(t))
    );
  const compactQ = compactStr(normQuery);

  const scoredProducts = [];
  const topCatIds = new Set(
    categoryIntents
      .slice(0, 2)
      .map((ci) => categories.find((c) => c.slug === ci.slug)?.id)
      .filter(Boolean)
  );

  for (const prod of poolMap.values()) {
    const catObj = prod.categoryId ? catMapById.get(prod.categoryId) : null;
    const catSlug = prod.categorySlug || catObj?.slug || "";
    const catName = prod.categoryName || catObj?.name || "";

    const normName = normalizeVi(prod.name);
    const compName = compactStr(prod.name);
    const normCat = normalizeVi(catName);

    let score = 0;

    if (prod.__fromTargetCategory) {
      score += 220;
    } else if (primaryCategoryIntent?.slug && catSlug === primaryCategoryIntent.slug) {
      score += 220;
    } else if (prod.categoryId && topCatIds.has(prod.categoryId)) {
      score += 140;
    }

    if (compactQ.length >= 3 && compName.includes(compactQ)) {
      score += 180;
    }

    let matchedTokenCount = 0;
    for (const tk of queryTokens) {
      if (normName.includes(tk) || compName.includes(tk)) {
        score += 38;
        matchedTokenCount += 1;
      } else if (normCat.includes(tk)) {
        score += 20;
        matchedTokenCount += 1;
      }
    }

    if (queryTokens.length > 0 && matchedTokenCount === queryTokens.length) {
      score += 55;
    }

    if (/380\s*v|3\s*pha/.test(normQuery) && /(4\.0kw|7\.5kw|15kw|380|co lon|jdw4|jdl4|jdl5|jdl6|sth)/i.test(normName)) {
      score += 30;
    }
    if (/220\s*v|dan sinh|1\s*pha/.test(normQuery) && /220v/i.test(normName)) {
      score += 35;
    }

    if (score > 0) {
      scoredProducts.push({ prod, catSlug, catName, score });
    }
  }

  scoredProducts.sort((a, b) => b.score - a.score);
  const topCandidates = scoredProducts.slice(0, 4);

  const enrichedTop = await Promise.all(
    topCandidates.map(async ({ prod, catSlug, catName }) => {
      let detail = null;
      try {
        const res = await detailProductForId(prod.id || getProductSlugOrId(prod));
        detail = res?.data || res;
      } catch {
        detail = null;
      }
      const merged = { ...prod, ...(detail || {}) };
      const finalSlug = getProductSlugOrId(merged);
      const specSummary = extractImportantSpecSnippet(merged, merged.sku || "");
      return {
        id: merged.id,
        name: merged.name,
        slug: merged.slug || finalSlug,
        path: getProductPath(merged),
        categoryName: merged.categoryName || catName,
        categorySlug: merged.categorySlug || catSlug,
        priceText: formatPriceText(merged),
        hasPublishedPrice: hasPublishedPrice(merged),
        price: merged.salePrice > 0 ? merged.salePrice : merged.price,
        image: getProductImageUrl(merged),
        specSummary,
        sku: merged.sku || "",
        preview: {
          id: merged.id,
          slug: merged.slug || finalSlug,
          name: merged.name,
          price: merged.price,
          image: merged.image || merged.images,
          categoryName: merged.categoryName || catName,
        },
      };
    })
  );

  const matchedPosts = posts
    .map((post) => {
      const hay = normalizeVi(`${post.title} ${post.excerpt || ""}`);
      let score = 0;
      for (const tk of queryTokens) {
        if (hay.includes(tk)) score += 20;
      }
      if (/tin tuc|bai viet|huong dan|lap dat|giai phap|nguyen ly/i.test(normQuery)) {
        score += 15;
      }
      return { post, score };
    })
    .filter((x) => x.score >= 30)
    .sort((a, b) => b.score - a.score)
    .slice(0, 2)
    .map(({ post }) => ({
      id: post.id,
      title: post.title,
      slug: post.slug,
      path: `/tin-tuc/${post.slug || post.id}`,
    }));

  const hasAnyPolicyIntent =
    intents.asksCompanyProducts ||
    intents.asksSpecGeneric ||
    intents.asksProductImages ||
    intents.asksHowToOrder ||
    intents.asksBulkPrice ||
    intents.asksPrice ||
    intents.asksQuoteOrConsult ||
    intents.asksMeetStaff ||
    intents.asksCallback ||
    intents.asksNationwideShipping ||
    intents.asksShippingFee ||
    intents.asksDeliveryTime ||
    intents.asksCodPayment ||
    intents.asksPaymentMethod ||
    intents.asksWarrantyDuration ||
    intents.asksWarrantyExpired ||
    intents.asksWarrantyError ||
    intents.asksWarrantyGeneral ||
    intents.asksInstallTech ||
    intents.asksContact ||
    intents.asksNeedSelectGuide;

  const isInDomain =
    DOMAIN_SCOPE_REGEX.test(normQuery) ||
    Boolean(primaryCategoryIntent) ||
    enrichedTop.length > 0 ||
    hasAnyPolicyIntent;

  // Quy tắc XII: Với các thông tin ngoài phạm vi -> trả lời đúng mẫu quy định
  if (!isInDomain) {
    return {
      reply: OUT_OF_SCOPE_REPLY,
      products: [],
      posts: [],
      matchedCategory: null,
      showQuoteAction: false,
      askPhoneForm: false,
    };
  }

  const replyParts = [];
  const totalInCategory =
    categorySlugProducts.length > 0
      ? categorySlugProducts.length
      : scoredProducts.filter((x) => x.catSlug === primaryCategoryIntent?.slug).length;

  // 1. Trả lời các nhóm chính sách & nghiệp vụ theo đúng Tài liệu huấn luyện
  if (intents.asksUsagePurpose && enrichedTop.length > 0 && primaryCategoryIntent) {
    replyParts.push(
      `Có, các dòng **${primaryCategoryIntent.name}** trên website đáp ứng trực tiếp nhu cầu sử dụng này.`
    );
  }

  if (intents.asksCompanyProducts) {
    replyParts.push(
      "Công ty **TNHH Thành Công Việt Nam** chuyên cung cấp đa dạng các dòng còi báo động (cỡ lớn, cỡ nhỏ, quay tay, chống cháy nổ), còi hú công suất lớn, thiết bị cảnh báo và các thiết bị PCCC liên quan với kích thước, công suất và mục đích sử dụng khác nhau (cảnh báo xả lũ, thủy điện, khu công nghiệp, khu vực công cộng...)."
    );
  }

  if (intents.asksMeetStaff) {
    replyParts.push(
      "Quý khách vui lòng liên hệ hotline **0865.130.088** để được kết nối và hỗ trợ trực tiếp với nhân viên tư vấn của công ty."
    );
  }

  if (intents.asksNeedSelectGuide && enrichedTop.length === 0) {
    replyParts.push(
      "Để lựa chọn được sản phẩm phù hợp, quý khách vui lòng cho biết **mục đích sử dụng**, **khu vực lắp đặt** và **phạm vi cần cảnh báo**. Tôi sẽ hỗ trợ tìm kiếm sản phẩm phù hợp trên website hoặc quý khách có thể liên hệ hotline **0865.130.088** để nhân viên tư vấn chi tiết."
    );
  }

  if (intents.asksSpecGeneric && enrichedTop.length === 0) {
    replyParts.push(
      "Quý khách vui lòng cho biết **tên hoặc mã sản phẩm** cần tìm hiểu để tôi tra cứu thông số kỹ thuật được cung cấp trên website. Nếu thông tin chưa công bố đầy đủ, quý khách vui lòng liên hệ hotline **0865.130.088**."
    );
  }

  if (intents.asksProductImages && enrichedTop.length === 0) {
    replyParts.push(
      "Quý khách có thể xem hình ảnh và thông tin chi tiết của từng sản phẩm ngay tại trang sản phẩm trên website. Nếu cần thêm hình ảnh hoặc tài liệu chi tiết, vui lòng liên hệ hotline **0865.130.088**."
    );
  }

  // Chính sách vận chuyển (Mục V - Câu 11, 14, 15)
  if (intents.asksNationwideShipping) {
    replyParts.push(
      "Công ty chúng tôi hỗ trợ **vận chuyển hàng hóa trên toàn quốc** dù quý khách ở bất kỳ tỉnh thành nào. Thông tin cụ thể về vận chuyển sẽ được nhân viên trao đổi khi xác nhận đơn hàng."
    );
  }
  if (intents.asksShippingFee) {
    replyParts.push(
      "Công ty hỗ trợ vận chuyển hàng hóa trên toàn quốc. **Phí vận chuyển cụ thể** sẽ được nhân viên trao đổi khi xác nhận đơn hàng, tùy thuộc vào sản phẩm và địa điểm nhận hàng."
    );
  }
  if (intents.asksDeliveryTime) {
    replyParts.push(
      "Thời gian giao hàng phụ thuộc vào địa điểm nhận hàng và phương thức vận chuyển. Để biết **thời gian dự kiến chính xác**, quý khách vui lòng liên hệ hotline **0865.130.088** để được nhân viên kiểm tra và hỗ trợ."
    );
  }

  // Chính sách thanh toán (Mục V - Câu 12, 13 & Mục XI)
  if (intents.asksCodPayment) {
    replyParts.push(
      "Theo chính sách hiện tại, đối với các sản phẩm **còi báo động**, quý khách cần **thanh toán trước 100% giá trị đơn hàng**. Nếu quý khách cần trao đổi thêm về hình thức thanh toán, vui lòng liên hệ hotline **0865.130.088**."
    );
  } else if (intents.asksPaymentMethod) {
    replyParts.push(
      "Đối với các sản phẩm **còi báo động cỡ lớn, cỡ nhỏ và tầm trung**, quý khách cần **thanh toán trước 100% giá trị đơn hàng**. Sau khi xác nhận thanh toán, công ty sẽ tiến hành sắp xếp vận chuyển hàng hóa đến địa chỉ của quý khách."
    );
  }

  // Chính sách bảo hành (Mục VI - Câu 16, 17, 18, 19 & Mục XI)
  if (intents.asksWarrantyExpired) {
    replyParts.push(
      "Khi sản phẩm **hết thời gian bảo hành**, quý khách vui lòng liên hệ hotline **0865.130.088** để trình bày tình trạng sản phẩm. Nhân viên sẽ kiểm tra và thông tin phương án hỗ trợ phù hợp."
    );
  } else if (intents.asksWarrantyError) {
    replyParts.push(
      "Nếu sản phẩm gặp sự cố hoặc phát sinh lỗi trong quá trình sử dụng, quý khách vui lòng liên hệ hotline **0865.130.088** và cung cấp **tên sản phẩm, tình trạng lỗi cùng thông tin mua hàng** để nhân viên tiếp nhận và hướng dẫn hỗ trợ bảo hành."
    );
  } else if (intents.asksWarrantyDuration || intents.asksWarrantyGeneral) {
    replyParts.push(
      "Tất cả sản phẩm do **Công ty TNHH Thành Công Việt Nam** cung cấp đều được **bảo hành trong thời gian 12 tháng**. Nếu cần kiểm tra bảo hành, quý khách vui lòng liên hệ hotline **0865.130.088**."
    );
  }

  // Hỗ trợ kỹ thuật & Lắp đặt (Mục VII - Câu 20, 21, 22)
  if (intents.asksInstallTech) {
    replyParts.push(
      "Công ty luôn sẵn sàng hỗ trợ kỹ thuật, hướng dẫn lắp đặt và hỗ trợ sau bán hàng. Quý khách vui lòng cung cấp **tên hoặc mã sản phẩm** và liên hệ hotline **0865.130.088** để được nhân viên hướng dẫn cụ thể."
    );
  }

  // 2. Kết quả tra cứu sản phẩm thực tế trên website (Mục X)
  if (enrichedTop.length > 0) {
    if (primaryCategoryIntent) {
      const catCountText = totalInCategory > 0 ? ` (${totalInCategory} mẫu trên website)` : "";
      replyParts.push(
        `Theo dữ liệu trên website cho nhóm **${primaryCategoryIntent.name}**${catCountText}, dưới đây là những sản phẩm phù hợp nhất:`
      );
    } else {
      replyParts.push(
        `Theo dữ liệu sản phẩm trên website, tôi tìm thấy **${scoredProducts.length} mẫu** liên quan dưới đây:`
      );
    }

    const topHighlight = enrichedTop[0];
    if (topHighlight?.specSummary) {
      replyParts.push(
        `• Thông tin nổi bật **${topHighlight.name}${topHighlight.sku ? ` (${topHighlight.sku})` : ""}**: ${topHighlight.specSummary}.`
      );
    }

    // Tình huống 2: Khách hỏi giá nhưng sản phẩm chưa công bố giá cố định (<= 1.000 VNĐ)
    if (intents.asksPrice && !topHighlight?.hasPublishedPrice) {
      replyParts.push(
        "Để nhận được **báo giá chính xác**, quý khách vui lòng liên hệ hotline **0865.130.088** hoặc để lại số điện thoại ngay bên dưới cùng mã sản phẩm cần quan tâm. Nhân viên sẽ hỗ trợ báo giá trong thời gian sớm nhất."
      );
    }
  } else if (replyParts.length === 0) {
    // Tư vấn / Báo giá / Đặt hàng / Gọi lại khi chưa khớp sản phẩm cụ thể
    if (intents.asksBulkPrice) {
      replyParts.push(
        "Nếu quý khách có nhu cầu **mua số lượng lớn** hoặc cung cấp thiết bị cho dự án, vui lòng liên hệ hotline **0865.130.088** hoặc để lại số điện thoại ngay bên dưới để được nhân viên tư vấn và báo giá theo nhu cầu thực tế."
      );
    } else if (intents.asksHowToOrder) {
      replyParts.push(
        "Quý khách có thể chọn sản phẩm trên website, sau đó liên hệ qua hotline **0865.130.088** hoặc để lại số điện thoại bên dưới. Nhân viên của chúng tôi sẽ tiếp nhận yêu cầu, tư vấn và hướng dẫn hoàn tất đặt hàng."
      );
    } else if (intents.asksPrice || intents.asksQuoteOrConsult || intents.asksCallback) {
      replyParts.push(
        "Quý khách vui lòng để lại **số điện thoại** ngay bên dưới (kèm tên hoặc mã sản phẩm, số lượng nếu có). Nhân viên của **Công ty TNHH Thành Công Việt Nam** sẽ tiếp nhận và gọi lại tư vấn, báo giá trong thời gian sớm nhất, hoặc quý khách có thể gọi ngay hotline **0865.130.088**."
      );
    } else if (intents.asksContact) {
      replyParts.push(
        "Quý khách có thể liên hệ trực tiếp với **CÔNG TY TNHH THÀNH CÔNG VIỆT NAM** qua hotline **0865.130.088** hoặc để lại số điện thoại ngay bên dưới để nhân viên gọi lại hỗ trợ."
      );
    } else {
      // Tình huống 1: Không tìm thấy thông tin chính xác trên website
      replyParts.push(
        "Hiện tại tôi chưa có đủ thông tin chính xác về nội dung này trên website. Quý khách vui lòng liên hệ hotline **0865.130.088** hoặc để lại số điện thoại bên dưới để được nhân viên kiểm tra và tư vấn cụ thể."
      );
    }
  } else if (intents.asksQuoteOrConsult || intents.asksBulkPrice || intents.asksCallback || intents.asksHowToOrder) {
    replyParts.push(
      "Quý khách có thể để lại **số điện thoại** ngay bên dưới hoặc liên hệ hotline **0865.130.088** để nhân viên hỗ trợ báo giá và đặt hàng nhanh chóng."
    );
  }

  const shouldOfferPhoneForm =
    intents.asksQuoteOrConsult ||
    intents.asksBulkPrice ||
    intents.asksPrice ||
    intents.asksCallback ||
    intents.asksHowToOrder ||
    (intents.asksPrice && enrichedTop.some((p) => !p.hasPublishedPrice)) ||
    (enrichedTop.length === 0 && !intents.asksMeetStaff);

  return {
    reply: replyParts.join("\n\n"),
    products: enrichedTop,
    posts: matchedPosts,
    matchedCategory: primaryCategoryIntent
      ? {
          name: primaryCategoryIntent.name,
          slug: primaryCategoryIntent.slug,
          path: `/san-pham/${primaryCategoryIntent.slug}`,
          totalCount: totalInCategory,
        }
      : null,
    showQuoteAction:
      intents.asksQuoteOrConsult ||
      intents.asksBulkPrice ||
      intents.asksPrice ||
      intents.asksHowToOrder ||
      enrichedTop.length === 0,
    askPhoneForm: shouldOfferPhoneForm,
  };
}
