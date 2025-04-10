"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import {  getInventoryHistory, updateInventory } from "../api"
import { Package2 } from "lucide-react"

const Invertory = () => {
  const queryClient = useQueryClient()

  const user = queryClient.getQueryData(["authAdmin"])

  const [selectedStatus, setSelectedStatus] = useState("")
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false)

  const [inventoryData, setInventoryData] = useState({
    filledCylinders: user.inventory.filled || {},
    emptyCylinders: user.inventory.empty || {},
  })

  const [orderInputs, setOrderInputs] = useState({})

  const {data:orders=[]} = useQuery({
    queryKey: ["inventoryHistory"],
    queryFn: () => getInventoryHistory(),
  })

  const updateMutation = useMutation({
    mutationFn: updateInventory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["authAdmin"] })
    },
  })

  const handleStatusChange = (e) => {
    setSelectedStatus(e.target.value)
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target
    if (selectedStatus === "empty" && inventoryData.emptyCylinders[name] < value) { 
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
      orderedAt: new Date().toLocaleString(),
      quantities: {},
    }

    Object.keys(orderInputs).forEach((key) => {
      if (key !== "date") {
        newOrder.quantities[key] = Number(orderInputs[key]) || 0
      }
    })

    updateMutation.mutate(newOrder)

    useQueryClient.invalidateQueries(["inventoryHistory"])
    setSelectedStatus("")
    setOrderInputs({})
    setIsConfirmModalOpen(false)
  }

  const todayStr = new Date().toISOString().split("T")[0]

  const sizes = Object.keys(inventoryData.filledCylinders)

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-6">Inventory Dashboard</h1>

      {/* Inventory Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
      {/* Filled Cylinders */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-start">
          <div className="p-3 rounded-full bg-blue-100 text-blue-600">
            <Package2 size={24} />
          </div>
          <div className="ml-4 w-full">
            <p className="text-sm text-gray-500 font-medium mb-4">Filled Cylinders</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {Object.keys(inventoryData.filledCylinders).map((key) => (
                <div
                  key={key}
                  className="flex items-center justify-between bg-blue-50 text-blue-700 px-4 py-2 rounded-lg shadow-sm text-sm font-medium"
                >
                  <span>{key} kg</span>
                  <span className="font-bold text-base">{inventoryData.filledCylinders[key]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Empty Cylinders */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-start">
          <div className="p-3 rounded-full bg-yellow-100 text-yellow-600">
            <Package2 size={24} />
          </div>
          <div className="ml-4 w-full">
            <p className="text-sm text-gray-500 font-medium mb-4">Empty Cylinders</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              {Object.keys(inventoryData.emptyCylinders).map((key) => (
                <div
                  key={key}
                  className="flex items-center justify-between bg-yellow-50 text-yellow-700 px-4 py-2 rounded-lg shadow-sm text-sm font-medium"
                >
                  <span>{key} kg</span>
                  <span className="font-bold text-base">{inventoryData.emptyCylinders[key]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>


      {/* Order Form */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <h2 className="text-lg font-semibold mb-4">Place Cylinder Order</h2>
        <form onSubmit={handleOrderSubmit}>
          <div className="mb-4">
            <p className="mb-2 font-medium text-gray-700">Select Cylinder Type:</p>
            <div className="flex items-center space-x-6">
              {["filled", "empty"].map((type) => (
                <label className="inline-flex items-center" key={type}>
                  <input
                    type="radio"
                    name="status"
                    value={type}
                    checked={selectedStatus === type}
                    onChange={handleStatusChange}
                    className="form-radio text-blue-600"
                  />
                  <span className="ml-2 capitalize">{type} Cylinder</span>
                </label>
              ))}
            </div>
          </div>

          {selectedStatus && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-4">
              {sizes.map((size) => (
                <div key={size}>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    {size}
                  </label>
                  <input
                    type="number"
                    name={size}
                    value={orderInputs[size] || ""}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                    min="0"
                    max={selectedStatus === "empty" ? inventoryData.emptyCylinders[size] : undefined}
                    required
                  />
                </div>
              ))}
              
            </div>
          )}
          <button
            type="submit"
            className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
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
                className="px-4 py-2 bg-green-600 text-white rounded-lg shadow-md hover:bg-green-700"
              >
                Yes, Confirm
              </button>
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 bg-gray-400 text-white rounded-lg shadow-md hover:bg-gray-500"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Orders Table */}
      <div className="bg-white rounded-lg shadow p-6 mt-8">
        <h2 className="text-lg font-semibold mb-4">Order Details</h2>
        {orders.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No orders placed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Cylinder Type</th>
                  {sizes.map((size) => (
                    <th key={size} className="px-6 py-3 text-left text-sm font-medium text-gray-500">
                      Quantity ({size})
                    </th>
                  ))}
                  <th className="px-6 py-3 text-left text-sm font-medium text-gray-500">Order Placed At</th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {orders.map((order, index) => (
                  <tr key={index}>
                    <td className="px-6 py-4 whitespace-nowrap">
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
                      <td key={size} className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                        {order.quantities[size] || 0}
                      </td>
                    ))}
                    
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{order.orderedAt.split("T")[0]}</td>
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
