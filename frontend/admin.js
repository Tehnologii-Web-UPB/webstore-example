(function () {
  // MVC primer: this file contains the View (DOM rendering + widgets) and
  // Controller (wiring UI events to API calls). SupplyApi (see client.js)
  // acts as our Model/data gateway for admin-only endpoints.
  const DEFAULT_CONFIG = { baseUrl: "http://localhost:4000", appKey: "demo-app-key" };
  const api = SupplyApi.createClient(DEFAULT_CONFIG);

  /** View responsible for all DOM mutations in the admin console. */
  class AdminView {
    /** Caches DOM nodes and boots up shared UI state (like theming). */
    constructor() {
      // Cache all DOM nodes once so rendering methods can stay focused on
      // describing UI updates rather than repeatedly querying the document.
      this.dom = {
        themeToggle: document.getElementById("theme-toggle"),
        createProductForm: document.getElementById("create-product-form"),
        productName: document.getElementById("product-name"),
        productPrice: document.getElementById("product-price"),
        productCategory: document.getElementById("product-category"),
        productDescription: document.getElementById("product-description"),
        reloadProducts: document.getElementById("reload-products"),
        productsTable: document.getElementById("products-table"),
        summaryStats: document.getElementById("summary-stats"),
        summaryChart: document.getElementById("admin-chart"),
      };
      this.chart = null;
      this.initTheme();
    }

    initTheme() {
      const saved = localStorage.getItem("mystore-theme") || "light";
      document.body.setAttribute("data-theme", saved);
      this.updateThemeLabel(saved);
    }

    toggleTheme() {
      const next = document.body.getAttribute("data-theme") === "dark" ? "light" : "dark";
      document.body.setAttribute("data-theme", next);
      localStorage.setItem("mystore-theme", next);
      this.updateThemeLabel(next);
    }

    /**
     * Updates the toggle button to reflect the active theme.
     * @param {"light"|"dark"} theme
     */
    updateThemeLabel(theme) {
      if (this.dom.themeToggle) {
        this.dom.themeToggle.textContent = theme === "dark" ? "Light mode" : "Dark mode";
      }
    }

    /**
     * Renders editable product cards.
     * @param {Array<any>} products
     */
    renderProducts(products) {
      this.dom.productsTable.innerHTML = "";
      if (!products.length) {
        this.dom.productsTable.innerHTML = "<p>No products available.</p>";
        return;
      }
      products.forEach((product) => {
        const card = document.createElement("div");
        card.className = "card";
        card.innerHTML = `
          <h3>${product.name}</h3>
          <small>${product.id}</small>
          <form class="inline-form" data-product-form="${product.id}">
            <input type="number" step="0.01" min="0" name="price" value="${product.price}" required />
            <input type="text" name="category" value="${product.category}" placeholder="Category" />
            <input type="text" name="name" value="${product.name}" placeholder="Name" />
            <textarea name="description" placeholder="Description">${product.description || ""}</textarea>
            <button type="submit">Save</button>
          </form>
        `;
        this.dom.productsTable.appendChild(card);
      });
    }

    /** Lazily instantiates the Chart.js instance so summary rendering can reuse it. */
    ensureChart() {
      if (this.chart || !this.dom.summaryChart) return;
      // Chart.js is loaded via CDN in admin.html. Instantiating it lazily keeps
      // the View decoupled from the Controller: as soon as summary data exists
      // we let the library take over canvas drawing.
      this.chart = new Chart(this.dom.summaryChart, {
        type: "bar",
        data: {
          labels: [],
          datasets: [
            {
              label: "Units sold",
              data: [],
              backgroundColor: ["#60a5fa", "#c084fc", "#f97316", "#f471b5"],
              borderRadius: 8,
            },
          ],
        },
        options: {
          responsive: true,
          plugins: { legend: { display: false } },
          scales: { y: { beginAtZero: true } },
        },
      });
    }

    /**
     * Updates both the chart and supporting stats table.
     * @param {{ productTotals: Array<any>; totals?: { cartCount?: number; revenue?: number } }} summary
     */
    renderSummary(summary) {
      if (!summary) {
        this.dom.summaryStats.innerHTML = "";
        return;
      }
      this.ensureChart();
      if (this.chart) {
        this.chart.data.labels = summary.productTotals.map((item) => item.name);
        this.chart.data.datasets[0].data = summary.productTotals.map((item) => item.totalQuantity);
        this.chart.update();
      }
      const cartCount = summary.totals?.cartCount ?? 0;
      const revenue = summary.totals?.revenue ?? 0;
      const rows = summary.productTotals
        .map((item) => `<tr><td>${item.name}</td><td>${item.totalQuantity}</td></tr>`)
        .join("");
      this.dom.summaryStats.innerHTML = `
        <div class="chip-list">
          <span class="chip">Carts: ${cartCount}</span>
          <span class="chip">Revenue: $${revenue.toFixed(2)}</span>
        </div>
        <table class="table" style="margin-top:1rem;">
          <thead><tr><th>Product</th><th>Units sold</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
      `;
    }

    /**
     * Lightweight wrapper over Toastify to keep notifications consistent.
     * @param {string} message
     * @param {"info"|"success"|"error"} [type]
     */
    toast(message, type = "info") {
      const colors = {
        info: "linear-gradient(120deg, #2563eb, #7c3aed)",
        success: "linear-gradient(120deg, #22c55e, #16a34a)",
        error: "linear-gradient(120deg, #ef4444, #b91c1c)",
      };
      if (window.Toastify) {
        // Toastify is another CDN script; we only rely on its global if it
        // exists so the View remains defensive and testable.
        Toastify({ text: message, duration: 2000, gravity: "top", style: { background: colors[type] || colors.info } }).showToast();
      }
    }
  }

  /** Controller that wires AdminView interactions to the Supply API. */
  class AdminController {
    constructor(view, apiClient) {
      // Controllers react to user intent, call the Model (API client), and then
      // notify the View to refresh portions of the DOM.
      this.view = view;
      this.api = apiClient;
      this.bindEvents();
      this.bootstrap();
    }

    /** Sets up DOM listeners for theme toggling, CRUD forms, etc. */
    bindEvents() {
      this.view.dom.themeToggle.addEventListener("click", () => this.view.toggleTheme());
      this.view.dom.createProductForm.addEventListener("submit", (event) => {
        event.preventDefault();
        this.createProduct();
      });
      this.view.dom.reloadProducts.addEventListener("click", () => this.loadProducts());
      this.view.dom.productsTable.addEventListener("submit", (event) => {
        const form = event.target.closest("[data-product-form]");
        if (!form) return;
        event.preventDefault();
        this.updateProduct(form.dataset.productForm, new FormData(form));
      });
    }

    /** Initial load for catalog + summary panels. */
    async bootstrap() {
      try {
        await Promise.all([this.loadProducts(), this.loadSummary()]);
      } catch (err) {
        this.view.toast(err.message, "error");
      }
    }

    /** Fetches products then hands them to the view. */
    async loadProducts() {
      // Reads product list via REST. All fetch details live in client.js so the
      // controller simply awaits business data.
      const products = await this.api.listProducts();
      this.view.renderProducts(products);
    }

    /** Loads KPI summary + chart data from the backend. */
    async loadSummary() {
      // Summary drives the insights card + chart. Again, the API call is a thin
      // wrapper so the controller focuses on orchestration.
      const summary = await this.api.summary();
      this.view.renderSummary(summary);
    }

    /** Builds payload from the form and posts it to the API. */
    async createProduct() {
      const payload = {
        name: this.view.dom.productName.value.trim(),
        price: Number(this.view.dom.productPrice.value),
        category: this.view.dom.productCategory.value.trim() || "misc",
        description: this.view.dom.productDescription.value.trim(),
      };
      try {
        await this.api.createProduct(payload);
        this.view.toast("Product added", "success");
        this.view.dom.createProductForm.reset();
        await Promise.all([this.loadProducts(), this.loadSummary()]);
      } catch (err) {
        this.view.toast(err.message, "error");
      }
    }

    /**
     * Applies inline edits to a product.
     * @param {string} id
     * @param {FormData} formData
     */
    async updateProduct(id, formData) {
      const payload = {};
      const priceValue = formData.get("price");
      if (priceValue) {
        payload.price = Number(priceValue);
      }
      const categoryValue = formData.get("category");
      if (categoryValue) {
        payload.category = categoryValue.trim();
      }
      const nameValue = formData.get("name");
      if (nameValue) {
        payload.name = nameValue.trim();
      }
      const descValue = formData.get("description");
      if (typeof descValue === "string") {
        payload.description = descValue.trim();
      }
      try {
        await this.api.updateProduct(id, payload);
        this.view.toast("Product updated", "success");
        await Promise.all([this.loadProducts(), this.loadSummary()]);
      } catch (err) {
        this.view.toast(err.message, "error");
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const view = new AdminView();
    new AdminController(view, api);
  });
})();
