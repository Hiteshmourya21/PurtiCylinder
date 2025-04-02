"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getDashboardData, updateInventory } from "../api"
import { Package2, RefreshCw } from "lucide-react"

const Inventory = () => {
  const queryClient = useQueryClient()
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [inventoryData, setInventoryData] = useState({
    filledCylinders: 0,
    emptyCylinders: 0,
  })

  // Fetch inventory data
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

  // Update inventory mutation
  const updateMutation = useMutation({
    mutationFn: updateInventory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboardData"] })
    },
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setInventoryData((prev) => ({ ...prev, [name]: Number.parseInt(value, 10) || 0 }))
  }


  const handleSubmit = (e) => {
    e.preventDefault();
    setIsModalOpen(true); // Open modal
  };

  const confirmUpdate = () => {
    updateMutation.mutate(inventoryData);
    setIsModalOpen(false);
  };

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Inventory Management</h1>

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

      {/* Update Inventory Form */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Update Inventory</h2>

        {updateMutation.isError && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            <p>Error updating inventory. Please try again.</p>
          </div>
        )}

        {updateMutation.isSuccess && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
            <p>Inventory updated successfully!</p>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Filled Cylinders</label>
              <input
                type="number"
                name="filledCylinders"
                value={inventoryData.filledCylinders}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Empty Cylinders</label>
              <input
                type="number"
                name="emptyCylinders"
                value={inventoryData.emptyCylinders}
                onChange={handleChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                min="0"
                required
              />
            </div>
          </div>
          <div className="mt-6">
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 flex items-center"
              disabled={updateMutation.isPending}
            >
              {updateMutation.isPending ? (
                <>
                  <RefreshCw className="animate-spin mr-2 h-4 w-4" />
                  Updating...
                </>
              ) : (
                "Update Inventory"
              )}
            </button>
          </div>
        </form>
        {isModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-30 backdrop-blur-sm">
          <div className="bg-white p-6 rounded-xl shadow-xl w-96">
            <h2 className="text-lg font-semibold text-gray-800 text-center">
              Confirm Inventory Update
            </h2>
            <p className="text-gray-600 text-center mt-2">
              Are you sure you want to update the inventory?
            </p>

            <div className="flex justify-center gap-4 mt-4">
              <button
                onClick={confirmUpdate}
                className="px-4 py-2 bg-green-600 text-white rounded-lg shadow-md hover:bg-green-700 transition"
              >
                Yes, Update
              </button>
              <button
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 bg-gray-400 text-white rounded-lg shadow-md hover:bg-gray-500 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Inventory History */}
      <div className="bg-white rounded-lg shadow p-6 mt-8">
        <h2 className="text-lg font-semibold mb-4">Inventory History</h2>
        <p className="text-gray-500 text-center py-8">Inventory history will be displayed here when available.</p>
      </div>
    </div>
  )
}

export default Inventory

