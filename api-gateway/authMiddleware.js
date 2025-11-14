const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");

let publicKey;
try {
  publicKey = fs.readFileSync(path.resolve(__dirname, "public.key"), "utf8");
} catch (err) {
  console.error("Error reading public.key:", err.message);
  console.error("Pastikan file 'public.key' ada di direktori 'api-gateway/'");
  process.exit(1);
}

// Tentukan route publik yang tidak memerlukan autentikasi
const publicRoutes = [
  { path: "/api/users/login", method: "POST" },
  { path: "/api/users", method: "POST" }, // Registrasi
  { path: "/health", method: "GET" },
  // Catatan: Endpoint GraphQL playground (jika diakses via GET) mungkin juga publik
];

const authMiddleware = (req, res, next) => {
  // Izinkan request pre-flight OPTIONS
  if (req.method === "OPTIONS") {
    return next();
  }

  // Cek apakah route ini publik
  const isPublic = publicRoutes.some(
    (route) => req.path.startsWith(route.path) && req.method === route.method
  );

  if (isPublic) {
    return next();
  }

  // Dapatkan token dari header Authorization
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res
      .status(401)
      .json({ error: "Akses ditolak. Token tidak disediakan." });
  }

  const token = authHeader.split(" ")[1];

  try {
    // Verifikasi token menggunakan public key
    const decoded = jwt.verify(token, publicKey, { algorithms: ["RS256"] });

    // Tambahkan payload user ke request agar bisa digunakan oleh layanan lain
    // (Layanan proxy akan meneruskan header ini)
    req.user = decoded;
    req.headers["x-user-id"] = decoded.id;
    req.headers["x-user-email"] = decoded.email;
    req.headers["x-user-role"] = decoded.role;

    next();
  } catch (ex) {
    console.error("JWT Verification Error:", ex.message);
    if (ex.name === "TokenExpiredError") {
      return res.status(401).json({ error: "Token kedaluwarsa." });
    }
    return res.status(401).json({ error: "Token tidak valid." });
  }
};

module.exports = authMiddleware;
