import axios from "axios";

export const axiosInstance = axios.create({
  // baseURL: "http://localhost:5000/api/",
  // baseURL: "https://purticylinder-backend.onrender.com/api",
  baseURL: "https://purticylinder-production.up.railway.app/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

axiosInstance.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("accessToken")||localStorage.getItem("token");
    if (token) {
      config.headers["Authorization"] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);
