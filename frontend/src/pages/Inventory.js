"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getInventoryHistory, updateInventory } from "../api";
import { Package2, Bell, ArrowLeft, ArrowRight, Upload } from "lucide-react";
import { axiosInstance } from "../lib/axios";

const Inventory = () => {
  const queryClient = useQueryClient();
  const { data: user = {}, isLoading } = useQuery({
    queryKey: ["authAdmin"],
    queryFn: () => axiosInstance.get("/auth/me").then((res) => res.data),
    retry: false,
  });

  const [selectedStatus, setSelectedStatus] = useState("");
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [page, setPage] = useState(1);

  const [orderInputs, setOrderInputs] = useState({});

  const { data: orderData = { orders: [], totalPages: 1 } } = useQuery({
    queryKey: ["inventoryHistory", page],
    queryFn: () => getInventoryHistory(page),
    keepPreviousData: true,
  });

  const updateMutation = useMutation({
    mutationFn: updateInventory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventoryHistory"] });
      queryClient.invalidateQueries({ queryKey: ["authAdmin"] });
    },
  });

  const handleStatusChange = (e) => {
    setSelectedStatus(e.target.value);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    if (selectedStatus === "empty" && user.inventory.empty[name] < value) {
      return;
    }
    setOrderInputs((prev) => ({ ...prev, [name]: value }));
  };

  const handleOrderSubmit = (e) => {
    e.preventDefault();
    if (!selectedStatus) {
      alert("Please select a cylinder status.");
      return;
    }

    const today = new Date().setHours(0, 0, 0, 0);
    const selectedDate = new Date(orderInputs.date).setHours(0, 0, 0, 0);
    if (selectedDate > today) {
      alert("You cannot select a future date. Please select today or a past date.");
      return;
    }

    setIsConfirmModalOpen(true);
  };

  const confirmOrder = () => {
    const newOrder = {
      status: selectedStatus === "filled" ? "Filled Cylinder" : "Empty Cylinder",
      orderedAt: orderInputs.date,
      quantities: {},
    };

    Object.keys(orderInputs).forEach((key) => {
      if (key !== "date") {
        newOrder.quantities[key] = Number(orderInputs[key]) || 0;
      }
    });

    updateMutation.mutate(newOrder);
    setSelectedStatus("");
    setOrderInputs({});
    setIsConfirmModalOpen(false);
  };

  const todayStr = new Date().toISOString().split("T")[0];
  const sizes = Object.keys(user.inventory?.filled || {});

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen bg-[#F7F8FA]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#1E3A8A]"></div>
      </div>
    );
  }

  return (
    <div className="bg-[#F7F8FA] min-h-screen p-6">
      {/* Top Bar */}
      <div className="bg-white rounded-lg shadow p-6 mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#24272A]">Inventory</h1>
          <p className="text-sm text-[#6B7280]">29 - 25 March, 2025</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Search anything you want"
              className="bg-[#F7F8FA] border border-[#D1D5DB] rounded-md py-2 px-3 w-64 focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
            />
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-[#E0F2F7] flex items-center justify-center">
              <Upload className="w-4 h-4 text-[#06B6D4]" />
            </div>
            <span className="text-sm font-medium text-[#24272A]">test Agency</span>
          </div>
          <button className="relative">
            <Bell className="w-5 h-5 text-[#6B7280]" />
          </button>
        </div>
      </div>

      {/* Inventory Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
        {/* Filled Cylinders */}
        <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
          <div className="flex items-start">
            <div className="p-3 rounded-full bg-[#E0F2F7] text-[#1E3A8A]">
              <Package2 size={24} />
            </div>
            <div className="ml-4 w-full">
              <p className="text-sm text-[#6B7280] font-medium mb-4">Filled Cylinder</p>
              <div className="grid grid-cols-2 gap-3">
                {Object.keys(user.inventory?.filled || {}).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between bg-[#F9FAFB] text-[#1E3A8A] px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-[#E5E7EB]"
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
            <div className="p-3 rounded-full bg-[#FEE2E2] text-[#DC2626]">
              <Package2 size={24} />
            </div>
            <div className="ml-4 w-full">
              <p className="text-sm text-[#806b6b] font-medium mb-4">Empty Cylinder</p>
              <div className="grid grid-cols-2 gap-3">
                {Object.keys(user.inventory?.empty || {}).map((key) => (
                  <div
                    key={key}
                    className="flex items-center justify-between bg-[#F9FAFB] text-[#DC2626] px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-[#E5E7EB]"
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
      <div className={`bg-white rounded-xl shadow-md p-5 mb-8 transition-all hover:shadow-lg border-2 ${
        selectedStatus === "filled" ? "border-blue-500" 
        : selectedStatus === "empty" ? "border-red-500" 
        : "border-transparent"
      }`}>
        <div
          className="flex justify-between items-center cursor-pointer"
          onClick={() => setIsFormOpen(!isFormOpen)}
        >
          <div className="flex items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center mr-3 ${
              selectedStatus === "filled" ? "bg-blue-100" 
              : selectedStatus === "empty" ? "bg-red-100" 
              : "bg-[#E0F2F7]"
            }`}>
              <Upload className={`w-4 h-4 ${
                selectedStatus === "filled" ? "text-blue-600" 
                : selectedStatus === "empty" ? "text-red-600" 
                : "text-[#1E3A8A]"
              }`} />
            </div>
            <h2 className={`text-lg font-semibold ${
              selectedStatus === "filled" ? "text-blue-600" 
              : selectedStatus === "empty" ? "text-red-600" 
              : "text-[#24272A]"
            }`}>
              Place Cylinder Order
            </h2>
          </div>
          <span className="text-gray-500">{isFormOpen ? "▲" : "▼"}</span>
        </div>
        {isFormOpen && (
          <form onSubmit={handleOrderSubmit} className="mt-4">
            <div className="mb-4">
              <p className="mb-2 font-medium text-[#4B5563]">Select Cylinder Type:</p>
              <div className="flex items-center space-x-6">
                <label className={`inline-flex items-center p-3 rounded-lg border ${
                  selectedStatus === "filled" ? "border-blue-500 bg-blue-50" : "border-gray-300"
                }`}>
                  <input
                    type="radio"
                    name="status"
                    value="filled"
                    checked={selectedStatus === "filled"}
                    onChange={handleStatusChange}
                    className="form-radio text-[#1E3A8A] focus:ring-[#1E3A8A]"
                  />
                  <span className="ml-2 text-[#4B5563]">Filled Cylinder</span>
                </label>
                <label className={`inline-flex items-center p-3 rounded-lg border ${
                  selectedStatus === "empty" ? "border-red-500 bg-red-50" : "border-gray-300"
                }`}>
                  <input
                    type="radio"
                    name="status"
                    value="empty"
                    checked={selectedStatus === "empty"}
                    onChange={handleStatusChange}
                    className="form-radio text-[#DC2626] focus:ring-[#DC2626]"
                  />
                  <span className="ml-2 text-[#4B5563]">Empty Cylinder</span>
                </label>
              </div>
            </div>

            {selectedStatus && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-4">
                {sizes.map((size) => (
                  <div key={size}>
                    <label className="block text-sm font-medium text-[#4B5563] mb-1">
                      {size}
                    </label>
                    <input
                      type="number"
                      name={size}
                      value={orderInputs[size] || "0"}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
                      min="0"
                      max={selectedStatus === "empty" ? user.inventory?.empty?.[size] : undefined}
                      required
                    />
                  </div>
                ))}
                <div>
                  <label className="block text-sm font-medium text-[#4B5563] mb-1">
                    Order Date
                  </label>
                  <input
                    type="date"
                    name="date"
                    value={orderInputs.date}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2 border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
                    max={todayStr}
                    required
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              className={`px-4 py-2 text-white rounded-md transition-colors text-sm font-medium ${
                selectedStatus === "filled" ? "bg-blue-600 hover:bg-blue-700" 
                : selectedStatus === "empty" ? "bg-red-600 hover:bg-red-700" 
                : "bg-[#1E3A8A] hover:bg-[#2C5282]"
              }`}
            >
              Update Inventory
            </button>
          </form>
        )}
      </div>

      {/* Order Details Table */}
      <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
        <div className="flex items-center mb-4">
          <div className="w-8 h-8 rounded-full bg-[#E0F2F7] text-[#1E3A8A] flex items-center justify-center mr-3">
            <Package2 className="w-4 h-4" />
          </div>
          <h2 className="text-lg font-semibold text-[#24272A]">Order Details</h2>
        </div>
        {orderData?.orders?.length === 0 ? (
          <p className="text-gray-500 text-center py-8">No orders placed yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#D1D5DB]">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Cylinder Type
                  </th>
                  {sizes.map((size) => (
                    <th key={size} className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                      Quantity ({size})
                    </th>
                  ))}
                  <th className="px-4 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Order Placed At
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-[#D1D5DB]">
                {orderData?.orders?.map((order, index) => (
                  <tr key={index} className="hover:bg-gray-50">
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          order.status === "Filled Cylinder" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"
                        }`}
                      >
                        {order.status === "Filled Cylinder" ? (
                          <div className="w-2 h-2 rounded-full bg-green-500 mr-1"></div>
                        ) : (
                          <div className="w-2 h-2 rounded-full bg-red-500 mr-1"></div>
                        )}
                        {order.status}
                      </span>
                    </td>
                    {sizes.map((size) => (
                      <td key={size} className="px-4 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                        {order.quantities[size] || 0}
                      </td>
                    ))}
                    <td className="px-4 py-4 whitespace-nowrap text-sm text-[#4B5563]">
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
                className="bg-white border border-[#D1D5DB] text-[#4B5563] px-3 py-2 rounded-md hover:bg-gray-100 focus:outline-none disabled:opacity-50"
              >
                <ArrowLeft className="h-4 w-4 inline-block mr-1" /> Previous Page
              </button>
              <span className="text-sm text-[#6B7280]">Page {page} of {orderData.totalPages}</span>
              <button
                onClick={() => setPage((prev) => Math.min(prev + 1, orderData.totalPages))}
                disabled={page === orderData.totalPages}
                className="bg-[#1E3A8A] text-white px-3 py-2 rounded-md hover:bg-[#2C5282] focus:outline-none disabled:opacity-50"
              >
                Next Page <ArrowRight className="h-4 w-4 inline-block ml-1" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Confirmation Modal */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-50 backdrop-blur-sm z-50">
          <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-md">
            <h2 className="text-lg font-semibold text-[#24272A] text-center">
              Confirm Cylinder Order
            </h2>
            <p className="text-[#4B5563] text-center mt-2">
              Are you sure you want to place this order?
            </p>
            <div className="flex justify-center gap-4 mt-6">
              <button
                onClick={confirmOrder}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
              >
                Yes, Confirm
              </button>
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 bg-gray-300 text-white rounded-lg hover:bg-gray-400 transition-colors text-sm font-medium"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
export default Inventory;
