import axios from "axios";

// Create an axios instance
export const api = axios.create({
  // baseURL: "http://localhost:5000/api",
  // baseURL : "http://innov.ltd/api",
  // baseURL: "https://mallyatra.com/api",
  // baseURL: "https://purticylinder-backend.onrender.com/api",
  baseURL: "https://purticylinder-production.up.railway.app/api",
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
});

// Add a request interceptor to include the token in all requests
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem("token")||localStorage.getItem("accessToken");
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Admin Dashboard API
export const getDashboardData = () =>
  api.get("/admin/dashboard").then((res) => res.data);

// Inventory API
export const updateInventory = (data) =>
  api.patch("/admin/inventory", data).then((res) => res.data);

export const getInventoryHistory = (page = 1, limit = 15) =>
  api.get(`/admin/inventory/history?page=${page}&limit=${limit}`).then((res) => res.data);

// Users API
export const getUsers = () => api.get("/admin/users").then((res) => res.data);
export const registerUser = (userData) =>
  api.post("/admin/register-user", userData).then((res) => res.data);

// Orders API
export const getOrders = () => api.get("/admin/orders").then((res) => res.data);
export const assignDeliveryAgent = (data) =>
  api.patch("/admin/orders/assign", data).then((res) => res.data);

// Pricing API
export const updateCylinderPrice = ({userId, cylinderPrices}) =>
  api.put("/admin/update-cylinder-prices", { userId, cylinderPrices }).then((res) => res.data);

export const updateMaxCredit = ({userId, maxCredit}) =>
  api.put("/admin/update-max-credit", { userId, maxCredit }).then((res) => res.data);

export const updateResetCredit = ({userId, resetCredit}) =>
  api.put("/admin/update-reset-credit", { userId, resetCredit }).then((res) => res.data);

// Reports API
export const getDeliveryReport = () =>
  api.get("/admin/reports/delivery").then((res) => res.data);

export const getConsumerUsageReport = () =>
  api.get("/admin/reports/consumer").then((res) => res.data);

export const setOrderCompleteStatus = ({orderId, status}) =>
  api.post(`/admin/orders/status`, { orderId, status }).then((res) => res.data);


export const placeNewOrder = ({quantity, consumerId}) =>
  api.post("/users/order", { quantity,consumerId }).then((res) => res.data);
