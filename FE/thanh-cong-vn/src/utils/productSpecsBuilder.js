function stripHtml(html) {
  if (!html || typeof html !== "string") return "";
  return html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

function parseNum(str) {
  if (!str) return null;
  const m = String(str).match(/(\d+(?:[.,]\d+)?)/);
  return m ? Number(m[1].replace(",", ".")) : null;
}

function normalizeUnitSpacing(val) {
  return String(val || "")
    .replace(/\s+/g, " ")
    .replace(/\s*±\s*/g, " ± ")
    .replace(/(\d+)\s*\/\s*(\d+)/g, "$1 / $2")
    .replace(/\s*@\s*1\s*[mM]\b/g, " @ 1m")
    .replace(/db\s*\(\s*a\s*\)/gi, "dB (A)")
    .replace(/kw/gi, "kW")
    .replace(/(\d)\s*kg\b/gi, "$1 kg")
    .replace(/(\d)\s*km\b/gi, "$1 km")
    .trim();
}

function normalizeDimensions(raw) {
  if (!raw) return "";
  const cleaned = String(raw).replace(/\s*(cm|mm|m)\s*$/i, "").trim();
  const unitMatch = String(raw).match(/(cm|mm|m)\s*$/i);
  const unit = unitMatch ? unitMatch[1].toLowerCase() : "cm";
  const parts = cleaned
    .split(/[x×*]/i)
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length === 3) {
    return `${parts.join(" x ")} ${unit}`;
  }
  return normalizeUnitSpacing(raw);
}

function formatPowerSpec(rawVal, combinedText) {
  if (!rawVal) return "";
  let val = normalizeUnitSpacing(rawVal).replace(/vac\b/gi, "V AC").replace(/(\d)v\b/gi, "$1V");
  val = val.replace(/[.,]\s*(50\s*\/\s*60\s*Hz)/i, ", $1");

  const has3Phase = /3\s*pha/i.test(combinedText) || /380\s*V/i.test(val);
  const has1Phase = /1\s*pha|220\s*V/i.test(val);

  if (val.includes(",")) {
    const [head, ...rest] = val.split(",").map((s) => s.trim()).filter(Boolean);
    const freqPart = rest.find((r) => /hz/i.test(r));
    const voltPart = rest.find((r) => /\d\s*v\b|vac\b/i.test(r));

    if (head && voltPart && freqPart) {
      const phaseTag = has3Phase ? "3 pha, " : has1Phase ? "1 pha, " : "";
      return `${head} – ${voltPart} (${phaseTag}${freqPart})`;
    }
    if (head && freqPart && !voltPart) {
      return `${head} (${has3Phase ? "3 pha, " : ""}${freqPart})`;
    }
  }

  return val;
}

function extractKvFromLines(lines) {
  const kvList = [];
  for (const rawLine of lines) {
    const line = rawLine.replace(/^[•\-–*]\s*/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx > 0 && idx < 45) {
      const key = line.slice(0, idx).trim();
      const val = line.slice(idx + 1).trim();
      if (key && val) {
        kvList.push({ key, val });
      }
    }
  }
  return kvList;
}

function findKv(kvList, regex) {
  const found = kvList.find((item) => regex.test(item.key));
  return found ? found.val : "";
}

/**
 * Xây dựng danh sách dòng cho Bảng thông số kỹ thuật chi tiết
 * bằng cách kết hợp `specifications` từ API, `sku`, `brandName`, `description` và `longDescription`.
 */
