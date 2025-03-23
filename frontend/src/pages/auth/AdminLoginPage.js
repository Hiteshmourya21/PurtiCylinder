<<<<<<< HEAD
import { useMutation, useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import toast from 'react-hot-toast';
import { useNavigate } from 'react-router-dom';
import { axiosInstance } from '../../lib/axios';

const AdminLoginPage = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
=======
import { useMutation, useQueryClient } from "@tanstack/react-query";
import React, { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { axiosInstance } from "../../lib/axios";

const AdminLoginPage = () => {
  const [email, setemail] = useState("");
  const [password, setPassword] = useState("");
>>>>>>> 07cf014dd6040ba642c408745a6541711f773d28
  const [showPassword, setShowPassword] = useState(false); // For toggling password visibility
  const navigate = useNavigate();

  const queryClient = useQueryClient();

  const { mutate: adminLoginMutation, isLoading } = useMutation({
<<<<<<< HEAD
    mutationFn: (adminData) => axiosInstance.post('/admin/login', adminData),
    onSuccess: (response) => {
      localStorage.setItem('accessToken', response.data.accessToken);
      localStorage.setItem('refreshToken', response.data.refreshToken);

      queryClient.setQueryData('authAdmin', { isLoggedIn: true });

      toast.success('Admin logged in successfully');
      window.location.reload(); 
    },
    onError: (err) => {
      const message = err.response?.data?.message || 'Something went wrong';
=======
    mutationFn: (adminData) => axiosInstance.post("/auth/login", adminData),
    onSuccess: (response) => {
      localStorage.setItem("accessToken", response.data.accessToken);
      localStorage.setItem("refreshToken", response.data.refreshToken);

      queryClient.setQueryData("authAdmin", { isLoggedIn: true });

      toast.success("Admin logged in successfully");
      window.location.reload();
    },
    onError: (err) => {
      const message = err.response?.data?.message || "Something went wrong";
>>>>>>> 07cf014dd6040ba642c408745a6541711f773d28
      toast.error(message);
    },
  });

  const handleLogin = () => {
<<<<<<< HEAD
    if (!username || !password) {
      toast.error('Username and password are required');
      return;
    }
    adminLoginMutation({ username, password });
=======
    if (!email || !password) {
      toast.error("email and password are required");
      return;
    }
    adminLoginMutation({ email, password });
>>>>>>> 07cf014dd6040ba642c408745a6541711f773d28
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-50">
      <div className="w-full max-w-sm p-6 bg-white rounded-lg shadow-md">
        <h2 className="text-2xl font-semibold text-center mb-6">Admin Login</h2>
        <input
          type="text"
<<<<<<< HEAD
          placeholder="Username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
=======
          placeholder="email"
          value={email}
          onChange={(e) => setemail(e.target.value)}
>>>>>>> 07cf014dd6040ba642c408745a6541711f773d28
          className="w-full p-3 mb-4 border border-gray-300 rounded-md"
        />
        <div className="relative mb-4">
          <input
<<<<<<< HEAD
            type={showPassword ? 'text' : 'password'}
=======
            type={showPassword ? "text" : "password"}
>>>>>>> 07cf014dd6040ba642c408745a6541711f773d28
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full p-3 border border-gray-300 rounded-md"
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-3 top-3 text-gray-600"
          >
<<<<<<< HEAD
            {showPassword ? 'Hide' : 'Show'}
=======
            {showPassword ? "Hide" : "Show"}
>>>>>>> 07cf014dd6040ba642c408745a6541711f773d28
          </button>
        </div>
        <button
          onClick={handleLogin}
          disabled={isLoading}
<<<<<<< HEAD
          className={`w-full py-3 rounded-md text-white ${isLoading ? 'bg-gray-400' : 'bg-blue-600'}`}
        >
          {isLoading ? 'Logging in...' : 'Login'}
=======
          className={`w-full py-3 rounded-md text-white ${
            isLoading ? "bg-gray-400" : "bg-blue-600"
          }`}
        >
          {isLoading ? "Logging in..." : "Login"}
>>>>>>> 07cf014dd6040ba642c408745a6541711f773d28
        </button>
      </div>
    </div>
  );
};

export default AdminLoginPage;
