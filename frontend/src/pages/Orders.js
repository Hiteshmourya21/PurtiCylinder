"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getOrders,
  getUsers,
  assignDeliveryAgent,
  setOrderCompleteStatus,
  placeNewOrder,
} from "../api";
import {
  Package2,
  Truck,
  User,
  Calendar,
  MapPin,
  X,
  IndianRupee,
  Plus,
  Zap,
  Activity,
  Clock,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { useLocation } from "react-router-dom";

const Orders = () => {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const limit = 15;
  const location = useLocation();

  const [assignData, setAssignData] = useState({ orderId: "", deliveryAgentId: "" });
  const [selectedOrder, setSelectedOrder] = useState(  location.state?.order || null);
  const [quantityData, setQuantityData] = useState({
    consumerId: "",
    quantity: {},
  });
  const [newQuantityEntry, setNewQuantityEntry] = useState({
    type: "",
    quantity: "",
  });

  // Fetch orders with pagination
  const {
    data: orderData,
    isLoading: ordersLoading,
    error: ordersError,
  } = useQuery({
    queryKey: ["orders", page],
    queryFn: () => getOrders(page, limit),
    keepPreviousData: true,
  });

  const orders = orderData?.orders || [];
  const totalPages = orderData?.totalPages || 1;

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: () => getUsers(1, 1000, "delivery_agent"), // Get all agents for dropdown
    select: (data) => data.users,
  });

  const { data: customer } = useQuery({
    queryKey: ["customers"],
    queryFn: () => getUsers(1, 1000, "consumer"), // Get all customers for dropdown
    select: (data) => data.users,
  });

  const admin = queryClient.getQueryData(["authAdmin"]);

  const assignMutation = useMutation({
    mutationFn: assignDeliveryAgent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      setAssignData({ orderId: "", deliveryAgentId: "" });
    },
  });

  const placeOrderMutation = useMutation({
    mutationFn: placeNewOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      setQuantityData({
        consumerId: "",
        quantity: {},
      });
    },
  });

  const orderStatusMutation = useMutation({
    mutationFn: setOrderCompleteStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      setSelectedOrder(null);
    },
  });

  const handleAssignChange = (e) => {
    const { name, value } = e.target;
    setAssignData((prev) => ({ ...prev, [name]: value }));
  };

  const handleAssignSubmit = (e) => {
    e.preventDefault();
    assignMutation.mutate(assignData);
  };

  const handleCustomerChange = (e) => {
    const { name, value } = e.target;
    setQuantityData((prev) => ({ ...prev, [name]: value }));
  };

  const handleNewOrderSubmit = (e) => {
    e.preventDefault();
    placeOrderMutation.mutate({
      consumerId: quantityData.consumerId,
      quantity: quantityData.quantity,
    });
  };

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case "pending":
        return "bg-gradient-to-r from-yellow-400 to-orange-500 text-white shadow-lg";
      case "assigned":
        return "bg-gradient-to-r from-blue-400 to-indigo-500 text-white shadow-lg";
      case "in-transit":
        return "bg-gradient-to-r from-purple-400 to-pink-500 text-white shadow-lg";
      case "delivered":
        return "bg-gradient-to-r from-green-400 to-emerald-500 text-white shadow-lg";
      case "partial-delivery":
        return "bg-gradient-to-r from-orange-400 to-red-500 text-white shadow-lg";
      default:
        return "bg-gradient-to-r from-gray-400 to-gray-500 text-white shadow-lg";
    }
  };

  const handleAdminAction = async (action) => {
    try {
      if (action === "delivered") {
        orderStatusMutation.mutate({
          orderId: selectedOrder._id,
          status: "delivered",
        });
      }
      if (action === "complete") {
        orderStatusMutation.mutate({
          orderId: selectedOrder._id,
          status: "complete",
        });
      }
      if (action === "cancel" || action === "unassign") {
        orderStatusMutation.mutate({
          orderId: selectedOrder._id,
          status: action === "cancel" ? "cancelled" : "unassigned",
        });
      }
    } catch (error) {
      console.error("Admin action failed:", error);
      alert("Something went wrong: ", error);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <div className="p-6 space-y-8">
        {/* Header */}
        <div className="animate-fade-in-down">
          <div className="flex items-center space-x-4 mb-2">
            <div className="relative">
              <div className="p-4 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-600 rounded-2xl shadow-xl">
                <Package2 className="h-8 w-8 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white dark:border-gray-800 animate-pulse"></div>
            </div>
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                Order Management
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">
                Create, assign, and track all orders
              </p>
            </div>
          </div>
        </div>

        {/* Enhanced Create Manual Order Form */}
        <div className="animate-fade-in-up delay-100" id="create-manual-order">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Form Header */}
            <div className="bg-gradient-to-r from-green-500 via-emerald-500 to-teal-600 p-6">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                  <Plus className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Create Manual Order</h2>
                  <p className="text-green-100">Generate new orders for customers</p>
                </div>
              </div>
            </div>

            <div className="p-8">
              {/* Status Messages */}
              {placeOrderMutation.isError && (
                <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 p-4 rounded-lg mb-6 animate-shake">
                  <p className="font-medium">Error creating order. Please try again.</p>
                </div>
              )}

              {placeOrderMutation.isSuccess && (
                <div className="bg-green-50 dark:bg-green-900/20 border-l-4 border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 p-4 rounded-lg mb-6 animate-bounce">
                  <p className="font-medium">New order created successfully!</p>
                </div>
              )}

              <form onSubmit={handleNewOrderSubmit} className="space-y-6">
                {/* Input Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-end">
                  {/* Customer Selection */}
                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Customer
                    </label>
                    <select
                      name="consumerId"
                      value={quantityData.consumerId}
                      onChange={handleCustomerChange}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-green-500 dark:focus:ring-green-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300 hover:border-green-300 dark:hover:border-green-600"
                      required
                    >
                      <option value="">Select Customer</option>
                      {customer?.map((user) => (
                        <option key={user._id} value={user._id}>
                          {user.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Cylinder Type */}
                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Cylinder Type (kg)
                    </label>
                    <select
                      value={newQuantityEntry.type}
                      onChange={(e) => setNewQuantityEntry((prev) => ({ ...prev, type: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-green-500 dark:focus:ring-green-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300"
                    >
                      <option value="">Select Type</option>
                      {admin.agency?.cylinderTypes?.map((type) => (
                        <option key={type} value={type}>
                          {type} Kg
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Quantity Input */}
                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Quantity
                    </label>
                    <div className="relative">
                      <input
                        type="number"
                        value={newQuantityEntry.quantity}
                        onChange={(e) => setNewQuantityEntry((prev) => ({ ...prev, quantity: e.target.value }))}
                        className="w-full px-4 py-3 pr-12 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-green-500 dark:focus:ring-green-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300"
                        placeholder="Enter quantity"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
                        <Package2 className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                      </div>
                    </div>
                  </div>

                  {/* Add Button */}
                  <div>
                    <button
                      type="button"
                      onClick={() => {
                        if (!newQuantityEntry.type || !newQuantityEntry.quantity) return
                        setQuantityData((prev) => ({
                          ...prev,
                          quantity: {
                            ...prev.quantity,
                            [newQuantityEntry.type]: newQuantityEntry.quantity,
                          },
                        }))
                        setNewQuantityEntry({ type: "", quantity: "" })
                      }}
                      className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-medium shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Quantity Display */}
                {Object.keys(quantityData.quantity || {}).length > 0 && (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-4 flex items-center">
                      <Activity className="h-5 w-5 mr-2 text-green-500" />
                      Selected Quantities
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {Object.entries(quantityData.quantity).map(([type, quantity]) => (
                        <div
                          key={type}
                          className="group flex justify-between items-center px-6 py-4 border border-gray-200 dark:border-gray-600 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-700 dark:to-gray-600 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105"
                        >
                          <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{type} Kg</div>
                          <div className="flex items-center gap-4 text-sm">
                            <span className="text-blue-600 dark:text-blue-400 font-bold">{quantity}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setQuantityData((prev) => {
                                  const updated = { ...prev.quantity }
                                  delete updated[type]
                                  return { ...prev, quantity: updated }
                                })
                              }
                              className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 text-xs font-medium hover:underline transition-colors duration-300"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Create Order Button */}
                <div className="flex justify-center pt-6">
                  <button
                    type="submit"
                    disabled={placeOrderMutation.isPending}
                    className="px-8 py-4 bg-gradient-to-r from-green-600 via-emerald-600 to-teal-600 hover:from-green-700 hover:via-emerald-700 hover:to-teal-700 text-white rounded-xl shadow-lg hover:shadow-2xl font-semibold transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center space-x-3">
                      {placeOrderMutation.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                          <span>Creating...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="h-5 w-5" />
                          <span>Create Order</span>
                        </>
                      )}
                    </div>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Enhanced Assign Delivery Agent Form */}
        <div className="animate-fade-in-up delay-200" id="assign-delivery-agent">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Assignment Header */}
            <div className="bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 p-6">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                  <Truck className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Assign Delivery Agent</h2>
                  <p className="text-blue-100">Connect orders with available delivery agents</p>
                </div>
              </div>
            </div>

            <div className="p-8">
              {/* Assignment Status Messages */}
              {assignMutation.isError && (
                <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 p-4 rounded-lg mb-6">
                  <p className="font-medium">Error assigning delivery agent. Please try again.</p>
                </div>
              )}

              {assignMutation.isSuccess && (
                <div className="bg-green-50 dark:bg-green-900/20 border-l-4 border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 p-4 rounded-lg mb-6">
                  <p className="font-medium">Delivery agent assigned successfully!</p>
                </div>
              )}

              <form onSubmit={handleAssignSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="group">
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Order</label>
                  <select
                    name="orderId"
                    value={assignData.orderId}
                    onChange={handleAssignChange}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-gray-700 dark:text-gray-300 text-sm bg-white dark:bg-gray-700 transition-all duration-300 hover:border-blue-300 dark:hover:border-blue-600"
                    required
                  >
                    <option value="">Select Order</option>
                    {orders
                      ?.filter((order) => order.status === "pending")
                      .map((order) => (
                        <option key={order._id} value={order._id}>
                          Order #{order._id.slice(-6)} - {order.consumer?.name || "Unknown Customer"}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="group">
                  <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                    Delivery Agent
                  </label>
                  <select
                    name="deliveryAgentId"
                    value={assignData.deliveryAgentId}
                    onChange={handleAssignChange}
                    className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-gray-700 dark:text-gray-300 text-sm bg-white dark:bg-gray-700 transition-all duration-300 hover:border-blue-300 dark:hover:border-blue-600"
                    required
                  >
                    <option value="">Select Delivery Agent</option>
                    {users?.map((agent) => (
                      <option key={agent._id} value={agent._id}>
                        {agent.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2 pt-4">
                  <button
                    type="submit"
                    disabled={assignMutation.isPending}
                    className="w-full md:w-auto px-8 py-4 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 hover:from-blue-700 hover:via-indigo-700 hover:to-purple-700 text-white rounded-xl shadow-lg hover:shadow-2xl font-semibold transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center justify-center space-x-3">
                      {assignMutation.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                          <span>Assigning...</span>
                        </>
                      ) : (
                        <>
                          <Truck className="h-5 w-5" />
                          <span>Assign Delivery Agent</span>
                        </>
                      )}
                    </div>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="animate-fade-in-up delay-300">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 px-8 py-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl shadow-lg">
                  <Package2 className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Orders</h2>
                  <p className="text-gray-600 dark:text-gray-400">
                    Monitor and manage order status
                  </p>
                </div>
              </div>
            </div>

            {ordersError && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 m-6">
                <p className="text-red-700 dark:text-red-400">
                  Error loading orders. Please try again.
                </p>
              </div>
            )}

            {orders.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-20 h-20 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Package2 className="h-10 w-10 text-gray-400 dark:text-gray-500" />
                </div>
                <p className="text-gray-500 dark:text-gray-400 text-lg">No orders found.</p>
                <p className="text-gray-400 dark:text-gray-500 text-sm mt-2">
                  Create your first order above to get started.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        {["Order ID", "Customer", "Delivery Agent", "Quantity", "Date", "Status"].map(
                          (header) => (
                            <th
                              key={header}
                              className="px-6 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-300 uppercase tracking-wider"
                            >
                              {header}
                            </th>
                          )
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {orders.map((order, index) => (
                        <tr
                          key={order._id}
                          onClick={() => setSelectedOrder(order)}
                          className="group hover:bg-gradient-to-r hover:from-gray-50 hover:to-gray-100 dark:hover:from-gray-700/50 dark:hover:to-gray-600/50 transition-all duration-300 cursor-pointer"
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-2">
                              <Package2 className="h-4 w-4 text-indigo-500" />
                              <span className="text-sm font-mono text-gray-600 dark:text-gray-300">
                                #{order._id.slice(-6)}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
                                <User className="h-4 w-4 text-white" />
                              </div>
                              <div>
                                <div className="font-semibold text-gray-900 dark:text-gray-100">
                                  {order.consumer?.name || "Unknown"}
                                </div>
                                <div className="text-xs text-gray-500 dark:text-gray-400">
                                  Customer
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            {order.deliveryAgent ? (
                              <div className="flex items-center space-x-2">
                                <Truck className="h-4 w-4 text-green-500" />
                                <span className="text-sm text-gray-600 dark:text-gray-300">
                                  {order.deliveryAgent?.name}
                                </span>
                              </div>
                            ) : (
                              <span className="text-sm text-gray-400 italic">Not assigned</span>
                            )}
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex flex-wrap gap-1">
                              {Object.entries(order.quantity).map(([key, value]) => (
                                <span
                                  key={key}
                                  className="inline-flex items-center px-2 py-1 rounded-md text-xs font-semibold bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                                >
                                  {key}: {value}
                                </span>
                              ))}
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-2">
                              <Calendar className="h-4 w-4 text-gray-400" />
                              <span className="text-sm text-gray-600 dark:text-gray-300">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeColor(
                                order.status
                              )}`}
                            >
                              {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="bg-gray-50 dark:bg-gray-700/50 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
                  <div className="flex justify-between items-center">
                    <button
                      onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                      disabled={page === 1}
                      className="group flex items-center space-x-2 px-4 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 hover:scale-105 disabled:hover:scale-100"
                    >
                      <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform duration-300" />
                      <span>Previous</span>
                    </button>

                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        Page <span className="font-semibold text-gray-900 dark:text-gray-100">{page}</span> of{" "}
                        <span className="font-semibold text-gray-900 dark:text-gray-100">{totalPages}</span>
                      </span>
                    </div>

                    <button
                      onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
                      disabled={page === totalPages}
                      className="group flex items-center space-x-2 px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 hover:scale-105 disabled:hover:scale-100"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-300" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>

        {/* Enhanced Modal */}
        {selectedOrder && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 dark:bg-gray-900/75 backdrop-blur-sm animate-fade-in">
            <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-2xl mx-4 border border-gray-200 dark:border-gray-700 overflow-hidden animate-scale-in">
              {/* Modal Header */}
              <div className="bg-gradient-to-r from-purple-500 via-indigo-500 to-blue-600 p-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                      <Package2 className="h-6 w-6 text-white" />
                    </div>
                    <div>
                      <h3 className="text-xl font-bold text-white">Order #{selectedOrder._id.slice(-6)}</h3>
                      <p className="text-purple-100">Order Details & Actions</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setSelectedOrder(null)}
                    className="p-2 bg-white/20 rounded-lg backdrop-blur-sm hover:bg-white/30 transition-colors duration-300"
                  >
                    <X className="h-5 w-5 text-white" />
                  </button>
                </div>
              </div>

              {/* Modal Content */}
              <div className="p-8 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                  <div className="space-y-4">
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                      <User className="h-5 w-5 text-blue-500" />
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-gray-100">Customer</p>
                        <p className="text-gray-600 dark:text-gray-300">
                          {selectedOrder.consumer?.name} ({selectedOrder.consumer?.phone})
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                      <MapPin className="h-5 w-5 text-green-500" />
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-gray-100">Address</p>
                        <p className="text-gray-600 dark:text-gray-300">{selectedOrder.consumer?.address}</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                      <Activity className="h-5 w-5 text-purple-500" />
                      <div>
                        <p className="font-semibold text-gray-900 dark:text-gray-100">Status</p>
                        <p className="text-gray-600 dark:text-gray-300">{selectedOrder.status}</p>
                      </div>
                    </div>

                    <div className="flex items-center space-x-3 p-3 bg-gray-50 dark:bg-gray-700 rounded-lg">
                      <IndianRupee className="h-5 w-5 text-orange-500" />
                     
                        {selectedOrder?.paymentHistory?.length > 0 ? (
                          <div>
                            <p className="text-gray-600 dark:text-gray-300">
                            <span className="font-semibold text-green-800">₹{selectedOrder.totalAmount}</span> with {selectedOrder.paymentHistory.length} payments 
                          </p>
                            {selectedOrder.paymentHistory.map((payment) => (
                              <p className="text-gray-600 dark:text-gray-300">
                                <span className="font-semibold text-green-600">₹{payment.amount}</span> via {payment.method} 
                              </p>
                            ))}
                        </div>
                        ) : (
                           <div>
                          <p className="text-gray-600 dark:text-gray-300">No payments yet</p>
                        </div>
                        )}
                       
                      
                    </div>
                  </div>
                </div>

                {/* Quantities Section */}
                <div>
                  <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mb-4 flex items-center">
                    <Package2 className="h-5 w-5 mr-2 text-blue-500" />
                    Cylinder Quantities
                  </h4>
                  <div className="grid grid-cols-2 gap-3">
                    {Object.entries(selectedOrder.originQuantity || {}).map(([key, value]) => {
                      const delivered = selectedOrder.quantity?.[key] || 0
                      const remaining = value - delivered
                      return (
                        <div
                          key={key}
                          className="flex justify-between items-center p-4 border border-gray-200 dark:border-gray-600 bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-gray-700 dark:to-gray-600 rounded-xl"
                        >
                          <span className="font-medium text-gray-800 dark:text-gray-200">Size {key}kg</span>
                          <div className="text-right">
                            <p className="text-sm text-gray-600 dark:text-gray-300">
                              {remaining} / {value}
                            </p>
                            <p className="text-xs text-gray-500 dark:text-gray-400">Delivered: {delivered}</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                  {selectedOrder.status === "pending" && (
                    <button
                      onClick={() => handleAdminAction("cancel")}
                      className="px-6 py-3 bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 text-white rounded-xl font-medium shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                    >
                      Cancel Order
                    </button>
                  )}

                  {selectedOrder.status === "assigned" && (
                    <button
                      onClick={() => handleAdminAction("unassign")}
                      className="px-6 py-3 bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600 text-white rounded-xl font-medium shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                    >
                      Unassign Agent
                    </button>
                  )}

                  {selectedOrder.status === "delivered" && !selectedOrder.isDone && (
                    <button
                      onClick={() => handleAdminAction("complete")}
                      className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white rounded-xl font-medium shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                    >
                      Mark as Complete
                    </button>
                  )}
                  {selectedOrder.status === "partial-delivery" && !selectedOrder.isDone && (
                    <button
                      onClick={() => handleAdminAction("delivered")}
                      className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white rounded-xl font-medium shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                    >
                      Mark as Delivered
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Orders
