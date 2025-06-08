"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getInventoryHistory, updateInventory } from "../api"
import { Package2, ArrowLeft, ArrowRight, Upload, User } from "lucide-react"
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
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-600 dark:border-blue-400"></div>
      </div>
    )
  }

  return (
    <div className="bg-gray-50 dark:bg-gray-900 min-h-screen p-6 transition-colors">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
            <User className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            Inventory
          </h1>
        </div>
      </div>

      {/* Inventory Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
        {/* Filled Cylinders */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
          <div className="flex items-start">
            <div className="p-3 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400">
              <Package2 size={24} />
            </div>
            <div className="ml-4 w-full">
              <p className="text-sm text-gray-600 dark:text-gray-400 font-medium mb-4">Filled Cylinder</p>
              <div className="grid grid-cols-2 gap-3">
                {Object.keys(user.inventory?.filled || {}).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 text-blue-600 dark:text-blue-400 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-gray-100 dark:hover:bg-gray-600"
                  >
                    <span>{key} kg</span>
                    <span className="font-bold">{user.inventory.filled[key]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Empty Cylinders */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
          <div className="flex items-start">
            <div className="p-3 rounded-full bg-red-100 dark:bg-red-900 text-red-600 dark:text-red-400">
              <Package2 size={24} />
            </div>
            <div className="ml-4 w-full">
              <p className="text-sm text-gray-600 dark:text-gray-400 font-medium mb-4">Empty Cylinder</p>
              <div className="grid grid-cols-2 gap-3">
                {Object.keys(user.inventory?.empty || {}).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between bg-gray-50 dark:bg-gray-700 text-red-600 dark:text-red-400 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-gray-100 dark:hover:bg-gray-600"
                  >
                    <span>{key} kg</span>
                    <span className="font-bold">{user.inventory.empty[key]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Order Form */}
      <div
        className={`bg-white dark:bg-gray-800 rounded-xl shadow-md p-5 mb-8 transition-all hover:shadow-lg border-2 ${
          selectedStatus === "filled"
            ? "border-blue-500 dark:border-blue-400"
            : selectedStatus === "empty"
              ? "border-red-500 dark:border-red-400"
              : "border-transparent"
        }`}
      >
        <div className="flex justify-between items-center cursor-pointer" onClick={() => setIsFormOpen(!isFormOpen)}>
          <div className="flex items-center">
            <div
              className={`w-8 h-8 rounded-full flex items-center justify-center mr-3 ${
                selectedStatus === "filled"
                  ? "bg-blue-100 dark:bg-blue-900"
                  : selectedStatus === "empty"
                    ? "bg-red-100 dark:bg-red-900"
                    : "bg-blue-100 dark:bg-blue-900"
              }`}
            >
              <Upload
                className={`w-4 h-4 ${
                  selectedStatus === "filled"
                    ? "text-blue-600 dark:text-blue-400"
                    : selectedStatus === "empty"
                      ? "text-red-600 dark:text-red-400"
                      : "text-blue-600 dark:text-blue-400"
                }`}
              />
            </div>
            <h2
              className={`text-lg font-semibold ${
                selectedStatus === "filled"
                  ? "text-blue-600 dark:text-blue-400"
                  : selectedStatus === "empty"
                    ? "text-red-600 dark:text-red-400"
                    : "text-gray-800 dark:text-gray-100"
              }`}
            >
              Place Cylinder Order
            </h2>
          </div>
          <span className="text-gray-500 dark:text-gray-400">{isFormOpen ? "▲" : "▼"}</span>
        </div>
        {isFormOpen && (
          <form onSubmit={handleOrderSubmit} className="mt-4">
            <div className="mb-4">
              <p className="mb-2 font-medium text-gray-700 dark:text-gray-300">Select Cylinder Type:</p>
              <div className="flex items-center space-x-6">
                <label
                  className={`inline-flex items-center p-3 rounded-lg border ${
                    selectedStatus === "filled"
                      ? "border-blue-500 dark:border-blue-400 bg-blue-50 dark:bg-blue-900/20"
                      : "border-gray-300 dark:border-gray-600"
                  }`}
                >
                  <input
                    type="radio"
                    name="status"
                    value="filled"
                    checked={selectedStatus === "filled"}
                    onChange={handleStatusChange}
                    className="form-radio text-blue-600 dark:text-blue-400 focus:ring-blue-500 dark:focus:ring-blue-400"
                  />
                  <span className="ml-2 text-gray-700 dark:text-gray-300">Filled Cylinder</span>
                </label>
                <label
                  className={`inline-flex items-center p-3 rounded-lg border ${
                    selectedStatus === "empty"
                      ? "border-red-500 dark:border-red-400 bg-red-50 dark:bg-red-900/20"
                      : "border-gray-300 dark:border-gray-600"
                  }`}
                >
                  <input
                    type="radio"
                    name="status"
                    value="empty"
                    checked={selectedStatus === "empty"}
                    onChange={handleStatusChange}
                    className="form-radio text-red-600 dark:text-red-400 focus:ring-red-500 dark:focus:ring-red-400"
                  />
                  <span className="ml-2 text-gray-700 dark:text-gray-300">Empty Cylinder</span>
                </label>
              </div>
            </div>

            {selectedStatus && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
                {sizes.map((size) => (
                  <div key={size}>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{size}</label>
                    <input
                      type="number"
                      name={size}
                      value={orderInputs[size] || "0"}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
                      min="0"
                      max={selectedStatus === "empty" ? user.inventory?.empty?.[size] : undefined}
                      required
                    />
                  </div>
                ))}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Order Date</label>
                  <input
                    type="date"
                    name="date"
                    value={orderInputs.date}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
                    max={todayStr}
                    required
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className={`px-4 py-2 text-white rounded-md transition-colors text-sm font-medium ${
                selectedStatus === "filled"
                  ? "bg-blue-600 dark:bg-blue-500 hover:bg-blue-700 dark:hover:bg-blue-600"
                  : selectedStatus === "empty"
                    ? "bg-red-600 dark:bg-red-500 hover:bg-red-700 dark:hover:bg-red-600"
                    : "bg-blue-600 dark:bg-blue-500 hover:bg-blue-700 dark:hover:bg-blue-600"
              }`}
            >
              Update Inventory
            </button>
          </form>
        )}
      </div>

      {/* Order Details Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
        <div className="flex items-center mb-4">
          <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center mr-3">
            <Package2 className="w-4 h-4" />
          </div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Order Details</h2>
        </div>
        {orderData?.orders?.length === 0 ? (
          <p className="text-gray-500 dark:text-gray-400 text-center py-8">No orders placed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Cylinder Type
                  </th>
                  {sizes.map((size) => (
                    <th
                      key={size}
                      className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
                    >
                      Quantity ({size})
                    </th>
                  ))}
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Order Placed At
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {orderData?.orders?.map((order, index) => (
                  <tr key={index} className="hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          order.status === "Filled Cylinder"
                            ? "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-300"
                            : "bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-300"
                        }`}
                      >
                        {order.status === "Filled Cylinder" ? (
                          <div className="w-2 h-2 rounded-full bg-green-500 dark:bg-green-400 mr-1"></div>
                        ) : (
                          <div className="w-2 h-2 rounded-full bg-red-500 dark:bg-red-400 mr-1"></div>
                        )}
                        {order.status}
                      </span>
                    </td>
                    {sizes.map((size) => (
                      <td key={size} className="px-4 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                        {order.quantities[size] || 0}
                      </td>
                    ))}
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                      {order.orderedAt.split("T")[0]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-between items-center mt-4">
              <button
                onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                disabled={page === 1}
                className="bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 px-3 py-2 rounded-md hover:bg-gray-100 dark:hover:bg-gray-600 focus:outline-none disabled:opacity-50 transition-colors"
              >
                <ArrowLeft className="h-4 w-4 inline-block mr-1" /> Previous Page
              </button>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                Page {page} of {orderData.totalPages}
              </span>
              <button
                onClick={() => setPage((prev) => Math.min(prev + 1, orderData.totalPages))}
                disabled={page === orderData.totalPages}
                className="bg-blue-600 dark:bg-blue-500 text-white px-3 py-2 rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none disabled:opacity-50 transition-colors"
              >
                Next Page <ArrowRight className="h-4 w-4 inline-block ml-1" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-500 dark:bg-gray-900 bg-opacity-50 dark:bg-opacity-75 backdrop-blur-sm z-50">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-xl shadow-2xl w-full max-w-md border dark:border-gray-700">
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 text-center">
              Confirm Cylinder Order
            </h2>
            <p className="text-gray-700 dark:text-gray-300 text-center mt-2">
              Are you sure you want to place this order?
            </p>
            <div className="flex justify-center gap-4 mt-6">
              <button
                onClick={confirmOrder}
                className="px-4 py-2 bg-green-600 dark:bg-green-500 text-white rounded-lg hover:bg-green-700 dark:hover:bg-green-600 transition-colors text-sm font-medium"
              >
                Yes, Confirm
              </button>
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 bg-gray-300 dark:bg-gray-600 text-gray-800 dark:text-white rounded-lg hover:bg-gray-400 dark:hover:bg-gray-500 transition-colors text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default Inventory
