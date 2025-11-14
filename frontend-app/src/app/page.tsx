"use client";

import { useState, useEffect } from "react";
import { userApi } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function Home() {
  // State untuk Form
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    age: "",
    password: "",
  });
  const [loginCreds, setLoginCreds] = useState({ email: "", password: "" });
  const [authLoading, setAuthLoading] = useState(true);

  const router = useRouter();

  // Cek apakah sudah login, jika ya, redirect ke task-manager
  useEffect(() => {
    const token = localStorage.getItem("jwt-token");
    if (token) {
      router.push("/task-manager");
    } else {
      setAuthLoading(false); // Selesai loading, izinkan tampilkan form
    }
  }, [router]);

  // Handler untuk Registrasi
  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await userApi.createUser({
        name: newUser.name,
        email: newUser.email,
        age: parseInt(newUser.age),
        password: newUser.password,
      });
      setNewUser({ name: "", email: "", age: "", password: "" });
      // Notifikasi Berhasil Registrasi
      alert("Registrasi berhasil! Silakan login.");
    } catch (error: any) {
      console.error("Error creating user:", error);
      alert(
        `Registrasi gagal: ${error.response?.data?.message || error.message}`
      );
    }
  };

  // Handler untuk Login
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await userApi.login(loginCreds);
      const { token, user } = response.data;

      localStorage.setItem("jwt-token", token);
      localStorage.setItem("current-user", JSON.stringify(user));

      setLoginCreds({ email: "", password: "" });

      // Notifikasi Berhasil Login
      alert("Login berhasil! Mengalihkan ke Task Manager...");

      // Redirect ke halaman task-manager
      router.push("/task-manager");
    } catch (error: any) {
      console.error("Error logging in:", error);
      alert(`Login gagal: ${error.response?.data?.error || error.message}`);
      localStorage.removeItem("jwt-token");
      localStorage.removeItem("current-user");
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Mengarahkan...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-center text-gray-900 mb-12">
          Microservices Demo App
        </h1>

        {/* --- TAMPILAN LOGIN / REGISTRASI --- */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Login Form */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Login</h2>
            <form onSubmit={handleLogin} className="mb-6">
              <div className="grid grid-cols-1 gap-4">
                <input
                  type="email"
                  placeholder="Email"
                  value={loginCreds.email}
                  onChange={(e) =>
                    setLoginCreds({ ...loginCreds, email: e.target.value })
                  }
                  className="border rounded-md px-3 py-2"
                  required
                />
                <input
                  type="password"
                  placeholder="Password"
                  value={loginCreds.password}
                  onChange={(e) =>
                    setLoginCreds({ ...loginCreds, password: e.target.value })
                  }
                  className="border rounded-md px-3 py-2"
                  required
                />
                <button
                  type="submit"
                  className="bg-blue-500 text-white px-4 py-2 rounded-md hover:bg-blue-600"
                >
                  Login
                </button>
              </div>
            </form>
          </div>

          {/* Register Form */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">Register</h2>
            <form onSubmit={handleRegister} className="mb-6">
              <div className="grid grid-cols-1 gap-4">
                <input
                  type="text"
                  placeholder="Name"
                  value={newUser.name}
                  onChange={(e) =>
                    setNewUser({ ...newUser, name: e.target.value })
                  }
                  className="border rounded-md px-3 py-2"
                  required
                />
                <input
                  type="email"
                  placeholder="Email"
                  value={newUser.email}
                  onChange={(e) =>
                    setNewUser({ ...newUser, email: e.target.value })
                  }
                  className="border rounded-md px-3 py-2"
                  required
                />
                <input
                  type="number"
                  placeholder="Age"
                  value={newUser.age}
                  onChange={(e) =>
                    setNewUser({ ...newUser, age: e.target.value })
                  }
                  className="border rounded-md px-3 py-2"
                  min="1"
                  max="150"
                  required
                />
                <input
                  type="password"
                  placeholder="Password (min 6 char)"
                  value={newUser.password}
                  onChange={(e) =>
                    setNewUser({ ...newUser, password: e.target.value })
                  }
                  className="border rounded-md px-3 py-2"
                  required
                />
                <button
                  type="submit"
                  className="bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600"
                >
                  Register
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
