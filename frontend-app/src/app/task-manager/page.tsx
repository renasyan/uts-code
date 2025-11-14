"use client";

import { useState, useEffect } from "react";
import { useQuery, useMutation, gql } from "@apollo/client";
import { userApi } from "@/lib/api";
import { useRouter } from "next/navigation";

// GraphQL queries and mutations
const GET_POSTS = gql`
  query GetPosts {
    posts {
      id
      title
      content
      author
      createdAt
    }
  }
`;

const CREATE_POST = gql`
  mutation CreatePost($title: String!, $content: String!, $author: String!) {
    createPost(title: $title, content: $content, author: $author) {
      id
      title
      content
      author
      createdAt
    }
  }
`;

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
  const [newPost, setNewPost] = useState({
    title: "",
    content: "",
    author: "",
  });

  const router = useRouter();

  // GraphQL queries
  const {
    data: postsData,
    loading: postsLoading,
    refetch: refetchPosts,
  } = useQuery(GET_POSTS, { fetchPolicy: "network-only" }); // Selalu ambil data terbaru
  const [createPost] = useMutation(CREATE_POST);

  // Cek autentikasi dan ambil data
  useEffect(() => {
    const token = localStorage.getItem("jwt-token");
    const userJson = localStorage.getItem("current-user");

    if (!token || !userJson) {
      // Jika tidak ada token, paksa kembali ke login
      router.push("/");
    } else {
      // Jika ada token, set user dan ambil data
      const user = JSON.parse(userJson);
      setCurrentUser(user);
      fetchUsers();
      refetchPosts();
    }
  }, [router, refetchPosts]);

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

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return; // Pastikan user ada
    try {
      await createPost({
        variables: {
          title: newPost.title,
          content: newPost.content,
          author: currentUser.name, // Gunakan nama user yang login
        },
      });
      setNewPost({ title: "", content: "", author: "" });
      refetchPosts();
    } catch (error) {
      console.error("Error creating post:", error);
    }
  };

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

  // Jika currentUser belum ter-load (mis. saat redirect)
  if (!currentUser) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        Memvalidasi sesi...
      </div>
    );
  }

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

        {/* Konten dashboard yang dipindahkan dari page.tsx */}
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

          {/* Posts Section (GraphQL) */}
          <div className="bg-white shadow rounded-lg p-6">
            <h2 className="text-2xl font-bold text-gray-900 mb-6">
              Posts (GraphQL)
            </h2>

            {/* Create Post Form */}
            <form onSubmit={handleCreatePost} className="mb-6">
              <div className="grid grid-cols-1 gap-4">
                <input
                  type="text"
                  placeholder="Title"
                  value={newPost.title}
                  onChange={(e) =>
                    setNewPost({ ...newPost, title: e.target.value })
                  }
                  className="border rounded-md px-3 py-2"
                  required
                />
                <textarea
                  placeholder="Content"
                  value={newPost.content}
                  onChange={(e) =>
                    setNewPost({ ...newPost, content: e.target.value })
                  }
                  className="border rounded-md px-3 py-2 h-24"
                  required
                />
                <input
                  type="text"
                  placeholder="Author"
                  value={currentUser.name}
                  className="border rounded-md px-3 py-2 bg-gray-100"
                  disabled
                />
                <button
                  type="submit"
                  className="bg-green-500 text-white px-4 py-2 rounded-md hover:bg-green-600"
                >
                  Add Post
                </button>
              </div>
            </form>

            {/* Posts List */}
            {postsLoading ? (
              <p>Loading posts...</p>
            ) : (
              <div className="space-y-4 max-h-96 overflow-y-auto">
                {postsData?.posts.map((post: any) => (
                  <div key={post.id} className="p-4 border rounded">
                    <h3 className="font-semibold text-lg">{post.title}</h3>
                    <p className="text-gray-600 mt-2">{post.content}</p>
                    <div className="flex justify-between items-center mt-3 text-sm text-gray-500">
                      <span>By: {post.author}</span>
                      <span>
                        {new Date(post.createdAt).toLocaleDateString()}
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
