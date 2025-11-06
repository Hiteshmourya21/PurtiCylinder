import axios from "axios";
import AsyncStorage from "@react-native-async-storage/async-storage";

const api = axios.create({
  // baseURL: "http://localhost:5000/api", // Replace with your actual API URL
  // baseURL: "http://192.168.29.154:5000/api", // Replace with your actual API URL
  // baseURL: "https://mallyatra.com/api",
  // baseURL: "https://purticylinder-backend.onrender.com/api",
  baseURL: "https://purticylinder-production.up.railway.app/api",
  headers: {
    "Content-Type": "application/json",
  },
});

// Add a request interceptor to include the token in all requests
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem("token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.log("Error getting token:", error);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Add a response interceptor to handle token expiration
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // If the error is 401 and we haven't retried yet
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      // Clear token and redirect to login
      await AsyncStorage.removeItem("token");
      await AsyncStorage.removeItem("user");

      // The app will redirect to login on the next render
      return Promise.reject(error);
    }

    return Promise.reject(error);
  }
);

export default api;
