"use strict";

const express = require("express");
const cors = require("cors");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 4000;
const APP_KEY = process.env.APP_KEY || "demo-app-key";

app.use(cors());
app.use(express.json());

const users = [
  {
    id: "user_alex",
    name: "Alex Walker",
    email: "alex@example.com",
    tier: "pro",
    favoriteProductIds: ["prod_canvas", "prod_markers"],
  },
  {
    id: "user_bianca",
    name: "Bianca Flores",
    email: "bianca@example.com",
    tier: "starter",
    favoriteProductIds: ["prod_canvas"],
  },
  {
    id: "user_carlo",
    name: "Carlo Ruiz",
    email: "carlo@example.com",
    tier: "team",
    favoriteProductIds: ["prod_markers", "prod_lights"],
  },
];

const products = [
  {
    id: "prod_canvas",
    name: "Digital Canvas Subscription",
    price: 59,
    category: "software",
    description: "Collaborative whiteboard seats for the whole team.",
  },
  {
    id: "prod_markers",
    name: "Smart Marker Pack",
    price: 24,
    category: "hardware",
    description: "Four rechargeable markers that digitize any drawing.",
  },
  {
    id: "prod_lights",
    name: "Collaboration Light Kit",
    price: 99,
    category: "hardware",
    description: "Ambient lighting that reacts to meeting activity.",
  },
];

const carts = [
  {
    id: "cart_seed_1",
    userId: "user_alex",
    status: "open",
    items: [
      { productId: "prod_canvas", quantity: 1 },
      { productId: "prod_markers", quantity: 2 },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

const requireAppKey = (req, res, next) => {
  const providedKey = req.header("x-app-key") || req.query.app_key;
  if (providedKey !== APP_KEY) {
    return res.status(401).json({
      error: "Invalid or missing X-App-Key header. Use the demo key.",
    });
  }
  next();
};

const attachCartTotals = (cart) => {
  const itemsWithDetails = cart.items.map((item) => {
    const product = products.find((p) => p.id === item.productId);
    return {
      ...item,
      product,
      lineTotal: product ? product.price * item.quantity : 0,
    };
  });
  const cartTotal = itemsWithDetails.reduce((sum, item) => sum + item.lineTotal, 0);
  return { ...cart, items: itemsWithDetails, cartTotal };
};

const slugify = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

app.get("/health", (_req, res) => {
  res.json({ ok: true, message: "API is running", time: Date.now() });
});

app.use(requireAppKey);

app.get("/api/users", (_req, res) => {
  res.json(users);
});

app.get("/api/users/:id", (req, res) => {
  const user = users.find((u) => u.id === req.params.id);
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  res.json(user);
});

app.get("/api/products", (_req, res) => {
  res.json(products);
});

app.get("/api/products/:id", (req, res) => {
  const product = products.find((p) => p.id === req.params.id);
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }
  res.json(product);
});

app.post("/api/products", (req, res) => {
  const { name, price, category = "misc", description = "" } = req.body || {};
  if (!name || typeof name !== "string") {
    return res.status(400).json({ error: "Name is required" });
  }
  const numericPrice = Number(price);
  if (Number.isNaN(numericPrice) || numericPrice <= 0) {
    return res.status(400).json({ error: "Price must be a positive number" });
  }

  const product = {
    id: `prod_${slugify(name)}_${crypto.randomUUID().slice(0, 4)}`,
    name,
    price: Number(numericPrice.toFixed(2)),
    category,
    description,
  };
  products.push(product);
  res.status(201).json(product);
});

app.patch("/api/products/:id", (req, res) => {
  const product = products.find((p) => p.id === req.params.id);
  if (!product) {
    return res.status(404).json({ error: "Product not found" });
  }
  const { name, price, category, description } = req.body || {};
  if (name) {
    product.name = name;
  }
  if (typeof price !== "undefined") {
    const numericPrice = Number(price);
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      return res.status(400).json({ error: "Price must be a positive number" });
    }
    product.price = Number(numericPrice.toFixed(2));
  }
  if (category) {
    product.category = category;
  }
  if (typeof description === "string") {
    product.description = description;
  }
  res.json(product);
});

app.get("/api/carts", (req, res) => {
  const { userId } = req.query;
  const filteredCarts = userId ? carts.filter((cart) => cart.userId === userId) : carts;
  res.json(filteredCarts.map(attachCartTotals));
});

app.get("/api/carts/:id", (req, res) => {
  const cart = carts.find((c) => c.id === req.params.id);
  if (!cart) {
    return res.status(404).json({ error: "Cart not found" });
  }
  res.json(attachCartTotals(cart));
});

app.post("/api/carts", (req, res) => {
  const { userId, items = [] } = req.body || {};
  const user = users.find((u) => u.id === userId);
  if (!user) {
    return res.status(400).json({ error: "User does not exist" });
  }

  const newCart = {
    id: `cart_${crypto.randomUUID().slice(0, 8)}`,
    userId,
    status: "open",
    items: items
      .filter((item) => products.some((product) => product.id === item.productId))
      .map((item) => ({
        productId: item.productId,
        quantity: Number(item.quantity) || 1,
      })),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  carts.push(newCart);
  res.status(201).json(attachCartTotals(newCart));
});

app.post("/api/carts/:cartId/items", (req, res) => {
  const cart = carts.find((c) => c.id === req.params.cartId);
  if (!cart) {
    return res.status(404).json({ error: "Cart not found" });
  }

  const { productId, quantity } = req.body || {};
  const product = products.find((p) => p.id === productId);
  if (!product) {
    return res.status(400).json({ error: "Invalid product" });
  }

  const existingItem = cart.items.find((item) => item.productId === productId);
  if (existingItem) {
    existingItem.quantity += Number(quantity) || 1;
  } else {
    cart.items.push({ productId, quantity: Number(quantity) || 1 });
  }
  cart.updatedAt = new Date().toISOString();
  res.json(attachCartTotals(cart));
});

app.delete("/api/carts/:cartId/items/:productId", (req, res) => {
  const cart = carts.find((c) => c.id === req.params.cartId);
  if (!cart) {
    return res.status(404).json({ error: "Cart not found" });
  }

  cart.items = cart.items.filter((item) => item.productId !== req.params.productId);
  cart.updatedAt = new Date().toISOString();
  res.json(attachCartTotals(cart));
});

app.get("/api/summary", (_req, res) => {
  const totals = carts.reduce(
    (acc, cart) => {
      const details = attachCartTotals(cart);
      acc.cartCount += 1;
      acc.revenue += details.cartTotal;
      return acc;
    },
    { cartCount: 0, revenue: 0 }
  );

  const productTotals = products.map((product) => {
    const totalQuantity = carts.reduce((sum, cart) => {
      const item = cart.items.find((i) => i.productId === product.id);
      return sum + (item ? item.quantity : 0);
    }, 0);
    return { productId: product.id, name: product.name, totalQuantity };
  });

  res.json({ totals, productTotals });
});

app.listen(PORT, () => {
  console.log(`MyStore API server listening on http://localhost:${PORT}`);
  console.log(`Use X-App-Key: ${APP_KEY}`);
});
