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
      // Implementation intentionally removed for the workshop walkthrough.
      this.dom.productsTable.innerHTML = "<p>TODO: renderProducts implementation</p>";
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
      throw new Error("Workshop TODO: implement AdminController.loadProducts");
    }

    /** Loads KPI summary + chart data from the backend. */
    async loadSummary() {
      throw new Error("Workshop TODO: implement AdminController.loadSummary");
    }

    /** Builds payload from the form and posts it to the API. */
    async createProduct() {
      throw new Error("Workshop TODO: implement AdminController.createProduct");
    }

    /**
     * Applies inline edits to a product.
     * @param {string} id
     * @param {FormData} formData
     */
    async updateProduct(id, formData) {
      throw new Error("Workshop TODO: implement AdminController.updateProduct");
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const view = new AdminView();
    new AdminController(view, api);
  });
})();
