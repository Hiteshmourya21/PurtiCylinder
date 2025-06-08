"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getOrders, getUsers, assignDeliveryAgent, setOrderCompleteStatus, placeNewOrder } from "../api"
import { Package2, Truck, User, Calendar, MapPin, X, IndianRupee } from "lucide-react"

const Orders = () => {
  const queryClient = useQueryClient()
  const [assignData, setAssignData] = useState({ orderId: "", deliveryAgentId: "" })
  const [selectedOrder, setSelectedOrder] = useState(null)

  const [quantityData, setQuantityData] = useState({
    consumerId: "",
    quantity: {},
  })

  const [newQuantityEntry, setNewQuantityEntry] = useState({
    type: "",
    quantity: "",
  })

  const {
    data: orders,
    isLoading: ordersLoading,
    error: ordersError,
  } = useQuery({ queryKey: ["orders"], queryFn: getOrders })

  const { data: users } = useQuery({
    queryKey: ["users"],
    queryFn: getUsers,
    select: (data) => data.filter((user) => user.role === "delivery_agent"),
  })

  const {
    data: customer,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["customers"],
    queryFn: getUsers,
    select: (data) => data.filter((user) => user.role === "consumer"),
  })

  const admin = queryClient.getQueryData(["authAdmin"])

  const assignMutation = useMutation({
    mutationFn: assignDeliveryAgent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] })
      setAssignData({ orderId: "", deliveryAgentId: "" })
    },
  })

  const placeOrderMutation = useMutation({
    mutationFn: placeNewOrder,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] })
      setQuantityData({
        consumerId: "",
        quantity: "",
      })
    },
  })

  const orderStatusMutation = useMutation({
    mutationFn: setOrderCompleteStatus,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] })
      setSelectedOrder(null)
    },
  })

  const handleAssignChange = (e) => {
    const { name, value } = e.target
    setAssignData((prev) => ({ ...prev, [name]: value }))
  }

  const handleAssignSubmit = (e) => {
    e.preventDefault()
    assignMutation.mutate(assignData)
  }

  const handleCustomerChange = (e) => {
    const { name, value } = e.target
    console.log(name, value)
    setQuantityData((prev) => ({ ...prev, [name]: value }))
  }

  const handleNewOrderSubmit = (e) => {
    e.preventDefault()
    placeOrderMutation.mutate({
      consumerId: quantityData.consumerId,
      quantity: quantityData.quantity,
    })
  }

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case "pending":
        return "bg-yellow-100 dark:bg-yellow-900 text-yellow-800 dark:text-yellow-300"
      case "assigned":
        return "bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-300"
      case "in-transit":
        return "bg-purple-100 dark:bg-purple-900 text-purple-800 dark:text-purple-300"
      case "delivered":
        return "bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-300"
      case "partial-delivery":
        return "bg-orange-100 dark:bg-orange-900 text-orange-800 dark:text-orange-300"
      default:
        return "bg-gray-100 dark:bg-gray-700 text-gray-800 dark:text-gray-300"
    }
  }

  const calculateRemaining = (originQuantity, quantity) => {
    const result = {}
    for (const key in originQuantity) {
      result[key] = originQuantity[key] - (quantity[key] || 0)
    }
    return result
  }

  const handleAdminAction = async (action) => {
    try {
      if (action === "complete") {
        orderStatusMutation.mutate({
          orderId: selectedOrder._id,
          status: "complete",
        })
      }
      if (action === "cancel" || action === "unassign") {
        orderStatusMutation.mutate({
          orderId: selectedOrder._id,
          status: action === "cancel" ? "cancelled" : "unassigned",
        })
      }
    } catch (error) {
      console.error("Admin action failed:", error)
      alert("Something went wrong : ", error)
    }
  }

  return (
    <div className="bg-gray-50 dark:bg-gray-900 min-h-screen p-6 transition-colors">
      {/* Top Bar */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
            <User className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            Order
          </h1>
        </div>
      </div>

      {/*Create Manual Order Form*/}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 mb-8 transition-colors">
        <div className="flex items-center mb-4">
          <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center mr-3">
            <Truck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Create Manual Order</h2>
        </div>

        {/* Manual Order Form */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-8 transition-colors">
          <div className="flex items-center mb-4">
            <span className="bg-blue-100 dark:bg-blue-900 rounded-full p-2 mr-3">
              <Truck className="w-6 h-6 text-blue-500 dark:text-blue-400" />
            </span>
            <span className="text-lg font-semibold text-gray-800 dark:text-gray-100 font-poppins">Create Order</span>
          </div>
          {placeOrderMutation.isError && (
            <div className="bg-red-100 dark:bg-red-900/50 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 px-4 py-3 rounded mb-4">
              <p>Error creating order. Please try again.</p>
            </div>
          )}
          {placeOrderMutation.isSuccess && (
            <div className="bg-green-100 dark:bg-green-900/50 border border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 px-4 py-3 rounded mb-4">
              <p>New order created successfully!</p>
            </div>
          )}

          <form onSubmit={handleNewOrderSubmit} className="space-y-6">
            {/* Horizontal Input Line */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-end">
              {/* Customer */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Customer</label>
                <select
                  name="consumerId"
                  value={quantityData.consumerId}
                  onChange={handleCustomerChange}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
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
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                  Cylinder Type (kg)
                </label>
                <select
                  value={newQuantityEntry.type}
                  onChange={(e) => setNewQuantityEntry((prev) => ({ ...prev, type: e.target.value }))}
                  className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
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
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Quantity</label>
                <div className="relative">
                  <input
                    type="number"
                    value={newQuantityEntry.quantity}
                    onChange={(e) => setNewQuantityEntry((prev) => ({ ...prev, quantity: e.target.value }))}
                    className="w-full px-4 py-2 pr-10 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
                    placeholder="Enter quantity"
                  />
                  <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-gray-500 dark:text-gray-400">
                    <Package2 className="h-4 w-4" />
                  </div>
                </div>
              </div>

              {/* Add Button */}
              <div className="pt-1.5">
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
                  className="w-full px-4 py-2.5 bg-blue-600 dark:bg-blue-500 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-sm font-medium transition-colors"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Quantity Entries in Grid */}
            {Object.keys(quantityData.quantity || {}).length > 0 && (
              <div className="mt-6">
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Selected Quantity</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {Object.entries(quantityData.quantity).map(([type, quantity]) => (
                    <div
                      key={type}
                      className="flex justify-between items-center px-4 py-3 border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 rounded-lg shadow-sm transition-colors"
                    >
                      <div className="text-sm font-medium text-gray-800 dark:text-gray-200">{type} Kg</div>
                      <div className="flex items-center gap-4 text-sm">
                        <span className="text-gray-700 dark:text-gray-300 font-semibold">{quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setQuantityData((prev) => {
                              const updated = { ...prev.quantity }
                              delete updated[type]
                              return { ...prev, quantity: updated }
                            })
                          }
                          className="text-red-600 dark:text-red-400 hover:underline text-xs"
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
            <div className="mt-8 flex justify-center">
              <button
                type="submit"
                className="px-8 py-3 bg-green-600 dark:bg-green-500 text-white rounded-lg shadow-md hover:bg-green-700 dark:hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 dark:focus:ring-green-400 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-sm font-semibold transition-colors"
                disabled={placeOrderMutation.isPending}
              >
                {placeOrderMutation.isPending ? "Creating..." : "Create Order"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Assign Delivery Agent Form */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6 mb-8 transition-colors">
        <div className="flex items-center mb-4">
          <div className="w-8 h-8 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center mr-3">
            <Truck className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          </div>
          <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">Assign Delivery Agent</h2>
        </div>

        {/* ASSIGN DELIVERY AGENT */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 mb-8 transition-colors">
          <div className="flex items-center mb-4">
            <span className="bg-blue-100 dark:bg-blue-900 rounded-full p-2 mr-3">
              <Truck className="w-6 h-6 text-blue-500 dark:text-blue-400" />
            </span>
            <span className="text-lg font-semibold text-gray-800 dark:text-gray-100 font-poppins">
              Assign Delivery Agent
            </span>
          </div>
          {assignMutation.isError && (
            <div className="bg-red-100 dark:bg-red-900/50 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 px-4 py-3 rounded mb-4">
              <p>Error assigning delivery agent. Please try again.</p>
            </div>
          )}
          {assignMutation.isSuccess && (
            <div className="bg-green-100 dark:bg-green-900/50 border border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 px-4 py-3 rounded mb-4">
              <p>Delivery agent assigned successfully!</p>
            </div>
          )}

          <form onSubmit={handleAssignSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-gray-300 mb-1">Order</label>
              <div className="relative">
                <select
                  name="orderId"
                  value={assignData.orderId}
                  onChange={handleAssignChange}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 text-gray-700 dark:text-gray-300 text-sm bg-white dark:bg-gray-700 transition-colors"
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
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700 dark:text-gray-300">
                  <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-600 dark:text-gray-300 mb-1">Delivery Agent</label>
              <div className="relative">
                <select
                  name="deliveryAgentId"
                  value={assignData.deliveryAgentId}
                  onChange={handleAssignChange}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 text-gray-700 dark:text-gray-300 text-sm bg-white dark:bg-gray-700 transition-colors"
                  required
                >
                  <option value="">Select Delivery Agent</option>
                  {users?.map((agent) => (
                    <option key={agent._id} value={agent._id}>
                      {agent.name}
                    </option>
                  ))}
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700 dark:text-gray-300">
                  <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                    <path
                      fillRule="evenodd"
                      d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                      clipRule="evenodd"
                    />
                  </svg>
                </div>
              </div>
            </div>
            <div className="md:col-span-2 mt-4">
              <button
                type="submit"
                className="w-full md:w-auto px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:ring-opacity-50 disabled:bg-gray-400 dark:disabled:bg-gray-600 transition-colors"
                disabled={assignMutation.isPending}
              >
                {assignMutation.isPending ? "Assigning..." : "Assign Delivery Agent"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* All Orders Table */}
      <div className="bg-white dark:bg-gray-800 rounded-lg shadow overflow-hidden transition-colors">
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100">All Orders</h2>
        </div>

        {ordersLoading ? (
          <div className="flex justify-center items-center h-36">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600 dark:border-blue-400"></div>
          </div>
        ) : ordersError ? (
          <div className="p-6 text-center text-red-500 dark:text-red-400">Error loading orders. Please try again.</div>
        ) : orders?.length === 0 ? (
          <div className="p-6 text-center text-gray-500 dark:text-gray-400">No orders found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Order ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Customer
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Delivery Agent
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Quantity
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Address
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {orders.map(
                  (order) =>
                    order?.isDone === false && (
                      <tr
                        key={order._id}
                        className="hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors"
                        onClick={() => setSelectedOrder(order)}
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                          <div className="flex items-center">
                            <Package2 className="h-4 w-4 mr-2 text-gray-500 dark:text-gray-400" />#{order._id.slice(-6)}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                          <div className="flex items-center">
                            <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center mr-2">
                              <User className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                            </div>
                            {order.consumer?.name || "Unknown"}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                          <div className="flex items-center">
                            {order.deliveryAgent ? (
                              <>
                                <div className="w-6 h-6 rounded-full bg-blue-100 dark:bg-blue-900 flex items-center justify-center mr-2">
                                  <Truck className="w-3 h-3 text-blue-600 dark:text-blue-400" />
                                </div>
                                {order.deliveryAgent?.name || "Not Assigned"}
                              </>
                            ) : (
                              <span className="text-gray-500 dark:text-gray-400">Not Assigned</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                          {Object.values(order.quantity).reduce((a, b) => a + b, 0)} Cylinder(s)
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                          <div className="flex items-center">
                            <MapPin className="h-4 w-4 mr-2 text-gray-500 dark:text-gray-400" />
                            {order.address || "No address"}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                          <div className="flex items-center">
                            <Calendar className="h-4 w-4 mr-2 text-gray-500 dark:text-gray-400" />
                            {new Date(order.createdAt).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm">
                          <span
                            className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeColor(
                              order.status,
                            )}`}
                          >
                            {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                          </span>
                        </td>
                      </tr>
                    ),
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black dark:bg-gray-900 bg-opacity-30 dark:bg-opacity-50">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-xl w-full max-w-lg relative border dark:border-gray-700">
            <button
              onClick={() => setSelectedOrder(null)}
              className="absolute top-3 right-3 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-lg font-semibold mb-4 text-gray-800 dark:text-gray-100">
              Order #{selectedOrder._id.slice(-6)} Details
            </h3>

            <div className="text-sm space-y-2 text-gray-700 dark:text-gray-300">
              <p>
                <strong>Customer:</strong> {selectedOrder.consumer?.name} ({selectedOrder.consumer?.phone})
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
                <strong>Payment:</strong> {selectedOrder.paymentStatus} via {selectedOrder.payment.method}
              </p>
              <p>
                <strong>Amount:</strong>
                <IndianRupee className="h-4 w-4 text-gray-500 dark:text-gray-400 inline" />
                {selectedOrder.payment.amount}
              </p>
              <p>
                <strong>Date:</strong> {new Date(selectedOrder.createdAt).toLocaleString()}
              </p>

              <div>
                <h4 className="mt-4 font-semibold text-gray-800 dark:text-gray-100">Quantities</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {Object.entries(selectedOrder.originQuantity || {}).map(([key, value]) => {
                    const delivered = selectedOrder.quantity?.[key] || 0
                    const remaining = value - delivered
                    return (
                      <div
                        key={key}
                        className="flex justify-between border p-2 rounded border-gray-300 dark:border-gray-600 bg-gray-50 dark:bg-gray-700"
                      >
                        <span>Size {key}:</span>
                        <span>
                          {remaining} / {value} (Delivered: {delivered})
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>

              {/* Admin control actions */}
              <div className="mt-6 flex space-x-2">
                {selectedOrder.status === "pending" && (
                  <button
                    onClick={() => handleAdminAction("cancel")}
                    className="bg-red-500 dark:bg-red-600 text-white px-4 py-2 rounded hover:bg-red-600 dark:hover:bg-red-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-red-500 dark:focus:ring-red-400 focus:ring-opacity-50 transition-colors"
                  >
                    Cancel Order
                  </button>
                )}

                {selectedOrder.status === "assigned" && (
                  <button
                    onClick={() => handleAdminAction("unassign")}
                    className="bg-yellow-500 dark:bg-yellow-600 text-white px-4 py-2 rounded hover:bg-yellow-600 dark:hover:bg-yellow-700 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-yellow-500 dark:focus:ring-yellow-400 focus:ring-opacity-50 transition-colors"
                  >
                    Unassign Agent
                  </button>
                )}

                {selectedOrder.status === "delivered" && !selectedOrder.isDone && (
                  <button
                    onClick={() => handleAdminAction("complete")}
                    className="bg-green-600 dark:bg-green-500 text-white px-4 py-2 rounded hover:bg-green-700 dark:hover:bg-green-600 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-green-600 dark:focus:ring-green-400 focus:ring-opacity-50 transition-colors"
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
  )
}

export default Orders
