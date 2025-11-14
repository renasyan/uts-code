"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, gql } from "@apollo/client";
import { userApi } from "@/lib/api";
import { useRouter } from "next/navigation";

// --- PERUBAHAN QUERY ---
// GraphQL queries and mutations
const GET_TASKS = gql`
  query GetTasks {
    tasks {
      id
      title
      description
      completed
      assignee
      createdAt
    }
  }
`;

const CREATE_TASK = gql`
  mutation CreateTask(
    $title: String!
    $description: String
    $assignee: String
  ) {
    createTask(title: $title, description: $description, assignee: $assignee) {
      id
      title
      description
      completed
      assignee
      createdAt
    }
  }
`;
// --- AKHIR PERUBAHAN QUERY ---

// Definisikan tipe User
interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

export default function TaskManager() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // --- PERUBAHAN STATE ---
  const [newTask, setNewTask] = useState({
    title: "",
    description: "",
    assignee: "",
  });
  // --- AKHIR PERUBAHAN STATE ---

  const router = useRouter();

  // --- PERUBAHAN PANGGILAN GQL ---
  const {
    data: tasksData,
    loading: tasksLoading,
    refetch: refetchTasks,
  } = useQuery(GET_TASKS, {
    skip: !currentUser,
    fetchPolicy: "network-only",
  });
  const [createTask] = useMutation(CREATE_TASK);
  // --- AKHIR PERUBAHAN PANGGILAN GQL ---

  // EFEK 1: Validasi Autentikasi (Hanya berjalan sekali saat mount)
  useEffect(() => {
    const token = localStorage.getItem("jwt-token");
    const userJson = localStorage.getItem("current-user");

    if (!token || !userJson) {
      // Jika tidak ada token, paksa kembali ke login
      router.push("/");
    } else {
      // Jika ada token, set user. Ini akan memicu Efek 2.
      setCurrentUser(JSON.parse(userJson));
    }
  }, [router]);

  // EFEK 2: Pengambilan Data (Hanya berjalan setelah currentUser di-set)
  useEffect(() => {
    if (currentUser) {
      fetchUsers();
      refetchTasks(); // Panggil refetch yang baru
      // Set assignee default ke user saat ini
      setNewTask((prev) => ({ ...prev, assignee: currentUser.name }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]); // Hanya bergantung pada currentUser

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const response = await userApi.getUsers();
      setUsers(response.data);
    } catch (error: any) {
      console.error("Error fetching users:", error);
      if (error.response?.status === 401) {
        handleLogout(); // Logout jika token tidak valid
      }
    } finally {
      setLoading(false);
    }
  };

  // --- PERUBAHAN HANDLER ---
  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    try {
      await createTask({
        variables: {
          title: newTask.title,
          description: newTask.description,
          assignee: newTask.assignee || currentUser.name, // Default ke diri sendiri
        },
      });
      setNewTask({ title: "", description: "", assignee: currentUser.name }); // Reset form
      refetchTasks();
    } catch (error) {
      console.error("Error creating task:", error);
    }
  };
  // --- AKHIR PERUBAHAN HANDLER ---

  const handleDeleteUser = async (id: string) => {
    if (window.confirm("Apakah Anda yakin ingin menghapus user ini?")) {
      try {
        await userApi.deleteUser(id);
        fetchUsers();
      } catch (error) {
        console.error("Error deleting user:", error);
      }
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("jwt-token");
    localStorage.removeItem("current-user");
    router.push("/"); // Kembali ke halaman login
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Memvalidasi sesi...
      </div>
    );
  }

  // --- PERUBAHAN JSX ---
  return (
    <div className="min-h-screen bg-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex justify-between items-center mb-12">
          <h1 className="text-4xl font-bold text-gray-900">
            Task Manager (Dashboard)
          </h1>
          <div className="flex items-center gap-4">
            <span className="text-gray-700">
              Halo, <strong>{currentUser.name}</strong>!
            </span>
            <button
              onClick={handleLogout}
              className="bg-gray-500 text-white px-4 py-2 rounded-md hover:bg-gray-600"
            >
              Logout
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Users Section (REST API) */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">
              User Management (REST)
            </h2>

            {loading ? (
              <p>Loading users...</p>
            ) : (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {users.map((user: any) => (
                  <div
                    key={user.id}
                    className="flex justify-between items-center p-3 border rounded"
                  >
                    <div>
                      <p className="font-semibold">{user.name}</p>
                      <p className="text-gray-600 text-sm">{user.email}</p>
                      <p className="text-gray-500 text-xs">
                        Age: {user.age} • {user.role}
                      </p>
                    </div>
                    <button
                      onClick={() => handleDeleteUser(user.id)}
                      className="bg-red-500 text-white px-3 py-1 rounded hover:bg-red-600"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Tasks Section (GraphQL) */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">
              Tasks (GraphQL)
            </h2>

            {/* Create Task Form */}
            <form onSubmit={handleCreateTask} className="mb-6">
              <div className="grid grid-cols-1 gap-4">
                <input
                  type="text"
                  placeholder="Judul Tugas"
                  value={newTask.title}
                  onChange={(e) =>
                    setNewTask({ ...newTask, title: e.target.value })
                  }
                  className="border rounded-md px-3 py-2"
                  required
                />
                <textarea
                  placeholder="Deskripsi"
                  value={newTask.description}
                  onChange={(e) =>
                    setNewTask({ ...newTask, description: e.target.value })
                  }
                  className="border rounded-md px-3 py-2 h-20"
                />
                <input
                  type="text"
                  placeholder="Ditugaskan kepada"
                  value={newTask.assignee}
                  onChange={(e) =>
                    setNewTask({ ...newTask, assignee: e.target.value })
                  }
                  className="border rounded-md px-3 py-2"
                />
                <button
                  type="submit"
                  className="bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600"
                >
                  Add Task
                </button>
              </div>
            </form>

            {/* Tasks List */}
            {tasksLoading ? (
              <p>Loading tasks...</p>
            ) : (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {tasksData?.tasks.map((task: any) => (
                  <div
                    key={task.id}
                    className={`p-4 border rounded ${
                      task.completed ? "bg-gray-50 opacity-60" : ""
                    }`}
                  >
                    <h3
                      className={`font-semibold text-lg ${
                        task.completed ? "line-through" : ""
                      }`}
                    >
                      {task.title}
                    </h3>
                    <p
                      className={`text-gray-600 mt-2 ${
                        task.completed ? "line-through" : ""
                      }`}
                    >
                      {task.description}
                    </p>
                    <div className="flex justify-between items-center mt-3 text-sm text-gray-500">
                      <span>Untuk: {task.assignee || "Belum ditugaskan"}</span>
                      <span>
                        {new Date(task.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
