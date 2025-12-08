(function () {
  // Storefront architecture: StoreModel talks to the SupplyApi (data), StoreView
  // renders DOM, StoreController coordinates events between them.
  const DEFAULT_CONFIG = { baseUrl: "http://localhost:4000", appKey: "demo-app-key" };
  const api = SupplyApi.createClient(DEFAULT_CONFIG);

  /** Model that encapsulates remote data and derived UI state. */
  class StoreModel {
    constructor(apiClient) {
      // The Model is the single source of truth for remote + derived state.
      this.api = apiClient;
      this.state = {
        users: [],
        products: [],
        cart: null,
        currentUser: null,
      };
    }

    /** @returns {Promise<Array<any>>} */
    async fetchUsers() {
      // REST call: delegates to the API client so controllers/views never touch
      // fetch directly.
      this.state.users = await this.api.listUsers();
      return this.state.users;
    }

    /** @returns {Promise<Array<any>>} */
    async fetchProducts() {
      this.state.products = await this.api.listProducts();
      return this.state.products;
    }

    /**
     * @param {string} userId
     * @returns {any}
     */
    setCurrentUser(userId) {
      const selected = this.state.users.find((user) => user.id === userId) || null;
      this.state.currentUser = selected;
      this.state.cart = null;
      return selected;
    }

    /** @returns {Promise<any>} */
    async fetchCartForCurrentUser() {
      if (!this.state.currentUser) return null;
      const carts = await this.api.listCarts(this.state.currentUser.id);
      this.state.cart = carts[0] || null;
      return this.state.cart;
    }

    /**
     * Ensures there is an active cart (creating one if needed).
     * @returns {Promise<any>}
     */
    async ensureCart() {
      if (!this.state.currentUser) {
        throw new Error("Select a customer first");
      }
      if (!this.state.cart) {
        // API call demonstrates POSTing JSON via the shared client.
        this.state.cart = await this.api.createCart({ userId: this.state.currentUser.id, items: [] });
      }
      return this.state.cart;
    }

    /** @returns {Promise<any>} */
    async createFreshCart() {
      if (!this.state.currentUser) {
        throw new Error("Select a customer first");
      }
      this.state.cart = await this.api.createCart({ userId: this.state.currentUser.id, items: [] });
      return this.state.cart;
    }

    /**
     * Adds a product to the active cart, creating the cart if absent.
     * @param {string} productId
     * @param {number} [quantity]
     * @returns {Promise<any>}
     */
    async addProductToCart(productId, quantity = 1) {
      await this.ensureCart();
      this.state.cart = await this.api.addItemToCart(this.state.cart.id, {
        productId,
        quantity,
      });
      return this.state.cart;
    }

    /**
     * Removes a line item from the cart.
     * @param {string} productId
     * @returns {Promise<any>}
     */
    async removeItem(productId) {
      if (!this.state.cart) return null;
      this.state.cart = await this.api.removeItemFromCart(this.state.cart.id, productId);
      return this.state.cart;
    }
  }

  /** View abstraction responsible for DOM updates. */
  class StoreView {
    constructor() {
      // Similar to AdminView: keep querySelectors centralized for clarity.
      this.dom = {
        themeToggle: document.getElementById("theme-toggle"),
        userList: document.getElementById("user-list"),
        productList: document.getElementById("product-list"),
        cartSummary: document.getElementById("cart-summary"),
        cartEmpty: document.getElementById("cart-empty"),
        cartItems: document.getElementById("cart-items"),
        cartTotal: document.getElementById("cart-total"),
        cartIdChip: document.getElementById("cart-id-chip"),
        cartUpdatedChip: document.getElementById("cart-updated-chip"),
        currentUserName: document.getElementById("current-user-name"),
        createCartButton: document.getElementById("create-cart"),
        refreshCartButton: document.getElementById("refresh-cart"),
      };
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

    updateThemeLabel(theme) {
      if (this.dom.themeToggle) {
        this.dom.themeToggle.textContent = theme === "dark" ? "Light mode" : "Dark mode";
      }
    }

    /**
     * @param {Array<any>} users
     * @param {string} [activeUserId]
     */
    renderUsers(users, activeUserId) {
      // View methods accept plain data objects and translate them into DOM.
      this.dom.userList.innerHTML = "";
      users.forEach((user) => {
        const card = document.createElement("article");
        card.className = "card";
        card.innerHTML = `
          <h3>${user.name}</h3>
          <small>${user.email}</small>
          <div class="chip-list">
            <span class="chip">${user.tier} plan</span>
          </div>
          <div class="card-actions">
            <button type="button" data-user-select="${user.id}" ${user.id === activeUserId ? "disabled" : ""}>
              ${user.id === activeUserId ? "Active customer" : "Use this profile"}
            </button>
          </div>
        `;
        this.dom.userList.appendChild(card);
      });
    }

    /**
     * @param {Array<any>} products
     */
    renderProducts(products) {
      this.dom.productList.innerHTML = "";
      products.forEach((product, index) => {
        const card = document.createElement("article");
        card.className = "card product-card";
        const imageUrl = `https://source.unsplash.com/collection/94734566/300x20${index}?sig=${index}`;
        card.innerHTML = `
          <img src="${imageUrl}" alt="${product.name}" loading="lazy" />
          <h3>${product.name}</h3>
          <small>${product.category}</small>
          <p>${product.description || ""}</p>
          <strong>$${product.price}</strong>
          <div class="card-actions">
            <button type="button" data-add-product="${product.id}">Add to cart</button>
          </div>
        `;
        this.dom.productList.appendChild(card);
      });
    }

    /**
     * @param {any} cart
     * @param {any} user
     */
    renderCart(cart, user) {
      if (!user) {
        this.dom.cartSummary.hidden = true;
        this.dom.cartEmpty.hidden = false;
        this.dom.cartItems.innerHTML = "";
        this.dom.cartTotal.textContent = "";
        this.dom.cartIdChip.textContent = "";
        this.dom.cartUpdatedChip.textContent = "";
        return;
      }
      this.dom.cartEmpty.hidden = true;
      this.dom.cartSummary.hidden = false;
      this.dom.currentUserName.textContent = user.name;
      if (cart) {
        this.dom.cartIdChip.textContent = cart.id;
        this.dom.cartUpdatedChip.textContent = new Date(cart.updatedAt).toLocaleString();
        this.dom.cartItems.innerHTML = "";
        let total = 0;
        cart.items.forEach((item) => {
          const container = document.createElement("div");
          container.className = "cart-item";
          const lineTotal = item.lineTotal || 0;
          total += lineTotal;
          container.innerHTML = `
            <div>
              <strong>${item.product?.name || item.productId}</strong>
              <div class="status-pill">Qty ${item.quantity}</div>
            </div>
            <div class="card-actions">
              <span>$${lineTotal.toFixed(2)}</span>
              <button type="button" class="secondary" data-remove-item="${item.productId}">Remove</button>
            </div>
          `;
          this.dom.cartItems.appendChild(container);
        });
        this.dom.cartTotal.textContent = cart.items.length
          ? `Items: ${cart.items.length} · Total $${total.toFixed(2)}`
          : "Cart is empty";
      } else {
        this.dom.cartItems.innerHTML = "";
        this.dom.cartTotal.textContent = "No cart yet";
        this.dom.cartIdChip.textContent = "No ID";
        this.dom.cartUpdatedChip.textContent = "–";
      }
    }

    /**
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
        // Toastify is vanilla-JS friendly, so the view simply feeds it props and
        // lets the library handle animations/styling.
        Toastify({ text: message, duration: 2000, gravity: "top", style: { background: colors[type] || colors.info } }).showToast();
      }
    }
  }

  /** Controller that coordinates events between the model and view. */
  class StoreController {
    constructor(model, view) {
      // Controllers glue user events to model operations and ask the view to
      // re-render when state changes.
      this.model = model;
      this.view = view;
      this.bindEvents();
      this.bootstrap();
    }

    /** Subscribes to all relevant DOM events. */
    bindEvents() {
      this.view.dom.themeToggle.addEventListener("click", () => this.view.toggleTheme());
      this.view.dom.createCartButton.addEventListener("click", () => this.createCart());
      this.view.dom.refreshCartButton.addEventListener("click", () => this.refreshCart());

      this.view.dom.userList.addEventListener("click", (event) => {
        const button = event.target.closest("[data-user-select]");
        if (button) {
          this.handleUserSelect(button.dataset.userSelect);
        }
      });

      this.view.dom.productList.addEventListener("click", (event) => {
        const button = event.target.closest("[data-add-product]");
        if (button) {
          this.handleAddProduct(button.dataset.addProduct);
        }
      });

      this.view.dom.cartItems.addEventListener("click", (event) => {
        const button = event.target.closest("[data-remove-item]");
        if (button) {
          this.handleRemoveItem(button.dataset.removeItem);
        }
      });
    }

    /** Initial data load for users/products. */
    async bootstrap() {
      try {
        await Promise.all([this.loadUsers(), this.loadProducts()]);
      } catch (err) {
        this.view.toast(err.message, "error");
      }
    }

    /** Pulls users from the API and refreshes the user list. */
    async loadUsers() {
      const users = await this.model.fetchUsers();
      this.view.renderUsers(users, this.model.state.currentUser?.id);
    }

    /** Pulls products from the API and re-renders the catalog. */
    async loadProducts() {
      const products = await this.model.fetchProducts();
      this.view.renderProducts(products);
    }

    /**
     * Handles clicking on a customer card.
     * @param {string} userId
     */
    async handleUserSelect(userId) {
      this.model.setCurrentUser(userId);
      this.view.renderUsers(this.model.state.users, userId);
      await this.refreshCart();
      this.view.toast("Customer switched", "info");
    }

    /** Reloads the cart for the active customer (if any). */
    async refreshCart() {
      if (!this.model.state.currentUser) {
        this.view.renderCart(null, null);
        return;
      }
      await this.model.fetchCartForCurrentUser();
      this.view.renderCart(this.model.state.cart, this.model.state.currentUser);
    }

    /** Creates a brand new cart and reflects it on screen. */
    async createCart() {
      try {
        await this.model.createFreshCart();
        this.view.renderCart(this.model.state.cart, this.model.state.currentUser);
        this.view.toast("Fresh cart created", "success");
      } catch (err) {
        this.view.toast(err.message, "error");
      }
    }

    /**
     * Adds a product to the current cart.
     * @param {string} productId
     */
    async handleAddProduct(productId) {
      if (!this.model.state.currentUser) {
        this.view.toast("Select a customer first", "error");
        return;
      }
      try {
        await this.model.addProductToCart(productId, 1);
        this.view.renderCart(this.model.state.cart, this.model.state.currentUser);
        this.view.toast("Product added to cart", "success");
      } catch (err) {
        this.view.toast(err.message, "error");
      }
    }

    /**
     * Removes an item from the current cart.
     * @param {string} productId
     */
    async handleRemoveItem(productId) {
      try {
        await this.model.removeItem(productId);
        this.view.renderCart(this.model.state.cart, this.model.state.currentUser);
        this.view.toast("Item removed", "info");
      } catch (err) {
        this.view.toast(err.message, "error");
      }
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    const model = new StoreModel(api);
    const view = new StoreView();
    new StoreController(model, view);
  });
})();
