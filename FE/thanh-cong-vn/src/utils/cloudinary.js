const CLOUDINARY_HOST = "res.cloudinary.com";
const UPLOAD_SEGMENT = "/upload/";

// Nhận diện segment transform hợp lệ của Cloudinary (vd: f_auto,q_auto,w_360 hoặc c_limit,w_800)
// Tuyệt đối không khớp nhầm version segment (v1790787193) hay tên thư mục.
const TRANSFORM_TOKEN_REGEX = /^(?:[a-z]{1,4}_[^/,]+)(?:,[a-z]{1,4}_[^/,]+)*$/;

function normalizeCloudinaryUrl(url) {
  if (!url || typeof url !== "string") return url;
  const trimmed = url.trim();
  if (!trimmed.includes(CLOUDINARY_HOST) || !trimmed.includes(UPLOAD_SEGMENT)) {
    return url;
  }
  return trimmed.startsWith("http://")
    ? trimmed.replace("http://", "https://")
    : trimmed;
}

function splitCloudinaryUploadPath(url) {
  const normalized = normalizeCloudinaryUrl(url);
  if (
    !normalized ||
    typeof normalized !== "string" ||
    !normalized.includes(CLOUDINARY_HOST) ||
    !normalized.includes(UPLOAD_SEGMENT)
  ) {
    return null;
  }

  const uploadIdx = normalized.indexOf(UPLOAD_SEGMENT);
  const prefix = normalized.slice(0, uploadIdx + UPLOAD_SEGMENT.length);
  const rest = normalized.slice(uploadIdx + UPLOAD_SEGMENT.length);
  const segments = rest.split("/");

  // Bỏ qua các segment transform sẵn có ở đầu (nếu có) để giữ nguyên version & public_id
  while (segments.length > 1 && TRANSFORM_TOKEN_REGEX.test(segments[0])) {
    segments.shift();
  }

  return { prefix, assetPath: segments.join("/") };
}

/**
 * Tối ưu hóa URL ảnh Cloudinary: tự động định dạng (f_auto: WebP/AVIF),
 * chất lượng tự động (q_auto), và giới hạn chiều rộng (c_limit,w_${width})
 * để không phóng to ảnh nhỏ nhưng thu nhỏ ảnh nặng xuống đúng kích thước hiển thị.
 *
 * @param {string} url - Đường dẫn ảnh
 * @param {number} [width] - Chiều rộng tối đa (px)
 * @returns {string} URL ảnh đã được tối ưu hoặc URL gốc nếu không phải Cloudinary
 */
export const optimizeCloudinary = (url, width) => {
  const parts = splitCloudinaryUploadPath(url);
  if (!parts) return url;

  const transform = width
    ? `f_auto,q_auto,c_limit,w_${Math.round(width)}`
    : "f_auto,q_auto";

  return `${parts.prefix}${transform}/${parts.assetPath}`;
};

/**
 * Tạo chuỗi srcSet cho ảnh Cloudinary với nhiều kích thước chiều rộng khác nhau.
 *
 * @param {string} url - Đường dẫn ảnh Cloudinary
 * @param {number[]} [widths=[200, 320, 480]] - Danh sách kích thước chiều rộng (px)
 * @returns {string|undefined} Chuỗi srcSet hoặc undefined nếu không phải URL Cloudinary
 */
export const cloudinarySrcSet = (url, widths = [200, 320, 480]) => {
  const parts = splitCloudinaryUploadPath(url);
  if (!parts) return undefined;

  return widths
    .map((w) => {
      const rounded = Math.round(w);
      return `${parts.prefix}f_auto,q_auto,c_limit,w_${rounded}/${parts.assetPath} ${rounded}w`;
    })
    .join(", ");
};

/**
 * Tối ưu tất cả thẻ <img> trỏ tới Cloudinary bên trong chuỗi HTML
 * (dùng cho mô tả chi tiết sản phẩm và nội dung bài viết tin tức).
 *
 * @param {string} html - Chuỗi HTML từ RichTextEditor / API
 * @param {number} [maxWidth=960] - Chiều rộng tối đa (px)
 * @returns {string} Chuỗi HTML đã tối ưu ảnh
 */
export const optimizeCloudinaryInHtml = (html, maxWidth = 960, fallbackAlt = "") => {
  if (!html || typeof html !== "string") return html;
  const hasCloudinary = html.includes(CLOUDINARY_HOST);
  const hasImg = /<img\b/i.test(html);
  if (!hasCloudinary && !hasImg) return html;

  if (typeof window !== "undefined" && typeof DOMParser !== "undefined") {
    try {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, "text/html");
      const imgs = doc.querySelectorAll("img");
      imgs.forEach((img, index) => {
        const src = img.getAttribute("src");
        if (src && src.includes(CLOUDINARY_HOST)) {
          img.setAttribute("src", optimizeCloudinary(src, maxWidth));
          const srcSet = cloudinarySrcSet(src, [480, 768, maxWidth]);
          if (srcSet) {
            img.setAttribute("srcset", srcSet);
            img.setAttribute("sizes", `(max-width: 768px) 100vw, ${maxWidth}px`);
          }
        }
        const currentAlt = (img.getAttribute("alt") || "").trim();
        if (!currentAlt && fallbackAlt) {
          img.setAttribute(
            "alt",
            imgs.length > 1 ? `${fallbackAlt} - Hình ${index + 1}` : fallbackAlt
          );
        }
        if (!img.getAttribute("loading")) {
          img.setAttribute("loading", "lazy");
        }
        if (!img.getAttribute("decoding")) {
          img.setAttribute("decoding", "async");
        }
      });
      return doc.body.innerHTML;
    } catch {
      // Fallback regex bên dưới
    }
  }

  return html.replace(
    /(<img\b[^>]*\bsrc=["'])(https?:\/\/res\.cloudinary\.com\/[^"']+)(["'][^>]*>)/gi,
    (_, before, src, after) => `${before}${optimizeCloudinary(src, maxWidth)}${after}`
  );
};
