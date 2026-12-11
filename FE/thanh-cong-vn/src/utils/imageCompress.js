const SKIP_MIME_TYPES = new Set(["image/gif", "image/svg+xml"]);

/**
 * Nén và thu gọn kích thước ảnh ở phía trình duyệt trước khi upload lên server/Cloudinary.
 * Nếu ảnh đã nhỏ hoặc nén không giảm được dung lượng thì giữ nguyên file gốc.
 *
 * @param {File} file - File ảnh người dùng chọn
 * @param {object} [options]
 * @param {number} [options.maxWidth=1600] - Chiều rộng tối đa (px)
 * @param {number} [options.maxHeight=1600] - Chiều cao tối đa (px)
 * @param {number} [options.quality=0.85] - Chất lượng nén (0..1)
 * @param {number} [options.skipBelowBytes=200 * 1024] - Bỏ qua nén nếu file <= ngưỡng này và kích thước hợp lệ
 * @returns {Promise<File>} File ảnh đã nén hoặc file gốc
 */
export async function compressImageFile(
  file,
  {
    maxWidth = 1600,
    maxHeight = 1600,
    quality = 0.85,
    skipBelowBytes = 200 * 1024,
  } = {}
) {
  if (
    typeof window === "undefined" ||
    typeof document === "undefined" ||
    !(file instanceof Blob) ||
    !file.type?.startsWith("image/") ||
    SKIP_MIME_TYPES.has(file.type)
  ) {
    return file;
  }

  let objectUrl = null;
  try {
    objectUrl = URL.createObjectURL(file);
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = objectUrl;
    });

    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    if (!origW || !origH) return file;

    const scale = Math.min(1, maxWidth / origW, maxHeight / origH);
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    // Nếu ảnh đã nhỏ cả kích thước lẫn dung lượng thì giữ nguyên
    if (scale === 1 && file.size <= skipBelowBytes) {
      return file;
    }

    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const toBlob = (mime) =>
      new Promise((resolve) => canvas.toBlob(resolve, mime, quality));

    let blob = await toBlob("image/webp");
    let ext = "webp";
    if (!blob || blob.type !== "image/webp") {
      blob = await toBlob("image/jpeg");
      ext = "jpg";
    }

    if (!blob || blob.size >= file.size) {
      return file;
    }

    const origName = file.name || "image";
    const baseName = origName.replace(/\.[^/.]+$/, "");
    return new File([blob], `${baseName}.${ext}`, {
      type: blob.type,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
    }
  }
}

export async function compressImageFiles(files, options) {
  if (!Array.isArray(files)) return files;
  return Promise.all(files.map((f) => compressImageFile(f, options)));
}

