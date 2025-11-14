const express = require("express");
const { createProxyMiddleware } = require("http-proxy-middleware");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const authMiddleware = require("./authMiddleware"); // <-- Import middleware
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    // ... (konfigurasi CORS tetap sama)
    origin: [
      "http://localhost:3002", // Frontend
      "http://localhost:3000", // Gateway itself
      "http://frontend-app:3002", // Docker container name
    ],
    credentials: true,
  })
);

// Rate limiting
const limiter = rateLimit({
  // ... (konfigurasi limiter tetap sama)
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: "Too many requests from this IP, please try again later.",
});
app.use(limiter);

// Health check endpoint
app.get("/health", (req, res) => {
  // ... (endpoint health tetap sama)
  res.json({
    status: "healthy",
    timestamp: new Date().toISOString(),
    services: {
      "rest-api": process.env.REST_API_URL || "http://localhost:3001",
      "graphql-api": process.env.GRAPHQL_API_URL || "http://localhost:4000",
    },
  });
});

// Middleware untuk mem-parse JSON body (diperlukan oleh /api/users/login)
app.use(express.json());

// --- Terapkan Middleware Autentikasi ---
// Ini akan berjalan untuk semua route yang didefinisikan setelahnya
app.use(authMiddleware);

// Proxy configuration for REST API
const restApiProxy = createProxyMiddleware({
  // ... (konfigurasi proxy tetap sama)
  target: process.env.REST_API_URL || "http://localhost:3001",
  changeOrigin: true,
  pathRewrite: {
    "^/api": "/api", // Keep the /api prefix
  },
  onError: (err, req, res) => {
    console.error("REST API Proxy Error:", err.message);
    res.status(500).json({
      error: "REST API service unavailable",
      message: err.message,
    });
  },
  onProxyReq: (proxyReq, req, res) => {
    // Teruskan header user yang sudah di-decode (jika ada)
    if (req.user) {
      proxyReq.setHeader("x-user-id", req.user.id);
      proxyReq.setHeader("x-user-email", req.user.email);
      proxyReq.setHeader("x-user-role", req.user.role);
    }
    console.log(`[REST API] ${req.method} ${req.url} -> ${proxyReq.path}`);
  },
});

// Proxy configuration for GraphQL API
const graphqlApiProxy = createProxyMiddleware({
  // ... (konfigurasi proxy tetap sama)
  target: process.env.GRAPHQL_API_URL || "http://localhost:4000",
  changeOrigin: true,
  ws: true, // Enable WebSocket proxying for subscriptions
  onError: (err, req, res) => {
    console.error("GraphQL API Proxy Error:", err.message);
    res.status(500).json({
      error: "GraphQL API service unavailable",
      message: err.message,
    });
  },
  onProxyReq: (proxyReq, req, res) => {
    // Teruskan header user yang sudah di-decode (jika ada)
    if (req.user) {
      proxyReq.setHeader("x-user-id", req.user.id);
      proxyReq.setHeader("x-user-email", req.user.email);
      proxyReq.setHeader("x-user-role", req.user.role);
    }
    console.log(`[GraphQL API] ${req.method} ${req.url} -> ${proxyReq.path}`);
  },
  // Catatan: Autentikasi WebSocket (untuk Subscriptions) lebih rumit
  // dan memerlukan penanganan 'onProxyReqWs' atau 'upgrade'.
  // Middleware HTTP ini tidak akan mengamankan koneksi WebSocket.
});

// Apply proxies
app.use("/api", restApiProxy);
app.use("/graphql", graphqlApiProxy);

// ... (sisa file tetap sama)
// Catch-all route
app.get("*", (req, res) => {
  res.status(404).json({
    error: "Route not found",
    availableRoutes: [
      "/health",
      "/api/* (proxied to REST API)",
      "/graphql (proxied to GraphQL API)",
    ],
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error("Gateway Error:", err);
  res.status(500).json({
    error: "Internal server error",
    message:
      process.env.NODE_ENV === "development"
        ? err.message
        : "Something went wrong",
  });
});

const server = app.listen(PORT, () => {
  console.log(`🚀 API Gateway running on port ${PORT}`);
  console.log(`📊 Health check: http://localhost:${PORT}/health`);
  console.log(
    `🔄 Proxying /api/* to: ${
      process.env.REST_API_URL || "http://localhost:3001"
    }`
  );
  console.log(
    `🔄 Proxying /graphql to: ${
      process.env.GRAPHQL_API_URL || "http://localhost:4000"
    }`
  );
});

// Graceful shutdown
process.on("SIGTERM", () => {
  console.log("SIGTERM received, shutting down gracefully");
  server.close(() => {
    console.log("Process terminated");
  });
});

module.exports = app;
