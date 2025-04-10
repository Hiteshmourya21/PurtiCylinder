"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getDashboardData, updateInventory } from "../api"
import { Package2, RefreshCw } from "lucide-react"

const Invertory = () => {
  const queryClient = useQueryClient()

  // State for inventory data from server (unchanged from original)
  const [inventoryData, setInventoryData] = useState({
    filledCylinders: 0,
    emptyCylinders: 0,
  })

  // Order form state (note added "date" field)
  const [selectedStatus, setSelectedStatus] = useState("") // "filled" or "empty"
  const [orderInputs, setOrderInputs] = useState({
    "17": "",
    "19": "",
    "21": "",
    date: "",
  })
  const [orders, setOrders] = useState([]) // orders will be stored as an array of order objects
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false)

  // Fetch inventory data from server
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboardData"],
    queryFn: getDashboardData,
    onSuccess: (data) => {
      if (data?.inventory) {
        setInventoryData({
          filledCylinders: data.inventory.filledCylinders || 0,
          emptyCylinders: data.inventory.emptyCylinders || 0,
        })
      }
    },
  })

  // Update inventory mutation (you can decide when/how to use this)
  const updateMutation = useMutation({
    mutationFn: updateInventory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboardData"] })
    },
  })

  // Handlers for the radio button and inputs
  const handleStatusChange = (e) => {
    setSelectedStatus(e.target.value)
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setOrderInputs((prev) => ({ ...prev, [name]: value }))
  }

  // Handle order form submission (open confirmation modal)
  const handleOrderSubmit = (e) => {
    e.preventDefault()
    if (!selectedStatus) {
      alert("Please select a cylinder status.")
      return
    }

    // Validate date: user cannot select a future date
    const today = new Date().setHours(0, 0, 0, 0)
    const selectedDate = new Date(orderInputs.date).setHours(0, 0, 0, 0)
    if (selectedDate > today) {
      alert("You cannot select a future date. Please select today or a past date.")
      return
    }
    
    setIsConfirmModalOpen(true)
  }

  // Confirm order: add order details to table and optionally call the API
  const confirmOrder = () => {
    const order = {
      status: selectedStatus === "filled" ? "Filled Cylinder" : "Empty Cylinder",
      quantity17: Number(orderInputs["17"]) || 0,
      quantity19: Number(orderInputs["19"]) || 0,
      quantity21: Number(orderInputs["21"]) || 0,
      orderDate: orderInputs.date,
      orderedAt: new Date().toLocaleString(),
    }

    // Here you can integrate the updateInventory mutation if needed.
    // For example:
    // updateMutation.mutate(order)

    // For now, we just add the order to the table:
    setOrders((prev) => [...prev, order])

    // Reset form values
    setSelectedStatus("")
    setOrderInputs({ "17": "", "19": "", "21": "", date: "" })
    setIsConfirmModalOpen(false)
  }

  // Today's date in YYYY-MM-DD format for the max attribute
  const todayStr = new Date().toISOString().split("T")[0]

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Inventory Dashboard</h1>

      {/* Inventory Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-blue-100 text-blue-600">
              <Package2 size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500 font-medium">Filled Cylinders</p>
              <p className="text-2xl font-bold">{data?.inventory?.filledCylinders || 0}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-yellow-100 text-yellow-600">
              <Package2 size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500 font-medium">Empty Cylinders</p>
              <p className="text-2xl font-bold">{data?.inventory?.emptyCylinders || 0}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Cylinder Order Form */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">Place Cylinder Order</h2>
        <form onSubmit={handleOrderSubmit}>
          <div className="mb-4">
            <p className="mb-2 font-medium text-gray-700">Select Cylinder Type:</p>
            <div className="flex items-center space-x-6">
              <label className="inline-flex items-center">
                <input
                  type="radio"
                  name="status"
                  value="filled"
                  checked={selectedStatus === "filled"}
                  onChange={handleStatusChange}
                  className="form-radio text-blue-600"
                />
                <span className="ml-2">Filled Cylinder</span>
              </label>
              <label className="inline-flex items-center">
                <input
                  type="radio"
                  name="status"
                  value="empty"
                  checked={selectedStatus === "empty"}
                  onChange={handleStatusChange}
                  className="form-radio text-blue-600"
                />
                <span className="ml-2">Empty Cylinder</span>
              </label>
            </div>
          </div>

          {/* Input fields for cylinder sizes and date */}
          {selectedStatus && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
              {["17", "19", "21"].map((size) => (
                <div key={size}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {size}
                  </label>
                  <input
                    type="number"
                    name={size}
                    value={orderInputs[size]}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    min="0"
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
                  max={todayStr} // restrict future dates
                  required
                />
              </div>
            </div>
          )}
          <button
            type="submit"
            className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            Place Order
          </button>
        </form>
      </div>

      {/* Confirmation Modal */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-30 backdrop-blur-sm">
          <div className="bg-white p-6 rounded-xl shadow-xl w-96">
            <h2 className="text-lg font-semibold text-gray-800 text-center">
              Confirm Cylinder Order
            </h2>
            <p className="text-gray-600 text-center mt-2">
              Are you sure you want to place this order?
            </p>
            <div className="flex justify-center gap-4 mt-4">
              <button
                onClick={confirmOrder}
                className="px-4 py-2 bg-green-600 text-white rounded-lg shadow-md hover:bg-green-700 transition"
              >
                Yes, Confirm
              </button>
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 bg-gray-400 text-white rounded-lg shadow-md hover:bg-gray-500 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Order Details Table */}
      <div className="bg-white rounded-lg shadow p-6 mt-8">
        <h2 className="text-lg font-semibold mb-4">Order Details</h2>
        {orders.length === 0 ? (
          <p className="text-gray-500 text-center py-8">
            No orders placed yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Cylinder Type</th>
                  <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Quantity (17)</th>
                  <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Quantity (19)</th>
                  <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Quantity (21)</th>
                  <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Order Date</th>
                  <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Order Placed At</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {orders.map((order, index) => (
                  <tr key={index}>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{order.status}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{order.quantity17}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{order.quantity19}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{order.quantity21}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{order.orderDate}</td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{order.orderedAt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default Invertory
