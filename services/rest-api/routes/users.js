const express = require("express");
const { v4: uuidv4 } = require("uuid");
const jwt = require("jsonwebtoken");
const fs = require("fs");
const path = require("path");
const {
  validateUser,
  validateUserUpdate,
} = require("../middleware/validation");

const router = express.Router();

// Baca private key untuk signing JWT
// Di produksi, gunakan manajemen rahasia yang aman, bukan fs.readFileSync
let privateKey;
try {
  privateKey = fs.readFileSync(
    path.resolve(__dirname, "..", "private.key"),
    "utf8"
  );
} catch (err) {
  console.error("Error reading private.key:", err.message);
  console.error(
    "Pastikan file 'private.key' ada di direktori 'services/rest-api/'"
  );
  process.exit(1);
}

// --- PENTING: Peringatan Keamanan ---
// Menyimpan password sebagai plain text sangat berbahaya.
// Di aplikasi nyata, Anda HARUS men-hash dan me-salt password menggunakan bcrypt.
// Ini hanya untuk keperluan demo.
// ------------------------------------

// In-memory database (replace with real database in production)
let users = [
  {
    id: "1",
    name: "John Doe",
    email: "john@example.com",
    password: "password123", // Tambahkan password
    age: 30,
    role: "admin",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: "2",
    name: "Jane Smith",
    email: "jane@example.com",
    password: "password123", // Tambahkan password
    age: 25,
    role: "user",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

// POST /api/users/login - Login user
router.post("/login", (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: "Email dan password diperlukan" });
  }

  // Temukan user
  const user = users.find((u) => u.email === email);

  // --- Peringatan Keamanan: Cek password (HARUS menggunakan bcrypt.compare di produksi) ---
  if (!user || user.password !== password) {
    return res.status(401).json({ error: "Email atau password salah" });
  }

  // Buat JWT Payload
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
  };

  // Sign token menggunakan private key
  try {
    const token = jwt.sign(payload, privateKey, {
      algorithm: "RS256",
      expiresIn: "1h", // Token berlaku selama 1 jam
    });

    res.json({
      message: "Login berhasil",
      token: token,
      user: payload,
    });
  } catch (err) {
    console.error("JWT signing error:", err);
    res
      .status(500)
      .json({ error: "Tidak dapat login, terjadi kesalahan server" });
  }
});

// GET /api/users - Get all users
router.get("/", (req, res) => {
  // ... (sisa fungsi GET / tetap sama)
  const { page, limit, role, search } = req.query;

  let filteredUsers = [...users];

  // Filter by role
  if (role) {
    filteredUsers = filteredUsers.filter((user) => user.role === role);
  }

  // Search by name or email
  if (search) {
    filteredUsers = filteredUsers.filter(
      (user) =>
        user.name.toLowerCase().includes(search.toLowerCase()) ||
        user.email.toLowerCase().includes(search.toLowerCase())
    );
  }

  // Hapus password dari data yang dikembalikan
  const usersWithoutPasswords = filteredUsers.map((u) => {
    const { password, ...userWithoutPassword } = u;
    return userWithoutPassword;
  });

  // If pagination params provided, return paginated response
  if (page && limit) {
    const startIndex = (page - 1) * limit;
    const endIndex = page * limit;
    const paginatedUsers = usersWithoutPasswords.slice(startIndex, endIndex);

    return res.json({
      users: paginatedUsers,
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(filteredUsers.length / limit),
        totalUsers: filteredUsers.length,
        hasNext: endIndex < filteredUsers.length,
        hasPrev: startIndex > 0,
      },
    });
  }

  // Otherwise return all users as simple array
  res.json(usersWithoutPasswords);
});

// GET /api/users/:id - Get user by ID
router.get("/:id", (req, res) => {
  const user = users.find((u) => u.id === req.params.id);

  if (!user) {
    return res.status(404).json({
      error: "User not found",
      message: `User with ID ${req.params.id} does not exist`,
    });
  }

  // Hapus password
  const { password, ...userWithoutPassword } = user;
  res.json(userWithoutPassword);
});

// POST /api/users - Create new user (Registrasi)
router.post("/", validateUser, (req, res) => {
  const { name, email, age, role = "user", password } = req.body; // Ambil password

  // Validasi password sederhana (di produksi, Joi harus memvalidasi ini)
  if (!password) {
    return res.status(400).json({
      error: "Validation error",
      message: '"password" is required',
    });
  }

  // Check if email already exists
  const existingUser = users.find((u) => u.email === email);
  if (existingUser) {
    return res.status(409).json({
      error: "Email already exists",
      message: "A user with this email already exists",
    });
  }

  // --- Peringatan Keamanan: HARUS di-hash menggunakan bcrypt di produksi ---
  const newUser = {
    id: uuidv4(),
    name,
    email,
    age,
    role,
    password: password, // Simpan password (seharusnya di-hash)
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  users.push(newUser);

  const { password: _, ...userWithoutPassword } = newUser;

  res.status(201).json({
    message: "User created successfully",
    user: userWithoutPassword,
  });
});

// PUT /api/users/:id - Update user
router.put("/:id", validateUserUpdate, (req, res) => {
  // ... (fungsi PUT /:id tetap sama)
  const userIndex = users.findIndex((u) => u.id === req.params.id);

  if (userIndex === -1) {
    return res.status(404).json({
      error: "User not found",
      message: `User with ID ${req.params.id} does not exist`,
    });
  }

  const { name, email, age, role } = req.body;

  // Check if email already exists (excluding current user)
  if (email) {
    const existingUser = users.find(
      (u) => u.email === email && u.id !== req.params.id
    );
    if (existingUser) {
      return res.status(409).json({
        error: "Email already exists",
        message: "A user with this email already exists",
      });
    }
  }

  const updatedUser = {
    ...users[userIndex],
    ...(name && { name }),
    ...(email && { email }),
    ...(age && { age }),
    ...(role && { role }),
    updatedAt: new Date().toISOString(),
  };

  users[userIndex] = updatedUser;

  const { password: _, ...userWithoutPassword } = updatedUser;

  res.json({
    message: "User updated successfully",
    user: userWithoutPassword,
  });
});

// DELETE /api/users/:id - Delete user
router.delete("/:id", (req, res) => {
  // ... (fungsi DELETE /:id tetap sama)
  const userIndex = users.findIndex((u) => u.id === req.params.id);

  if (userIndex === -1) {
    return res.status(404).json({
      error: "User not found",
      message: `User with ID ${req.params.id} does not exist`,
    });
  }

  const deletedUser = users.splice(userIndex, 1)[0];

  const { password: _, ...userWithoutPassword } = deletedUser;

  res.json({
    message: "User deleted successfully",
    user: userWithoutPassword,
  });
});

module.exports = router;
