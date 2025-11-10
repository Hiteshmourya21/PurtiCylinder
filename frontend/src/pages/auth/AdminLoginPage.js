import { useMutation, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
// import { api } from "../../api/index";
import { axiosInstance as api   } from "../../lib/axios";

const AdminLoginPage = () => {
  const [email, setemail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const { mutate: adminLoginMutation, isLoading } = useMutation({
    mutationFn: (adminData) => api.post("/auth/login", adminData),
    onSuccess: (response) => {
      localStorage.setItem("accessToken", response.data.accessToken);
      localStorage.setItem("refreshToken", response.data.refreshToken);
      localStorage.setItem("token", response.data.token);
      queryClient.setQueryData("authAdmin", { isLoggedIn: true });

      toast.success("Admin logged in successfully");
      window.location.reload();
    },
    onError: (err) => {
      const message = err.response?.data?.message || "Something went wrong";
      toast.error(message);
    },
  });

  const handleLogin = (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (!email || !password) {
      toast.error("email and password are required");
      return;
    }
    adminLoginMutation({ email, password });
  };

  return (
    <div className="flex items-center justify-center min-h-screen relative overflow-hidden">
      {/* Clean background without any text */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#002b43] via-[#003b55] to-[#001c2c] opacity-90"></div>

      <div className="w-full max-w-sm p-8 rounded-2xl backdrop-blur-md bg-white/10 border border-white/20 shadow-xl">
        <h2 className="text-3xl font-bold text-center mb-6 text-orange-400 tracking-wide">
          Cylinder Admin Login
        </h2>

        <input
          type="text"
          placeholder="Admin Email"
          value={email}
          onChange={(e) => setemail(e.target.value)}
          className="w-full p-3 mb-4 border border-white/30 bg-white/10 rounded-md text-white placeholder-gray-300 focus:border-orange-400 focus:outline-none"
        />

        <div className="relative mb-6">
          <input
            type={showPassword ? "text" : "password"}
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border border-white/30 bg-white/10 rounded-md text-white placeholder-gray-300 focus:border-orange-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-orange-300 hover:text-orange-400 text-sm"
          >
            {showPassword ? "Hide" : "Show"}
          </button>
        </div>

        <button
          onClick={handleLogin}
          disabled={isLoading}
          className={`w-full py-3 rounded-md text-gray-900 font-semibold transition-all ${
            isLoading ? "bg-gray-400" : "bg-orange-400 hover:bg-orange-500"
          }`}
        >
          {isLoading ? "Logging in..." : "Login"}
        </button>
      </div>
    </div>
  );
};

export default AdminLoginPage;
