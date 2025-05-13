import api from "./api"

// Query keys
export const queryKeys = {
  dashboard: "dashboard",
  orders: "orders",
  orderHistory: "orderHistory",
  orderDetails: (id) => ["orderDetails", id],
  profile: "profile",
  userDashboard: "userDashboard",
}

// Dashboard data
export const getDashboardData = async () => {
  const response = await api.get("/delivery/dashboard")
  return response.data
}

// Orders
export const getAssignedOrders = async () => {
  const response = await api.get("/delivery/orders/assigned")
  return response.data
}

export const getOrderHistory = async () => {
  const response = await api.get("/delivery/orders/history")
  return response.data
}

export const getOrderDetails = async (orderId) => {
  const response = await api.get(`/delivery/orders/${orderId}`)
  return response.data
}

export const updateOrderStatus = async ({ orderId, status, data = {} }) => {
  const response = await api.patch(`/delivery/orders/${orderId}/status`, { status, data })
  return response.data
}

// Profile
export const getProfile = async () => {
  const response = await api.get("/delivery/profile")
  return response.data
}

export const updateInventory = async (data) => {
  const response = await api.post("/delivery/inventory", data)
  return response.data
}

export const getCustomerData = async () => {
  const response = await api.get("/customers/")
  return response.data
}

export const getCustomerById = async (customerId) => {
  const response = await api.get(`/customers/${customerId}`)
  return response.data
}

export const updatePickupInventory = async (data) => {
  const response = await api.post("/customers/inventory/pickup", data)
  return response.data
}

export const getUserDashboardData = async () => {
  const response = await api.get("/users/dashboard")
  return response.data
}