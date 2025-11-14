import axios from "axios";
const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_GATEWAY_URL || "http://localhost:3000";

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// Tambahkan interceptor untuk menyisipkan token
apiClient.interceptors.request.use(
  (config) => {
    // Cek apakah kode berjalan di browser
    if (typeof window !== "undefined") {
      const token = localStorage.getItem("jwt-token");
      if (token) {
        config.headers["Authorization"] = `Bearer ${token}`;
      }
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// User API calls
export const userApi = {
  // --- Fungsi API Baru ---
  login: (credentials: { email: string; password: string }) =>
    apiClient.post("/api/users/login", credentials),

  // (Fungsi lama tetap di sini)
  getUsers: () => apiClient.get("/api/users"),
  getUser: (id: string) => apiClient.get(`/api/users/${id}`),
  // Pastikan tipe data createUser menyertakan password
  createUser: (userData: {
    name: string;
    email: string;
    age: number;
    password: string;
  }) => apiClient.post("/api/users", userData),
  updateUser: (
    id: string,
    userData: { name?: string; email?: string; age?: number }
  ) => apiClient.put(`/api/users/${id}`, userData),
  deleteUser: (id: string) => apiClient.delete(`/api/users/${id}`),
};