export function buildDetailedProductSpecs(product, productSku = "") {
  if (!product) return [];

  const rawSpecs = [];
  if (product.specifications && typeof product.specifications === "object") {
    Object.values(product.specifications).forEach((specs) => {
      if (!Array.isArray(specs)) return;
      specs.forEach((spec) => {
        if (spec?.specName && spec?.specValue) {
          rawSpecs.push({
            label: String(spec.specName).trim(),
            value: String(spec.specValue).trim(),
          });
        }
      });
    });
  }

  const descLines = (product.description || "").split(/\r?\n/);
  const kvList = extractKvFromLines(descLines);
  const longPlain = stripHtml(product.longDescription || "");
  const combinedText = `${product.name || ""} ${product.description || ""} ${longPlain}`;

  const rows = [];
  const usedSpecLabels = new Set();

  const getRawSpec = (regex) => {
    const hit = rawSpecs.find((s) => regex.test(s.label));
    if (hit) usedSpecLabels.add(hit.label.toLowerCase());
    return hit ? hit.value : "";
  };

  // 1. Mã sản phẩm (Model)
  if (productSku) {
    rows.push({
      label: "Mã sản phẩm (Model)",
      value: productSku,
    });
  }

  // 2. Thương hiệu / Xuất xứ
  if (product.brandName) {
    const isLionKing = /lion\s*king/i.test(product.brandName);
    rows.push({
      label: "Thương hiệu / Xuất xứ",
      value: isLionKing ? `${product.brandName} (Trung Quốc)` : product.brandName,
    });
  }

  // 3. Chứng nhận / Quy cách
  const isSiren =
    /còi|siren|lk-jd|lk-sth|lk-100|lk-120|lk-200|lk-m2/i.test(
      `${product.name || ""} ${product.categoryName || ""}`
    );
  const specWeight = getRawSpec(/cân nặng|trọng lượng/i);
  const weightNum = parseNum(specWeight) ?? parseNum(findKv(kvList, /^trọng lượng/i));
  const isHandCrank = /quay tay|quay bằng tay/i.test(combinedText);
  const hasCeIso = /\bce\b/i.test(combinedText) || /\biso\b/i.test(combinedText);
  const hasInspection = /kiểm định/i.test(combinedText);

  if (hasCeIso || (isSiren && /lion\s*king/i.test(product.brandName || ""))) {
    const packagingNote =
      !isHandCrank && weightNum && weightNum >= 20
        ? "Đóng kiện gỗ ván ép – Plywood Case"
        : "Đầy đủ CO/CQ chính hãng";
    rows.push({
      label: "Chứng nhận / Quy cách",
      value: `CE, ISO (${packagingNote})`,
    });
  } else if (hasInspection) {
    rows.push({
      label: "Chứng nhận / Quy cách",
      value: "Có tem kiểm định PCCC, đầy đủ CO/CQ",
    });
  }

  // 4. Cấu tạo phát âm
  if (isSiren) {
    const hasDoubleLayer = /hai tầng loa|2 tầng loa/i.test(combinedText);
    const hasDualHorn = /âm kép|2 còi|hai còi|2 đầu loa/i.test(combinedText);
    const hasHorizontal = /nằm ngang|phương ngang/i.test(combinedText);
    const hasOmni = /đa hướng|360/i.test(combinedText);

    let structure = "";
    if (isHandCrank) {
      structure = /chân|đế/i.test(combinedText)
        ? "Còi quay tay cơ học, có khung chân đế cố định"
        : "Còi quay tay cơ học nhỏ gọn, dễ dàng di chuyển";
    } else if (hasDoubleLayer) {
      structure = "Còi động cơ điện công suất lớn, 2 tầng loa kép";
    } else if (hasDualHorn) {
      structure = hasHorizontal
        ? "Còi điện âm kép, 2 đầu loa lắp đặt nằm ngang"
        : "Còi điện âm kép, thiết kế 2 loa hai bên";
    } else if (hasOmni) {
      structure = "Còi động cơ điện đa hướng 360°";
    } else if (/động cơ điện/i.test(combinedText)) {
      structure = "Còi động cơ điện công suất lớn";
    }

    if (structure) {
      rows.push({
        label: "Cấu tạo phát âm",
        value: structure,
      });
    }
  }

  // 5. Cường độ âm thanh (Độ ồn)
  const noiseVal = findKv(kvList, /độ ồn|cường độ âm/i);
  if (noiseVal) {
    rows.push({
      label: "Cường độ âm thanh (Độ ồn)",
      value: normalizeUnitSpacing(noiseVal),
    });
  }

  // 6. Tần số đầu ra
  const freqVal = findKv(kvList, /tần số/i);
  if (freqVal) {
    rows.push({
      label: "Tần số đầu ra",
      value: normalizeUnitSpacing(freqVal),
    });
  }

  // 7. Khoảng âm hiệu quả (nếu có)
  const rangeVal = findKv(kvList, /khoảng âm|bán kính|tầm vang/i);
  if (rangeVal) {
    rows.push({
      label: "Khoảng âm hiệu quả",
      value: normalizeUnitSpacing(rangeVal),
    });
  }

  // 8. Công suất / Điện áp
  const motorVal = findKv(kvList, /động cơ|công suất|điện áp|nguồn điện/i);
  if (motorVal) {
    rows.push({
      label: /xăng|lưu lượng/i.test(combinedText) && !isSiren ? "Động cơ / Công suất" : "Công suất / Điện áp",
      value: formatPowerSpec(motorVal, combinedText),
    });
  }

  // 9. Cấp độ bảo vệ (IP)
  const ipRaw = findKv(kvList, /cấp độ ip|cấp bảo vệ|ip bảo vệ/i);
  if (ipRaw) {
    const cleanIp = ipRaw.replace(/^sử dụng\s+/i, "").trim();
    const ipCodeMatch = cleanIp.match(/IP\s*\d{2}/i);
    const ipCode = ipCodeMatch ? ipCodeMatch[0].toUpperCase().replace(/\s+/g, "") : cleanIp;
    const ipDisplay =
      ipCode === "IP55"
        ? "IP55 (Chống bụi xâm nhập & chống tia nước phun đa hướng)"
        : cleanIp;
    rows.push({
      label: "Cấp độ bảo vệ (IP)",
      value: ipDisplay,
    });
  }

  // 10. Chất liệu thân vỏ
  let material = "";
  if (/gang thép đúc/i.test(combinedText)) {
    material = "Gang thép đúc nguyên khối chịu lực";
  } else if (/thép không gỉ/i.test(combinedText)) {
    material = "Thép không gỉ chống ăn mòn, chịu thời tiết";
  } else if (/gang thép/i.test(combinedText)) {
    material = "Gang thép đúc chịu lực, chống ăn mòn";
  } else if (/chống lửa|chống cháy/i.test(combinedText)) {
    material = "Nhựa kỹ thuật chống cháy chịu nhiệt";
  }
  if (material) {
    rows.push({
      label: "Chất liệu thân vỏ",
      value: material,
    });
  }

  // 11. Lưu lượng thổi / Kích thước cánh quạt / Bảo hành (cho máy thổi khí, báo cháy)
  const airflowVal = findKv(kvList, /lưu lượng/i);
  if (airflowVal) {
    rows.push({ label: "Lưu lượng thổi", value: airflowVal });
  }
  const bladeVal = findKv(kvList, /cánh quạt/i);
  if (bladeVal) {
    rows.push({ label: "Kích thước cánh quạt", value: bladeVal });
  }
  const warrantyVal = findKv(kvList, /bảo hành/i);
  if (warrantyVal) {
    rows.push({ label: "Bảo hành", value: warrantyVal });
  }

  // 12. Trọng lượng tịnh / Trọng lượng cả kiện
  const netWeightRaw = findKv(kvList, /^trọng lượng/i);
  const netWeightNorm = netWeightRaw ? normalizeUnitSpacing(netWeightRaw) : "";
  const specWeightNorm = specWeight ? normalizeUnitSpacing(specWeight) : "";
  const netNum = parseNum(netWeightNorm);
  const specNum = parseNum(specWeightNorm);

  if (netWeightNorm && specWeightNorm && netNum !== null && specNum !== null && netNum !== specNum) {
    rows.push({
      label: "Trọng lượng tịnh (Net Weight)",
      value: `${netWeightNorm} (Trọng lượng cả kiện: ${specWeightNorm})`,
    });
  } else if (netWeightNorm || specWeightNorm) {
    rows.push({
      label: "Trọng lượng",
      value: netWeightNorm || specWeightNorm,
    });
  }

  // 13. Kích thước đóng gói
  const dimL = getRawSpec(/chiều dài/i);
  const dimW = getRawSpec(/chiều rộng/i);
  const dimH = getRawSpec(/chiều cao/i);
  const descDimVal = findKv(kvList, /^kích thước/i);
  const hasPackingLabel = kvList.some((item) => /kích thước đóng gói/i.test(item.key));

  if (descDimVal) {
    rows.push({
      label: hasPackingLabel || (dimL && dimW && dimH) ? "Kích thước đóng gói" : "Kích thước",
      value: normalizeDimensions(descDimVal),
    });
  } else if (dimL && dimW && dimH) {
    const cleanNum = (s) => s.replace(/\s*(cm|mm|m)\s*$/i, "").trim();
    rows.push({
      label: "Kích thước đóng gói",
      value: `${cleanNum(dimL)} x ${cleanNum(dimW)} x ${cleanNum(dimH)} cm`,
    });
  } else {
    // Fallback giữ nguyên các kích thước lẻ nếu thiếu 1 chiều
    if (dimL) rows.push({ label: "Chiều dài", value: dimL });
    if (dimW) rows.push({ label: "Chiều rộng", value: dimW });
    if (dimH) rows.push({ label: "Chiều cao", value: dimH });
  }

  // 14. Bổ sung các thông số còn lại từ API specifications (nếu có thông số tùy biến)
  rawSpecs.forEach((spec) => {
    const keyLower = spec.label.toLowerCase();
    if (!usedSpecLabels.has(keyLower)) {
      rows.push({ label: spec.label, value: spec.value });
    }
  });

  return rows;
}
