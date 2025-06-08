"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getOrders,
  getUsers,
  assignDeliveryAgent,
  setOrderCompleteStatus,
} from "../api";
import {
  Package2,
  Truck,
  User,
  Calendar,
  MapPin,
  X,
  IndianRupee,
  Bell,
} from "lucide-react";

const Orders = () => {
  const queryClient = useQueryClient();
  const [assignData, setAssignData] = useState({ orderId: "", deliveryAgentId: "" });
  const [selectedOrder, setSelectedOrder] = useState(null);

  const {
    data: orders,
    isLoading: ordersLoading,
    error: ordersError,
  } = useQuery({ queryKey: ["orders"], queryFn: getOrders });

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: getUsers,
    select: (data) => data.filter((user) => user.role === "delivery_agent"),
  });

  const assignMutation = useMutation({
    mutationFn: assignDeliveryAgent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] });
      setAssignData({ orderId: "", deliveryAgentId: "" });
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

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 text-yellow-800";
      case "assigned":
        return "bg-blue-100 text-blue-800";
      case "in-transit":
        return "bg-purple-100 text-purple-800";
      case "delivered":
        return "bg-green-100 text-green-800";
      case "partial-delivery":
        return "bg-orange-100 text-orange-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const calculateRemaining = (originQuantity, quantity) => {
    const result = {};
    for (let key in originQuantity) {
      result[key] = originQuantity[key] - (quantity[key] || 0);
    }
    return result;
  };

  const handleAdminAction = async (action) => {
    try {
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
      alert("Something went wrong : ", error);
    }
  };

  return (
    <div className="bg-[#F7F8FA] min-h-screen p-6">
      {/* Top Bar */}
      <div className="bg-white rounded-lg shadow p-6 mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#24272A]">Orders</h1>
          <p className="text-sm text-[#6B7280]">29 - 25 March, 2025</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Search anything you want"
              className="bg-[#F7F8FA] border border-[#D1D5DB] rounded-md py-2 px-3 w-64 focus:outline-none focus:border-[#6366F1]"
            />
            {/* You might want to add a search icon here */}
          </div>
          <div className="flex items-center space-x-2">
            <div className="w-8 h-8 rounded-full bg-[#E0F2F7] flex items-center justify-center">
              <User className="w-4 h-4 text-[#06B6D4]" />
            </div>
            <span className="text-sm font-medium text-[#24272A]">test Agency</span>
          </div>
          <button className="relative">
            <Bell className="w-5 h-5 text-[#6B7280]" />
            {/* You might want to add a notification badge here */}
          </button>
        </div>
      </div>

      {/* Assign Delivery Agent Form */}
      <div className="bg-white rounded-lg shadow p-6 mb-8">
        <div className="flex items-center mb-4">
          <div className="w-8 h-8 rounded-full bg-[#E0F2F7] flex items-center justify-center mr-3">
            <Truck className="w-4 h-4 text-[#06B6D4]" />
          </div>
          <h2 className="text-lg font-semibold text-[#24272A]">Assign Delivery Agent</h2>
        </div>

      {/* ASSIGN DELIVERY AGENT */}
      <div className="bg-white rounded-xl border border-gray-200 p-6 mb-8">
        <div className="flex items-center mb-4">
          <span className="bg-blue-100 rounded-full p-2 mr-3">
            <Truck className="w-6 h-6 text-blue-500" />
          </span>
          <span className="text-lg font-semibold text-[#22223B] font-poppins">Assign Delivery Agent</span>
        </div>
        {assignMutation.isError && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            <p>Error assigning delivery agent. Please try again.</p>
          </div>
        )}
        {assignMutation.isSuccess && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
            <p>Delivery agent assigned successfully!</p>
          </div>
        )}

        <form onSubmit={handleAssignSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-[#6B7280] mb-1">Order</label>
            <div className="relative">
              <select
                name="orderId"
                value={assignData.orderId}
                onChange={handleAssignChange}
                className="w-full px-3 py-2 border border-[#D1D5DB] rounded-md shadow-sm focus:outline-none focus:border-[#6366F1] text-[#4B5563] text-sm"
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
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#6B7280] mb-1">Delivery Agent</label>
            <div className="relative">
              <select
                name="deliveryAgentId"
                value={assignData.deliveryAgentId}
                onChange={handleAssignChange}
                className="w-full px-3 py-2 border border-[#D1D5DB] rounded-md shadow-sm focus:outline-none focus:border-[#6366F1] text-[#4B5563] text-sm"
                required
              >
                <option value="">Select Delivery Agent</option>
                {users?.map((agent) => (
                  <option key={agent._id} value={agent._id}>
                    {agent.name}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>
          <div className="md:col-span-2 mt-4">
            <button
              type="submit"
              className="w-full md:w-auto px-4 py-2 bg-[#1E3A8A] text-white rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:ring-opacity-50 disabled:bg-gray-400"
              disabled={assignMutation.isPending}
            >
              {assignMutation.isPending ? "Assigning..." : "Assign Delivery Agent"}
            </button>
          </div>
        </form>
      </div>

      {/* All Orders Table */}
      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="px-6 py-4 border-b border-[#D1D5DB]">
          <h2 className="text-lg font-semibold text-[#24272A]">All Orders</h2>
        </div>

        {ordersLoading ? (
          <div className="flex justify-center items-center h-36">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#1E3A8A]"></div>
          </div>
        ) : ordersError ? (
          <div className="p-6 text-center text-red-500">Error loading orders. Please try again.</div>
        ) : orders?.length === 0 ? (
          <div className="p-6 text-center text-gray-500">No orders found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#D1D5DB]">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Order ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Delivery Agent
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Quantity
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Address
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-[#D1D5DB]">
                {orders.map(
                  (order) =>
                    order?.isDone === false && (
                      <tr
                        key={order._id}
                        className="hover:bg-gray-50 cursor-pointer"
                        onClick={() => setSelectedOrder(order)}
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                          <div className="flex items-center">
                            <Package2 className="h-4 w-4 mr-2 text-[#6B7280]" />
                            #{order._id.slice(-6)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                          <div className="flex items-center">
                            <div className="w-6 h-6 rounded-full bg-[#E0F2F7] flex items-center justify-center mr-2">
                              <User className="w-3 h-3 text-[#06B6D4]" />
                            </div>
                            {order.consumer?.name || "Unknown"}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                          <div className="flex items-center">
                            {order.deliveryAgent ? (
                              <>
                                <div className="w-6 h-6 rounded-full bg-[#E0F2F7] flex items-center justify-center mr-2">
                                  <Truck className="w-3 h-3 text-[#06B6D4]" />
                                </div>
                                {order.deliveryAgent?.name || "Not Assigned"}
                              </>
                            ) : (
                              <span className="text-gray-500">Not Assigned</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                          {Object.values(order.quantity).reduce((a, b) => a + b, 0)} Cylinder(s)
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                          <div className="flex items-center">
                            <MapPin className="h-4 w-4 mr-2 text-[#6B7280]" />
                            {order.address || "No address"}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                          <Calendar className="h-4 w-4 mr-2 text-[#6B7280]" />
                          {new Date(order.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span
                            className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeColor(
                              order.status
                            )}`}
                          >
                            {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                          </span>
                        </td>
                      </tr>
                    )
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-30">
          <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-lg relative">
            <button
              onClick={() => setSelectedOrder(null)}
              className="absolute top-3 right-3 text-gray-600 hover:text-gray-800"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-semibold mb-4 text-[#24272A]">
              Order #{selectedOrder._id.slice(-6)} Details
            </h3>

            <div className="text-sm space-y-2 text-[#4B5563]">
              <p>
                <strong>Customer:</strong> {selectedOrder.consumer?.name} (
                {selectedOrder.consumer?.phone})
              </p>
              <p>
                <strong>Address:</strong> {selectedOrder.consumer?.address}
              </p>
              <p>
                <strong>Agency:</strong> {selectedOrder.agency?.name}
              </p>
              <p>
                <strong>Status:</strong> {selectedOrder.status}
              </p>
              <p>
                <strong>Payment:</strong> {selectedOrder.paymentStatus} via{" "}
                {selectedOrder.payment.method}
              </p>
              <p>
                <strong>Amount:</strong>
                <IndianRupee className="h-4 w-4 text-gray-500 inline" />
                {selectedOrder.payment.amount}
              </p>
              <p>
                <strong>Date:</strong>{" "}
                {new Date(selectedOrder.createdAt).toLocaleString()}
              </p>

              <div>
                <h4 className="mt-4 font-semibold text-[#24272A]">Quantities</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {Object.entries(selectedOrder.originQuantity || {}).map(
                    ([key, value]) => {
                      const delivered = selectedOrder.quantity?.[key] || 0;
                      const remaining = value - delivered;
                      return (
                        <div
                          key={key}
                          className="flex justify-between border p-2 rounded border-[#D1D5DB]"
                        >
                          <span>Size {key}:</span>
                          <span>
                            {remaining} / {value} (Delivered: {delivered})
                          </span>
                        </div>
                      );
                    }
                  )}
                </div>
              </div>

              {/* Admin control actions */}
              <div className="mt-6 flex space-x-2">
                {selectedOrder.status === "pending" && (
                  <button
                    onClick={() => handleAdminAction("cancel")}
                    className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-opacity-50"
                  >
                    Cancel Order
                  </button>
                )}

                {selectedOrder.status === "assigned" && (
                  <button
                    onClick={() => handleAdminAction("unassign")}
                    className="bg-yellow-500 text-white px-4 py-2 rounded hover:bg-yellow-600 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-yellow-500 focus:ring-opacity-50"
                  >
                    Unassign Agent
                  </button>
                )}

                {selectedOrder.status === "delivered" && !selectedOrder.isDone && (
                  <button
                    onClick={() => handleAdminAction("complete")}
                    className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-green-600 focus:ring-opacity-50"
                  >
                    Mark as Done
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
    </div>
  );
};

export default Orders;
