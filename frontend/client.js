(function (global) {
  // Shared API client the rest of the frontend treats as the "Model" gateway.
  // Encapsulating fetch logic keeps controllers/views focused on UI concerns.

  /**
   * Lightweight REST client used across the storefront/admin apps.
   * Keeps knowledge of headers, base URL handling, and fetch ergonomics in one
   * place so controllers remain UI-focused.
   */
  class ApiClient {
    /**
     * @param {{ baseUrl?: string; appKey?: string }} [config]
     */
    constructor({ baseUrl = "http://localhost:4000", appKey = "demo-app-key" } = {}) {
      this.baseUrl = baseUrl.replace(/\/$/, "");
      this.appKey = appKey;
    }

    /**
     * Allows runtime reconfiguration (useful in demos/tests).
     * @param {{ baseUrl?: string; appKey?: string }} config
     * @returns {{ baseUrl: string; appKey: string }}
     */
    setConfig({ baseUrl, appKey }) {
      if (baseUrl) {
        this.baseUrl = baseUrl.replace(/\/$/, "");
      }
      if (appKey) {
        this.appKey = appKey;
      }
      return { baseUrl: this.baseUrl, appKey: this.appKey };
    }

    /**
     * Normalizes a relative API path into an absolute URL.
     * @param {string} path
     * @returns {string}
     */
    formatUrl(path) {
      return `${this.baseUrl}${path}`;
    }

    // All HTTP traffic funnels through this helper so headers, error handling,
    // and base URL logic live in one place.
    /**
     * Performs a fetch to the Supply API.
     * @template T
     * @param {string} path
     * @param {{ method?: string; body?: unknown; headers?: Record<string,string>; auth?: boolean }} [options]
     * @returns {Promise<T>}
     */
    async request(path, { method = "GET", body, headers = {}, auth = true } = {}) {
      const finalHeaders = {
        "Content-Type": "application/json",
        ...headers,
      };
      // TODO: Append to the headers, in `X-App-Key`, the value in this.appkey

      const response = await fetch(this.formatUrl(path), {
        method,
        headers: finalHeaders,
        body: body ? JSON.stringify(body) : undefined,
      });

      const text = await response.text();
      let payload;
      try {
        payload = text ? JSON.parse(text) : null;
      } catch (err) {
        payload = text;
      }

      if (!response.ok) {
        const errorMessage = payload && payload.error ? payload.error : "Request failed";
        throw new Error(errorMessage);
      }

      return payload;
    }

    // --- Example resource groups -------------------------------------------------
    // Each tiny wrapper below mirrors a backend route. Keeping them short makes it
    // obvious which HTTP verb + path the controller layer is using.

    // Health
    /** @returns {Promise<{ status: string }>} */
    health() {
      return this.request("/health", { auth: false });
    }

    // Users
    /** @returns {Promise<Array<any>>} */
    listUsers() {
      throw new Error("Workshop TODO: implement ApiClient.listUsers");
    }

    /**
     * @param {string} id
     * @returns {Promise<any>}
     */
    getUser(id) {
      return this.request(`/api/users/${id}`);
    }

    // Products
    /** @returns {Promise<Array<any>>} */
    listProducts() {
      throw new Error("Workshop TODO: implement ApiClient.listProducts");
    }

    /**
     * @param {string} id
     * @returns {Promise<any>}
     */
    getProduct(id) {
      return this.request(`/api/products/${id}`);
    }

    /**
     * @param {any} payload
     * @returns {Promise<any>}
     */
    createProduct(payload) {
      throw new Error("Workshop TODO: implement ApiClient.createProduct");
    }

    /**
     * @param {string} id
     * @param {any} payload
     * @returns {Promise<any>}
     */
    updateProduct(id, payload) {
      throw new Error("Workshop TODO: implement ApiClient.updateProduct");
    }

    // Carts
    /**
     * @param {string} [userId]
     * @returns {Promise<Array<any>>}
     */
    listCarts(userId) {
      throw new Error("Workshop TODO: implement ApiClient.listCarts");
    }

    /**
     * @param {string} cartId
     * @returns {Promise<any>}
     */
    getCart(cartId) {
      return this.request(`/api/carts/${cartId}`);
    }

    /**
     * @param {any} payload
     * @returns {Promise<any>}
     */
    createCart(payload) {
      throw new Error("Workshop TODO: implement ApiClient.createCart");
    }

    /**
     * @param {string} cartId
     * @param {any} payload
     * @returns {Promise<any>}
     */
    addItemToCart(cartId, payload) {
      throw new Error("Workshop TODO: implement ApiClient.addItemToCart");
    }

    /**
     * @param {string} cartId
     * @param {string} productId
     * @returns {Promise<any>}
     */
    removeItemFromCart(cartId, productId) {
      throw new Error("Workshop TODO: implement ApiClient.removeItemFromCart");
    }

    // Summary
    /** @returns {Promise<any>} */
    summary() {
      throw new Error("Workshop TODO: implement ApiClient.summary");
    }
  }

  // We expose a small factory so other scripts can do
  // `const api = SupplyApi.createClient(config)` and remain decoupled from the
  // concrete class implementation.
  global.SupplyApi = {
    ApiClient,
    createClient: (config) => new ApiClient(config || {}),
  };
})(window);
