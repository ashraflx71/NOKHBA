"use strict";

/* ==================================================
   NOKHBA | نخبة
   PREMIUM PRODUCTS DISPLAY ENGINE
   VERSION 5.8
   AMAZON TAG: ashrafdealseg-21
   ================================================== */

(() => {

  const CONFIG = {
    version: "5.8",
    amazonTag: String(
      window.NOKHBA_AFFILIATE_TAG || "ashrafdealseg-21"
    ).trim()
  };

  const $ = id => document.getElementById(id);

  const productsGrid = $("products");
  const searchInput = $("productSearch");
  const categoryFilter = $("categoryFilter");
  const storeFilter = $("storeFilter");
  const resultCount = $("resultCount");
  const emptyMessage = $("emptyMessage");
  const resetButton = $("resetFilters");

  if (!productsGrid) {
    console.error("NOKHBA: Products container not found.");
    return;
  }

  /* CATEGORY NAMES */

  const categoryNames = {
    electronics: "الإلكترونيات",
    home: "المنزل والمطبخ",
    fashion: "الأزياء",
    featured: "اختيارات مميزة",
    cars: "مستلزمات السيارات",
    daily: "احتياجات يومية",
    gaming: "الألعاب وملحقاتها"
  };

  /* STORE NAMES */

  const storeNames = {
    amazon: "Amazon Egypt",
    noon: "Noon Egypt",
    jumia: "Jumia Egypt"
  };

  /* SECURITY */

  function escapeHTML(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
      })[char]
    );
  }

  function safeURL(value) {

    if (
      typeof value !== "string" ||
      !value.trim()
    ) {
      return "";
    }

    try {
      const url = new URL(value.trim());

      if (
        url.protocol !== "https:" ||
        url.username ||
        url.password
      ) {
        return "";
      }

      return url.href;

    } catch {
      return "";
    }
  }

  /* STORE NORMALIZATION */

  function normalizeStore(store) {

    const value = String(store || "")
      .toLowerCase()
      .trim();

    if (
      value.includes("amazon") ||
      value.includes("أمازون")
    ) return "amazon";

    if (
      value.includes("noon") ||
      value.includes("نون")
    ) return "noon";

    if (
      value.includes("jumia") ||
      value.includes("جوميا")
    ) return "jumia";

    return "";
  }

  /* STORE URL VALIDATION */

  function isStoreURL(value, store) {

    const url = safeURL(value);

    if (!url) return false;

    try {

      const hostname = new URL(url)
        .hostname
        .toLowerCase();

      if (store === "amazon") {
        return (
          hostname === "amazon.eg" ||
          hostname.endsWith(".amazon.eg") ||
          hostname === "amzn.eu" ||
          hostname === "amzn.to"
        );
      }

      if (store === "noon") {
        return (
          hostname === "noon.com" ||
          hostname.endsWith(".noon.com")
        );
      }

      if (store === "jumia") {
        return (
          hostname === "jumia.com.eg" ||
          hostname.endsWith(".jumia.com.eg")
        );
      }

      return false;

    } catch {
      return false;
    }
  }

  /* AMAZON AFFILIATE */

  function addAmazonTag(value) {

    if (!isStoreURL(value, "amazon")) {
      return "";
    }

    try {

      const parsed = new URL(value);

      parsed.searchParams.set(
        "tag",
        CONFIG.amazonTag
      );

      return parsed.href;

    } catch {
      return "";
    }
  }

  /* PRODUCT APPROVAL */

  function isApproved(product) {

    const status = String(
      product.status ?? ""
    )
      .toLowerCase()
      .trim();

    const approvedStatuses = [
      "approved",
      "verified",
      "active",
      "published",
      "ready"
    ];

    const rejectedStatuses = [
      "pending",
      "pending_review",
      "pending_verification",
      "pending_image",
      "rejected",
      "disabled",
      "inactive",
      "draft",
      "blocked"
    ];

    if (approvedStatuses.includes(status)) {
      return true;
    }

    if (rejectedStatuses.includes(status)) {
      return false;
    }

    // Fail closed: records without an explicit approval status stay hidden.
    return false;
  }

  /* PRODUCT DATABASE */

  function getProductSources() {

    return [
      window.AMAZON_PRODUCTS,
      window.NOKHBA_PRODUCTS,
      window.NOKHBA_EXTRA_PRODUCTS
    ];
  }

  function getProductScore(product) {

    let score = 0;

    if (
      product.image ||
      product.imageUrl ||
      product.img ||
      product.thumbnail
    ) score += 3;

    if (product.url) score += 2;

    if (
      product.amazonUrl ||
      product.noonUrl ||
      product.jumiaUrl
    ) score += 2;

    if (product.description) score++;

    if (Number(product.price) > 0) score++;

    if (isApproved(product)) score += 3;

    return score;
  }

  function getProductIdentity(product) {

    if (product.asin) {
      return "asin:" + String(product.asin)
        .trim()
        .toLowerCase();
    }

    if (product.id) {
      return "id:" + String(product.id)
        .trim()
        .toLowerCase();
    }

    const name = String(product.name || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");

    return "name:" + name;
  }

  function getProducts() {

    const all = [];
    const usedArrays = new Set();

    getProductSources().forEach(source => {

      if (!Array.isArray(source)) return;

      if (usedArrays.has(source)) return;

      usedArrays.add(source);

      source.forEach(product => {

        if (
          product &&
          typeof product === "object" &&
          String(product.name || "").trim()
        ) {
          all.push(product);
        }

      });

    });

    const unique = new Map();

    all.forEach(product => {

      const identity = getProductIdentity(product);

      if (!identity || identity === "name:") return;

      if (!unique.has(identity)) {

        unique.set(identity, product);

        return;
      }

      const existing = unique.get(identity);

      const existingScore = getProductScore(existing);
      const newScore = getProductScore(product);

      const merged = newScore > existingScore
        ? { ...existing, ...product }
        : { ...product, ...existing };

      // الاحتفاظ بروابط المتاجر المختلفة.

      [
        "amazonUrl",
        "amazonLink",
        "amazonURL",
        "noonUrl",
        "noonLink",
        "noonURL",
        "jumiaUrl",
        "jumiaLink",
        "jumiaURL"
      ].forEach(field => {

        if (!merged[field]) {
          merged[field] =
            existing[field] || product[field] || "";
        }

      });

      unique.set(identity, merged);

    });

    return [...unique.values()];
  }

  const allProducts = getProducts();

  const products = allProducts.filter(isApproved);

  /* PRODUCT IMAGES */

  const categoryImageMarks = {
    electronics: "🎧",
    home: "🏠",
    fashion: "⌚",
    featured: "✦",
    cars: "🚗",
    daily: "🛍️",
    gaming: "🎮"
  };

  function getProductImages(product) {
    const supplied = [
      product.image,
      product.imageUrl,
      product.img,
      product.thumbnail,
      product.imageFallback,
      ...(Array.isArray(product.images) ? product.images : [])
    ];
    const candidates = supplied.map(safeURL).filter(Boolean);

    // Amazon's public ASIN image endpoint is a secondary attempt only.
    if (product.asin) {
      candidates.push(
        "https://m.media-amazon.com/images/P/" +
        encodeURIComponent(String(product.asin).trim()) +
        ".01._SCLZZZZZZZ_.jpg"
      );
    }

    return [...new Set(candidates)];
  }

  function getProductImage(product) {
    return getProductImages(product)[0] || "";
  }

  function createImageFallback(product) {
    const mark = categoryImageMarks[product.category] || "✦";
    const fallback = document.createElement("div");
    fallback.className = "product-image-fallback";
    fallback.setAttribute("role", "img");
    fallback.setAttribute("aria-label", "معاينة صورة غير متاحة للمنتج: " + String(product.name || ""));
    fallback.innerHTML =
      '<span class="product-image-fallback-icon" aria-hidden="true">' +
      mark +
      '</span><span class="product-image-fallback-label">صورة المنتج غير متاحة من المصدر حاليًا</span>';
    return fallback;
  }

  function createImage(product) {
    const images = getProductImages(product);
    const container = document.createElement("div");
    container.className = "product-image-container";

    if (!images.length) {
      container.appendChild(createImageFallback(product));
      return container.outerHTML;
    }

    const image = document.createElement("img");
    image.className = "product-image";
    image.src = images[0];
    image.alt = String(product.name || "صورة المنتج");
    image.loading = "lazy";
    image.decoding = "async";
    image.referrerPolicy = "no-referrer";
    image.dataset.imageCandidates = JSON.stringify(images);
    image.dataset.category = String(product.category || "");
    image.dataset.imageIndex = "0";
    container.appendChild(image);
    return container.outerHTML;
  }

  /* IMAGE ERROR HANDLING: TRY EVERY APPROVED SOURCE BEFORE FALLBACK */

  productsGrid.addEventListener(
    "error",
    event => {
      const target = event.target;

      if (
        !target ||
        target.tagName !== "IMG" ||
        !target.classList.contains("product-image")
      ) return;

      let candidates = [];
      try {
        candidates = JSON.parse(target.dataset.imageCandidates || "[]");
      } catch {
        candidates = [];
      }

      const nextIndex = Number(target.dataset.imageIndex || 0) + 1;
      if (nextIndex < candidates.length) {
        target.dataset.imageIndex = String(nextIndex);
        target.src = candidates[nextIndex];
        return;
      }

      console.warn("NOKHBA: All product image sources failed:", target.alt);
      const container = target.closest(".product-image-container");
      if (container) {
        const product = {
          name: target.alt,
          category: target.dataset.category || ""
        };
        container.replaceChildren(createImageFallback(product));
      }
      updateVisibleCount();
    },
    true
  );

  /* DIRECT STORE LINKS */

  function getDirectLink(product, store) {

    const fields = {

      amazon: [
        product.amazonUrl,
        product.amazonLink,
        product.amazonURL
      ],

      noon: [
        product.noonUrl,
        product.noonLink,
        product.noonURL
      ],

      jumia: [
        product.jumiaUrl,
        product.jumiaLink,
        product.jumiaURL
      ]

    };

    for (const candidate of fields[store] || []) {

      if (!isStoreURL(candidate, store)) {
        continue;
      }

      if (store === "amazon") {
        return addAmazonTag(candidate);
      }

      return safeURL(candidate);
    }

    const mainURL = safeURL(product.url);

    if (
      mainURL &&
      normalizeStore(product.store) === store &&
      isStoreURL(mainURL, store)
    ) {

      return store === "amazon"
        ? addAmazonTag(mainURL)
        : mainURL;

    }

    return "";
  }

  /* AVAILABLE STORES */

  function getAvailableStores(product) {

    return ["amazon", "noon", "jumia"].filter(
      store => Boolean(getDirectLink(product, store))
    );
  }

  /* PRICE FORMATTING
     Never display an unverified or stale price.
     Data sources must provide priceCheckedAt or priceVerifiedAt
     as a parseable timestamp no older than 24 hours.
  */

  function hasFreshPriceVerification(product) {

    const checkedAt =
      product.priceCheckedAt ||
      product.priceVerifiedAt;

    if (
      typeof checkedAt !== "string" ||
      !checkedAt.trim()
    ) {
      return false;
    }

    const checkedTime = Date.parse(checkedAt);

    if (!Number.isFinite(checkedTime)) {
      return false;
    }

    const age = Date.now() - checkedTime;
    const maxAge = 24 * 60 * 60 * 1000;
    const allowedClockSkew = 5 * 60 * 1000;

    return age >= -allowedClockSkew && age <= maxAge;
  }

  function formatPrice(product) {

    if (!hasFreshPriceVerification(product)) {
      return "";
    }

    const rawPrice = product.price;

    if (
      rawPrice === null ||
      rawPrice === undefined ||
      String(rawPrice).trim() === ""
    ) {
      return "";
    }

    const price = Number(
      String(rawPrice).replace(/,/g, "")
    );

    if (
      !Number.isFinite(price) ||
      price <= 0
    ) {
      return "";
    }

    const formatted = new Intl.NumberFormat(
      "en-EG",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
      }
    ).format(price);

    return `
      <div class="product-price" dir="rtl">
        ${formatted} جنيه
      </div>
    `;
  }

  /* STORE BUTTONS */

  function createStoreButtons(product, selectedStore) {

    const available = getAvailableStores(product);

    const stores = selectedStore === "all"
      ? available
      : available.includes(selectedStore)
        ? [selectedStore]
        : [];

    return stores.map(store => {

      const url = getDirectLink(product, store);

      if (!url) return "";

      const affiliateLabel = store === "amazon"
      ? " · رابط تسويق بالعمولة"
      : "";

      return `
        <a
          class="product-button"
          href="${escapeHTML(url)}"
          target="_blank"
          rel="noopener noreferrer sponsored"
          aria-label="عرض ${escapeHTML(product.name)} في ${storeNames[store]}${affiliateLabel}"
        >
          عرض في ${storeNames[store]}${affiliateLabel}
          <span aria-hidden="true">↗</span>
        </a>
      `;

    }).join("");

  }

  /* DESCRIPTION SAFETY
     Remove embedded historical price claims from descriptions so hiding
     the dedicated price field cannot leave stale amounts visible.
  */

  function sanitizeDescription(value) {
    const sentences = String(value || "").split(/(?<=[.!؟])\s+/);
    return sentences
      .filter(sentence =>
        !/(?:السعر\s+(?:المسجل|المعروض|وقت\s+المراجعة)|[\d,]+\s*جنيه)/i.test(sentence)
      )
      .join(" ")
      .trim();
  }

  /* PRODUCT CARD */

  function createCard(product, selectedStore) {

    const buttons = createStoreButtons(
      product,
      selectedStore
    );

    if (!buttons) return "";

    const name = escapeHTML(product.name);

    const description = escapeHTML(
      sanitizeDescription(product.description) ||
      "اكتشف تفاصيل المنتج في المتجر."
    );

    const category = escapeHTML(
      categoryNames[product.category] ||
      "اختيارات نخبة"
    );

    return `
      <article class="product-card">

        ${createImage(product)}

        <div class="product-info">

          <span class="product-category">
            ${category}
          </span>

          <h3>${name}</h3>

          <p>${description}</p>

          ${formatPrice(product)}

          <div class="product-store-buttons">
            ${buttons}
          </div>

        </div>

      </article>
    `;
  }

  /* COUNTER */

  function updateVisibleCount() {

    const count = productsGrid.querySelectorAll(
      ".product-card"
    ).length;

    if (resultCount) {

      resultCount.textContent =
        `عدد المنتجات: ${count}`;

    }

    if (emptyMessage) {
      emptyMessage.hidden = count !== 0;
    }
  }

  /* SEARCH AND FILTER */

  function renderProducts() {

    const search = (
      searchInput?.value || ""
    )
      .trim()
      .toLowerCase();

    const category =
      categoryFilter?.value || "all";

    const store =
      storeFilter?.value || "all";

    const filtered = products.filter(product => {

      const searchable = [

        product.name,
        product.description,
        product.search,
        product.brand,
        product.category,
        product.store,
        product.seller

      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        searchable.includes(search);

      const matchesCategory =
        category === "all" ||
        product.category === category;

      const available = getAvailableStores(product);

      const matchesStore =
        store === "all" ||
        available.includes(store);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesStore &&
        true
      );

    });

    productsGrid.innerHTML = filtered
      .map(product =>
        createCard(product, store)
      )
      .filter(Boolean)
      .join("");

    updateVisibleCount();

    productsGrid.setAttribute(
      "aria-live",
      "polite"
    );
  }

  /* RESET FILTERS */

  resetButton?.addEventListener("click", () => {

    if (searchInput) {
      searchInput.value = "";
    }

    if (categoryFilter) {
      categoryFilter.value = "all";
    }

    if (storeFilter) {
      storeFilter.value = "all";
    }

    renderProducts();

  });

  /* EVENTS */

  searchInput?.addEventListener(
    "input",
    renderProducts
  );

  categoryFilter?.addEventListener(
    "change",
    renderProducts
  );

  storeFilter?.addEventListener(
    "change",
    renderProducts
  );

  /* CATEGORY CARDS */

  document.querySelectorAll(
    ".category-card"
  ).forEach(card => {

    card.addEventListener("click", event => {

      const category = card.dataset.category;

      if (!categoryFilter || !category) {
        return;
      }

      event.preventDefault();

      categoryFilter.value = category;

      renderProducts();

      productsGrid.scrollIntoView({
        behavior: "smooth",
        block: "start"
      });

    });

  });

  /* MOBILE MENU */

  const menuBtn = $("menuBtn");
  const mainNav = $("mainNav");

  menuBtn?.addEventListener("click", () => {

    if (!mainNav) return;

    const opened = mainNav.classList.toggle("open");

    menuBtn.setAttribute(
      "aria-expanded",
      String(opened)
    );

  });

  mainNav?.querySelectorAll("a").forEach(link => {

    link.addEventListener("click", () => {

      mainNav.classList.remove("open");

      menuBtn?.setAttribute(
        "aria-expanded",
        "false"
      );

    });

  });

  /* INITIALIZATION */

  renderProducts();

  console.log(
    `NOKHBA ${CONFIG.version}:`,
    products.length,
    "approved records;",
    productsGrid.querySelectorAll(".product-card").length,
    "visible products."
  );

})();
