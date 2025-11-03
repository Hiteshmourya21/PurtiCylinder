"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getInventoryHistory, updateInventory } from "../api"
import { Package2, ArrowLeft, ArrowRight, Upload, TrendingUp, BarChart3, Calendar } from "lucide-react"
import { axiosInstance } from "../lib/axios"

const Inventory = () => {
  const queryClient = useQueryClient()
  const { data: user = {}, isLoading } = useQuery({
    queryKey: ["authAdmin"],
    queryFn: () => axiosInstance.get("/auth/me").then((res) => res.data),
    retry: false,
  })

  const [selectedStatus, setSelectedStatus] = useState("")
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [page, setPage] = useState(1)

  const [orderInputs, setOrderInputs] = useState({})

  const { data: orderData = { orders: [], totalPages: 1 } } = useQuery({
    queryKey: ["inventoryHistory", page],
    queryFn: () => getInventoryHistory(page),
    keepPreviousData: true,
  })

  const updateMutation = useMutation({
    mutationFn: updateInventory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventoryHistory"] })
      queryClient.invalidateQueries({ queryKey: ["authAdmin"] })
    },
  })

  const handleStatusChange = (e) => {
    setSelectedStatus(e.target.value)
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    if (selectedStatus === "empty" && user.inventory.empty[name] < value) {
      return
    }
    setOrderInputs((prev) => ({ ...prev, [name]: value }))
  }

  const handleOrderSubmit = (e) => {
    e.preventDefault()
    if (!selectedStatus) {
      alert("Please select a cylinder status.")
      return
    }

    const today = new Date().setHours(0, 0, 0, 0)
    const selectedDate = new Date(orderInputs.date).setHours(0, 0, 0, 0)
    if (selectedDate > today) {
      alert("You cannot select a future date. Please select today or a past date.")
      return
    }

    setIsConfirmModalOpen(true)
  }

  const confirmOrder = () => {
    const newOrder = {
      status: selectedStatus === "filled" ? "Filled Cylinder" : "Empty Cylinder",
      orderedAt: orderInputs.date,
      quantities: {},
    }

    Object.keys(orderInputs).forEach((key) => {
      if (key !== "date") {
        newOrder.quantities[key] = Number(orderInputs[key]) || 0
      }
    })

    updateMutation.mutate(newOrder)
    setSelectedStatus("")
    setOrderInputs({})
    setIsConfirmModalOpen(false)
  }

  const todayStr = new Date().toISOString().split("T")[0]
  const sizes = Object.keys(user.inventory?.filled || {})

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 dark:border-blue-800"></div>
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-blue-600 dark:border-blue-400 absolute inset-0"></div>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <div className="p-6 space-y-8">
        {/* Enhanced Header */}
        <div className="animate-fade-in-down" id="inventory">
          <div className="flex items-center space-x-4 mb-2">
            <div className="relative">
              <div className="p-4 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-600 rounded-2xl shadow-xl">
                <Package2 className="h-8 w-8 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white dark:border-gray-800 animate-pulse"></div>
            </div>
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                Inventory Management
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">Track and manage cylinder inventory levels</p>
            </div>
          </div>
        </div>

        {/* Enhanced Inventory Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 animate-fade-in-up delay-100">
          {/* Filled Cylinders Card */}
          <div className="group bg-white dark:bg-gray-800 rounded-3xl shadow-2xl p-8 transition-all duration-500 hover:shadow-3xl hover:scale-105 border border-gray-200 dark:border-gray-700 overflow-hidden relative">
            {/* Background Pattern */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-indigo-500/5 dark:from-blue-400/5 dark:to-indigo-400/5"></div>

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="p-4 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-2xl shadow-lg group-hover:scale-110 transition-transform duration-300">
                  <Package2 className="h-8 w-8 text-white" />
                </div>
                <div className="flex items-center space-x-2 bg-blue-100 dark:bg-blue-900/30 px-3 py-1 rounded-full">
                  <TrendingUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span className="text-blue-600 dark:text-blue-400 font-semibold text-sm">Active</span>
                </div>
              </div>

              <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-6">Filled Cylinders</h3>

              <div className="grid grid-cols-2 gap-4">
                {Object.keys(user.inventory?.filled || {}).map((key, index) => (
                  <div
                    key={key}
                    className="group/item bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 p-4 rounded-xl border border-blue-200 dark:border-blue-700 hover:shadow-lg transition-all duration-300 hover:scale-105"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center shadow-md group-hover/item:scale-110 transition-transform duration-300">
                          <span className="text-white text-sm font-bold">{key}</span>
                        </div>
                        <span className="text-gray-700 dark:text-gray-300 font-medium">{key} kg</span>
                      </div>
                      <span className="text-2xl font-bold text-blue-600 dark:text-blue-400 group-hover/item:scale-110 transition-transform duration-300">
                        {user.inventory.filled[key]}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Empty Cylinders Card */}
          <div className="group bg-white dark:bg-gray-800 rounded-3xl shadow-2xl p-8 transition-all duration-500 hover:shadow-3xl hover:scale-105 border border-gray-200 dark:border-gray-700 overflow-hidden relative">
            {/* Background Pattern */}
            <div className="absolute inset-0 bg-gradient-to-br from-red-500/5 to-orange-500/5 dark:from-red-400/5 dark:to-orange-400/5"></div>

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="p-4 bg-gradient-to-br from-red-500 to-orange-600 rounded-2xl shadow-lg group-hover:scale-110 transition-transform duration-300">
                  <Package2 className="h-8 w-8 text-white" />
                </div>
                <div className="flex items-center space-x-2 bg-red-100 dark:bg-red-900/30 px-3 py-1 rounded-full">
                  <BarChart3 className="h-4 w-4 text-red-600 dark:text-red-400" />
                  <span className="text-red-600 dark:text-red-400 font-semibold text-sm">Empty</span>
                </div>
              </div>

              <h3 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-6">Empty Cylinders</h3>

              <div className="grid grid-cols-2 gap-4">
                {Object.keys(user.inventory?.empty || {}).map((key, index) => (
                  <div
                    key={key}
                    className="group/item bg-gradient-to-br from-red-50 to-orange-50 dark:from-red-900/20 dark:to-orange-900/20 p-4 rounded-xl border border-red-200 dark:border-red-700 hover:shadow-lg transition-all duration-300 hover:scale-105"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-red-500 to-orange-600 rounded-lg flex items-center justify-center shadow-md group-hover/item:scale-110 transition-transform duration-300">
                          <span className="text-white text-sm font-bold">{key}</span>
                        </div>
                        <span className="text-gray-700 dark:text-gray-300 font-medium">{key} kg</span>
                      </div>
                      <span className="text-2xl font-bold text-red-600 dark:text-red-400 group-hover/item:scale-110 transition-transform duration-300">
                        {user.inventory.empty[key]}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Enhanced Order Form */}
        <div className="animate-fade-in-up delay-200">
          <div
            className={`bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border-2 transition-all duration-500 overflow-hidden ${
              selectedStatus === "filled"
                ? "border-blue-500 dark:border-blue-400 shadow-blue-200 dark:shadow-blue-900/50"
                : selectedStatus === "empty"
                  ? "border-red-500 dark:border-red-400 shadow-red-200 dark:shadow-red-900/50"
                  : "border-gray-200 dark:border-gray-700"
            }`}
          >
            {/* Form Header */}
            <div
              className={`p-6 cursor-pointer transition-all duration-300 ${
                selectedStatus === "filled"
                  ? "bg-gradient-to-r from-blue-500 to-indigo-600"
                  : selectedStatus === "empty"
                    ? "bg-gradient-to-r from-red-500 to-orange-600"
                    : "bg-gradient-to-r from-gray-500 to-gray-600"
              }`}
              onClick={() => setIsFormOpen(!isFormOpen)}
              id="stock-management"
            >
              <div className="flex justify-between items-center">
                <div className="flex items-center space-x-3">
                  <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                    <Upload className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Place Cylinder Order</h2>
                    <p className="text-white/80">Update your inventory levels</p>
                  </div>
                </div>
                <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                  <span className="text-white text-xl">{isFormOpen ? "▲" : "▼"}</span>
                </div>
              </div>
            </div>

            {isFormOpen && (
              <div className="p-8">
                <form onSubmit={handleOrderSubmit} className="space-y-6">
                  {/* Cylinder Type Selection */}
                  <div>
                    <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-4 flex items-center">
                      <Package2 className="h-5 w-5 mr-2 text-indigo-500" />
                      Select Cylinder Type
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <label
                        className={`group relative p-6 rounded-2xl border-2 cursor-pointer transition-all duration-300 ${
                          selectedStatus === "filled"
                            ? "border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20 shadow-lg"
                            : "border-gray-300 dark:border-gray-600 hover:border-blue-300 dark:hover:border-blue-600 hover:shadow-md"
                        }`}
                      >
                        <input
                          type="radio"
                          name="status"
                          value="filled"
                          checked={selectedStatus === "filled"}
                          onChange={handleStatusChange}
                          className="sr-only"
                        />
                        <div className="flex items-center space-x-4">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-300 ${
                              selectedStatus === "filled"
                                ? "bg-blue-500 text-white shadow-lg"
                                : "bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400"
                            }`}
                          >
                            <Package2 className="h-6 w-6" />
                          </div>
                          <div>
                            <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Filled Cylinder</h4>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              Add filled cylinders to inventory
                            </p>
                          </div>
                        </div>
                        {selectedStatus === "filled" && (
                          <div className="absolute top-2 right-2 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                            <span className="text-white text-xs">✓</span>
                          </div>
                        )}
                      </label>

                      <label
                        className={`group relative p-6 rounded-2xl border-2 cursor-pointer transition-all duration-300 ${
                          selectedStatus === "empty"
                            ? "border-red-500 dark:border-red-400 bg-red-50 dark:bg-red-900/20 shadow-lg"
                            : "border-gray-300 dark:border-gray-600 hover:border-red-300 dark:hover:border-red-600 hover:shadow-md"
                        }`}
                      >
                        <input
                          type="radio"
                          name="status"
                          value="empty"
                          checked={selectedStatus === "empty"}
                          onChange={handleStatusChange}
                          className="sr-only"
                        />
                        <div className="flex items-center space-x-4">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-300 ${
                              selectedStatus === "empty"
                                ? "bg-red-500 text-white shadow-lg"
                                : "bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400"
                            }`}
                          >
                            <Package2 className="h-6 w-6" />
                          </div>
                          <div>
                            <h4 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Empty Cylinder</h4>
                            <p className="text-sm text-gray-600 dark:text-gray-400">
                              Remove empty cylinders from inventory
                            </p>
                          </div>
                        </div>
                        {selectedStatus === "empty" && (
                          <div className="absolute top-2 right-2 w-6 h-6 bg-red-500 rounded-full flex items-center justify-center">
                            <span className="text-white text-xs">✓</span>
                          </div>
                        )}
                      </label>
                    </div>
                  </div>

                  {selectedStatus && (
                    <div className="space-y-6">
                      {/* Quantity Inputs */}
                      <div>
                        <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-4 flex items-center">
                          <BarChart3 className="h-5 w-5 mr-2 text-indigo-500" />
                          Enter Quantities
                        </h3>
                        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                          {sizes.map((size, index) => (
                            <div key={size} className="group" style={{ animationDelay: `${index * 50}ms` }}>
                              <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                                {size} kg
                              </label>
                              <div className="relative">
                                <input
                                  type="number"
                                  name={size}
                                  value={orderInputs[size] || "0"}
                                  onChange={handleInputChange}
                                  className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300 ${
                                    selectedStatus === "filled"
                                      ? "border-blue-300 dark:border-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400"
                                      : "border-red-300 dark:border-red-600 focus:ring-red-500 dark:focus:ring-red-400"
                                  }`}
                                  min="0"
                                  max={selectedStatus === "empty" ? user.inventory?.empty?.[size] : undefined}
                                  required
                                />
                                <div className="absolute inset-0 rounded-xl bg-gradient-to-r from-transparent via-transparent to-gray-50 dark:to-gray-700/20 opacity-0 group-hover:opacity-100 transition-opacity duration-300 pointer-events-none"></div>
                              </div>
                            </div>
                          ))}

                          {/* Date Input */}
                          <div className="group">
                            <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2 flex items-center">
                              <Calendar className="h-4 w-4 mr-1" />
                              Order Date
                            </label>
                            <input
                              type="date"
                              name="date"
                              value={orderInputs.date}
                              onChange={handleInputChange}
                              className={`w-full px-4 py-3 border rounded-xl focus:outline-none focus:ring-2 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300 ${
                                selectedStatus === "filled"
                                  ? "border-blue-300 dark:border-blue-600 focus:ring-blue-500 dark:focus:ring-blue-400"
                                  : "border-red-300 dark:border-red-600 focus:ring-red-500 dark:focus:ring-red-400"
                              }`}
                              max={todayStr}
                              required
                            />
                          </div>
                        </div>
                      </div>

                      {/* Submit Button */}
                      <div className="flex justify-center pt-4">
                        <button
                          type="submit"
                          className={`group px-8 py-4 rounded-xl font-semibold shadow-lg hover:shadow-2xl transform hover:scale-105 transition-all duration-300 text-white ${
                            selectedStatus === "filled"
                              ? "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                              : "bg-gradient-to-r from-red-600 to-orange-600 hover:from-red-700 hover:to-orange-700"
                          }`}
                        >
                          <div className="flex items-center space-x-3">
                            <Upload className="h-5 w-5 group-hover:rotate-12 transition-transform duration-300" />
                            <span>Update Inventory</span>
                          </div>
                        </button>
                      </div>
                    </div>
                  )}
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Enhanced Order History */}
        <div className="animate-fade-in-up delay-300" id="order-history">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* History Header */}
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 px-8 py-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl shadow-lg">
                  <BarChart3 className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Order History</h2>
                  <p className="text-gray-600 dark:text-gray-400">Track all inventory movements and updates</p>
                </div>
              </div>
            </div>

            {orderData?.orders?.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-20 h-20 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Package2 className="h-10 w-10 text-gray-400 dark:text-gray-500" />
                </div>
                <p className="text-gray-500 dark:text-gray-400 text-lg">No orders placed yet.</p>
                <p className="text-gray-400 dark:text-gray-500 text-sm mt-2">
                  Start by placing your first inventory order above.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className="bg-gray-50 dark:bg-gray-700/50">
                    <tr>
                      {["Cylinder Type", ...sizes.map((size) => `Quantity (${size}kg)`), "Order Date"].map((header) => (
                        <th
                          key={header}
                          className="px-6 py-4 text-left text-xs font-semibold text-gray-500 dark:text-gray-300 uppercase tracking-wider"
                        >
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {orderData?.orders?.map((order, index) => (
                      <tr
                        key={index}
                        className="group hover:bg-gradient-to-r hover:from-gray-50 hover:to-gray-100 dark:hover:from-gray-700/50 dark:hover:to-gray-600/50 transition-all duration-300"
                        style={{ animationDelay: `${index * 50}ms` }}
                      >
                        <td className="px-6 py-6">
                          <div className="flex items-center space-x-3">
                            <div
                              className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300 ${
                                order.status === "Filled Cylinder"
                                  ? "bg-gradient-to-br from-green-500 to-emerald-600"
                                  : "bg-gradient-to-br from-red-500 to-orange-600"
                              }`}
                            >
                              <Package2 className="h-5 w-5 text-white" />
                            </div>
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold shadow-lg ${
                                order.status === "Filled Cylinder"
                                  ? "bg-gradient-to-r from-green-400 to-emerald-500 text-white"
                                  : "bg-gradient-to-r from-red-400 to-orange-500 text-white"
                              }`}
                            >
                              <div className="w-2 h-2 bg-white rounded-full mr-2 animate-pulse"></div>
                              {order.status}
                            </span>
                          </div>
                        </td>
                        {sizes.map((size) => (
                          <td key={size} className="px-6 py-6">
                            <div className="flex items-center space-x-2">
                              <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-lg flex items-center justify-center">
                                <span className="text-blue-600 dark:text-blue-400 text-xs font-bold">{size}</span>
                              </div>
                              <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                                {order.quantities[size] || 0}
                              </span>
                            </div>
                          </td>
                        ))}
                        <td className="px-6 py-6">
                          <div className="flex items-center space-x-2">
                            <Calendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                            <span className="text-sm text-gray-600 dark:text-gray-300">
                              {order.orderedAt.split("T")[0]}
                            </span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                {/* Enhanced Pagination */}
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
                        <span className="font-semibold text-gray-900 dark:text-gray-100">{orderData.totalPages}</span>
                      </span>
                    </div>

                    <button
                      onClick={() => setPage((prev) => Math.min(prev + 1, orderData.totalPages))}
                      disabled={page === orderData.totalPages}
                      className="group flex items-center space-x-2 px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 hover:scale-105 disabled:hover:scale-100"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-300" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Enhanced Confirmation Modal */}
        {isConfirmModalOpen && (
          <div className="fixed inset-0 flex items-center justify-center bg-black/50 dark:bg-gray-900/75 backdrop-blur-sm z-50 animate-fade-in">
            <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl w-full max-w-md mx-4 border border-gray-200 dark:border-gray-700 overflow-hidden animate-scale-in">
              {/* Modal Header */}
              <div
                className={`p-6 ${
                  selectedStatus === "filled"
                    ? "bg-gradient-to-r from-blue-500 to-indigo-600"
                    : "bg-gradient-to-r from-red-500 to-orange-600"
                }`}
              >
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                    <Package2 className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">Confirm Cylinder Order</h2>
                    <p className="text-white/80">Please review your order details</p>
                  </div>
                </div>
              </div>

              {/* Modal Content */}
              <div className="p-6 text-center">
                <p className="text-gray-700 dark:text-gray-300 mb-6">
                  Are you sure you want to place this inventory order?
                </p>
                <div className="flex justify-center gap-4">
                  <button
                    onClick={confirmOrder}
                    className="px-6 py-3 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                  >
                    Yes, Confirm
                  </button>
                  <button
                    onClick={() => setIsConfirmModalOpen(false)}
                    className="px-6 py-3 bg-gradient-to-r from-gray-400 to-gray-500 hover:from-gray-500 hover:to-gray-600 text-white rounded-xl font-semibold shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export default Inventory
