"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getInventoryHistory, updateInventory } from "../api"
import { Package2 } from "lucide-react"
import {axiosInstance} from "../lib/axios"

const Inventory = () => {
  const queryClient = useQueryClient()
  const { data: user = {}, isLoading } = useQuery({
     queryKey: ["authAdmin"],
     queryFn: () => axiosInstance.get("/auth/me").then((res) => res.data),
     retry: false, 
    })

  const [selectedStatus, setSelectedStatus] = useState("")
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false) // New state for form toggle
  const [page, setPage] = useState(1)



  const [orderInputs, setOrderInputs] = useState({})

  const {data: orderData = { orders: [], totalPages: 1 }} = useQuery({
    queryKey: ["inventoryHistory",page],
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
  const sizes = Object.keys(user.inventory.filled)


  if(isLoading){
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto">
      <h1 className="text-2xl sm:text-3xl font-bold mb-6 text-gray-800">Inventory Dashboard</h1>

      {/* Inventory Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
        {/* Filled Cylinders */}
        <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
          <div className="flex items-start">
            <div className="p-3 rounded-full bg-blue-100 text-blue-600">
              <Package2 size={24} />
            </div>
            <div className="ml-4 w-full">
              <p className="text-sm text-gray-600 font-medium mb-4">Filled Cylinders</p>
              <div className="grid grid-cols-2 gap-3">
                {Object.keys(user.inventory.filled).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between bg-blue-50 text-blue-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-blue-100"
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
        <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
          <div className="flex items-start">
            <div className="p-3 rounded-full bg-yellow-100 text-yellow-600">
              <Package2 size={24} />
            </div>
            <div className="ml-4 w-full">
              <p className="text-sm text-gray-600 font-medium mb-4">Empty Cylinders</p>
              <div className="grid grid-cols-2 gap-3">
                {Object.keys(user.inventory.empty).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between bg-yellow-50 text-yellow-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-yellow-100"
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
      <div className="bg-white rounded-xl shadow-md p-5 mb-8 transition-all hover:shadow-lg">
        <div
          className="flex justify-between items-center cursor-pointer"
          onClick={() => setIsFormOpen(!isFormOpen)}
        >
          <h2 className="text-lg font-semibold text-gray-800">Place Cylinder Order</h2>
          <span className="text-gray-500">{isFormOpen ? "▲" : "▼"}</span>
        </div>
        {isFormOpen && (
          <form onSubmit={handleOrderSubmit} className="mt-4">
            <div className="mb-4">
              <p className="mb-2 font-medium text-gray-700">Select Cylinder Type:</p>
              <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-3 sm:space-y-0 sm:space-x-6">
                {["filled", "empty"].map((type) => (
                  <label className="inline-flex items-center" key={type}>
                    <input
                      type="radio"
                      name="status"
                      value={type}
                      checked={selectedStatus === type}
                      onChange={handleStatusChange}
                      className="form-radio text-blue-600 focus:ring-blue-500"
                    />
                    <span className="ml-2 capitalize text-gray-700">{type} Cylinder</span>
                  </label>
                ))}
              </div>
            </div>

            {selectedStatus && (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-4">
                {sizes.map((size) => (
                  <div key={size}>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      {size}
                    </label>
                    <input
                      type="number"
                      name={size}
                      value={orderInputs[size] || "0"}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                      min="0"
                      max={selectedStatus === "empty" ? user.inventory.empty[size] : undefined}
                      
                      required
                    />
                  </div>
                ))}
                <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Order Date
                </label>
                <input
                  type="date"
                  name="date"
                  value={orderInputs.date}
                  onChange={handleInputChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  max={todayStr} 
                  required
                />
              </div>
              </div>
              
            )}
              
            <button
              type="submit"
              className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Update Inventory
            </button>
          </form>
        )}
      </div>

      {/* Confirmation Modal */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-50 backdrop-blur-sm">
          <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-md">
            <h2 className="text-lg font-semibold text-gray-800 text-center">
              Confirm Cylinder Order
            </h2>
            <p className="text-gray-600 text-center mt-2">
              Are you sure you want to place this order?
            </p>
            <div className="flex justify-center gap-4 mt-6">
              <button
                onClick={confirmOrder}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                Yes, Confirm
              </button>
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
        <h2 className="text-lg font-semibold mb-4 text-gray-800">Order Details</h2>
        {orderData?.orders?.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No orders placed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Cylinder Type</th>
                  {sizes.map((size) => (
                    <th key={size} className="px-4 py-3 text-left text-sm font-medium text-gray-500">
                      Quantity ({size})
                    </th>
                  ))}
                  <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Order Placed At</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {orderData?.orders?.map((order, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-4 py-4 whitespace-nowrap">
                      <span
                        className={`inline-block px-3 py-1 text-sm font-semibold rounded-full ${
                          order.status === "Filled Cylinder"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    {sizes.map((size) => (
                      <td key={size} className="px-4 py-4 whitespace-nowrap text-sm text-gray-700">
                        {order.quantities[size] || 0}
                      </td>
                    ))}
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-700">
                      {order.orderedAt.split("T")[0]}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="flex justify-between items-center mt-4 px-2">
            <button
              onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
              disabled={page === 1}
              className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
            >
              Previous
            </button>

            <span className="text-sm text-gray-600">Page {page} of {orderData.totalPages}</span>

            <button
              onClick={() => setPage((prev) => Math.min(prev + 1, orderData.totalPages))}
              disabled={page === orderData.totalPages}
              className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
            >
              Next
            </button>
          </div>

          </div>
        )}
      </div>
    </div>
  )
}

export default Inventory