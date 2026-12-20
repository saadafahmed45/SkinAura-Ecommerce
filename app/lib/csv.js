/**
 * Client-side CSV utilities for SkinAura Admin Product Export & Bulk Import.
 */

export const PRODUCT_CSV_HEADERS = [
  "name",
  "brand",
  "category",
  "subcategory",
  "slug",
  "price",
  "discountPrice",
  "discount",
  "stock",
  "size",
  "skinType",
  "ingredients",
  "tags",
  "keyBenefits",
  "images",
  "rating",
  "reviewCount",
  "isFeatured",
  "isTopSelling",
  "shortDescription",
  "description",
];

const HEADER_ALIASES = {
  id: "legacyId",
  legacyid: "legacyId",
  name: "name",
  title: "name",
  productname: "name",
  producttitle: "name",
  brand: "brand",
  category: "category",
  subcategory: "subcategory",
  slug: "slug",
  price: "price",
  discountprice: "discountPrice",
  saleprice: "discountPrice",
  discount: "discount",
  discountpercent: "discount",
  stock: "stock",
  qty: "stock",
  quantity: "stock",
  size: "size",
  skintype: "skinType",
  skintypes: "skinType",
  ingredients: "ingredients",
  tags: "tags",
  keybenefits: "keyBenefits",
  benefits: "keyBenefits",
  rating: "rating",
  reviewcount: "reviewCount",
  reviews: "reviewCount",
  isfeatured: "isFeatured",
  featured: "isFeatured",
  istopselling: "isTopSelling",
  topselling: "isTopSelling",
  images: "images",
  image: "images",
  imageurl: "images",
  shortdescription: "shortDescription",
  summary: "shortDescription",
  description: "description",
};

const FORMULA_PREFIX_RE = /^[=+\-@\t\r]/;

export const escapeCsvCell = (value) => {
  if (value === null || value === undefined) return "";
  let str = Array.isArray(value)
    ? value.filter((v) => v !== null && v !== undefined && String(v).trim() !== "").join(" | ")
    : String(value);

  if (typeof value !== "number" && FORMULA_PREFIX_RE.test(str) && isNaN(Number(str))) {
    str = `'${str}`;
  }

  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const productsToCsv = (products = []) => {
  const headerLine = PRODUCT_CSV_HEADERS.map(escapeCsvCell).join(",");
  const lines = products.map((product) =>
    PRODUCT_CSV_HEADERS.map((key) => escapeCsvCell(product?.[key])).join(",")
  );
  return `\uFEFF${[headerLine, ...lines].join("\r\n")}`;
};

export const buildSampleProductsCsv = () => {
  const sampleRows = [
    {
      name: "SkinAura Rosehip Radiance Serum",
      brand: "SkinAura",
      category: "Serum",
      subcategory: "Brightening",
      slug: "skinaura-rosehip-radiance-serum",
      price: 38.0,
      discountPrice: 32.3,
      discount: 15,
      stock: 45,
      size: "30ml",
      skinType: ["Dry", "Normal", "Sensitive"],
      ingredients: ["Rosehip Oil", "Niacinamide", "Vitamin C"],
      tags: ["brightening", "radiance", "botanical"],
      keyBenefits: ["Boosts luminous skin glow", "Restores moisture barrier"],
      images: [
        "https://images.pexels.com/photos/4041392/pexels-photo-4041392.jpeg?auto=compress&cs=tinysrgb&w=800",
      ],
      rating: 4.9,
      reviewCount: 28,
      isFeatured: true,
      isTopSelling: true,
      shortDescription: "Cold-pressed rosehip & vitamin C serum for natural glow.",
      description:
        "A lightweight botanical elixir formulated to brighten dullness and deeply nourish skin.",
    },
    {
      name: "SkinAura Ceramide Cloud Moisturizer",
      brand: "SkinAura",
      category: "Cream",
      subcategory: "Moisturizer",
      slug: "skinaura-ceramide-cloud-moisturizer",
      price: 29.5,
      discountPrice: 0,
      discount: 0,
      stock: 60,
      size: "50ml",
      skinType: ["All skin types", "Sensitive"],
      ingredients: ["Ceramides", "Hyaluronic Acid", "Squalane"],
      tags: ["hydrating", "winter", "barrier"],
      keyBenefits: ["24-hour barrier hydration", "Calms redness and dryness"],
      images: [
        "https://images.pexels.com/photos/3736397/pexels-photo-3736397.jpeg?auto=compress&cs=tinysrgb&w=800",
      ],
      rating: 4.8,
      reviewCount: 15,
      isFeatured: true,
      isTopSelling: false,
      shortDescription: "Velvety ceramide barrier cream for soft, resilient skin.",
      description:
        "Delivers long-lasting hydration without clogging pores, ideal for AM and PM rituals.",
    },
  ];
  return productsToCsv(sampleRows);
};

export const downloadCsvFile = (csvText, filename) => {
  const blob = new Blob([csvText], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.setAttribute("download", filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const parseCsvMatrix = (text) => {
  if (!text || typeof text !== "string") return [];
  const clean = text.replace(/^\uFEFF/, "");
  const rows = [];
  let currentRow = [];
  let currentCell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentCell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentCell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(currentCell);
      currentCell = "";
    } else if (ch === "\r" && next === "\n") {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = "";
      i++;
    } else if (ch === "\n" || ch === "\r") {
      currentRow.push(currentCell);
      rows.push(currentRow);
      currentRow = [];
      currentCell = "";
    } else {
      currentCell += ch;
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell);
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.trim() !== ""));
};

const normalizeHeaderKey = (header) => {
  const normalized = String(header || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  return HEADER_ALIASES[normalized] || String(header || "").trim();
};

export const parseCsvObjects = (csvText) => {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length < 2) {
    return {
      headers: matrix[0] ? matrix[0].map(normalizeHeaderKey) : [],
      rows: [],
    };
  }

  const headers = matrix[0].map(normalizeHeaderKey);
  const rows = matrix.slice(1).map((cells) => {
    const obj = {};
    headers.forEach((key, idx) => {
      if (key) {
        obj[key] = (cells[idx] ?? "").trim();
      }
    });
    return obj;
  });

  return { headers, rows };
};

const parsePricePreview = (val) => {
  if (val === undefined || val === null || val === "") return null;
  const cleaned = String(val)
    .trim()
    .replace(/^(?:৳|\$|rs\.?)\s*/i, "")
    .replace(/,/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : NaN;
};

export const validateProductRowPreview = (rawRow, rowNumber) => {
  const name = String(rawRow?.name || "").trim();
  const category = String(rawRow?.category || "").trim();
  const brand = String(rawRow?.brand || "").trim() || "SkinAura";
  const price = parsePricePreview(rawRow?.price);
  const stock = rawRow?.stock === "" || rawRow?.stock === undefined ? 0 : Number(rawRow.stock);

  const errors = [];
  if (!name) errors.push("Missing name");
  if (!category) errors.push("Missing category");
  if (price === null || Number.isNaN(price) || price < 0) errors.push("Invalid price");
  if (Number.isNaN(stock) || stock < 0) errors.push("Invalid stock");

  return {
    rowNumber,
    name: name || "(Unnamed)",
    brand,
    category: category || "—",
    slug: String(rawRow?.slug || "").trim(),
    price: price !== null && !Number.isNaN(price) ? price : null,
    stock: !Number.isNaN(stock) ? Math.floor(stock) : 0,
    valid: errors.length === 0,
    error: errors.join(", "),
    raw: rawRow,
  };
};
