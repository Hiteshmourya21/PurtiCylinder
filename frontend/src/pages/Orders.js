"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getOrders, getUsers, assignDeliveryAgent, setOrderCompleteStatus } from "../api"
import { Package2, Truck, User, Calendar, MapPin, X, IndianRupee } from "lucide-react"

const Orders = () => {
  const queryClient = useQueryClient()
  const [assignData, setAssignData] = useState({ orderId: "", deliveryAgentId: "" })
  const [selectedOrder, setSelectedOrder] = useState(null)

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

  const assignMutation = useMutation({
    mutationFn: assignDeliveryAgent,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["orders"] })
      setAssignData({ orderId: "", deliveryAgentId: "" })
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

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case "pending": return "bg-yellow-100 text-yellow-800"
      case "assigned": return "bg-blue-100 text-blue-800"
      case "in-transit": return "bg-purple-100 text-purple-800"
      case "delivered": return "bg-green-100 text-green-800"
      case "partial-delivery": return "bg-orange-100 text-orange-800"
      default: return "bg-gray-100 text-gray-800"
    }
  }

  const calculateRemaining = (originQuantity, quantity) => {
    const result = {}
    for (let key in originQuantity) {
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
    <div className="max-w-5xl mx-auto p-4 sm:p-8 bg-white min-h-screen rounded-t-2xl shadow-none">

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold text-[#22223B] font-poppins">Orders</h1>
          <p className="text-[#8C8C8C] text-sm mt-1 font-poppins">29 - 25 March, 2025</p>
        </div>
        <div className="flex items-center gap-4 mt-4 sm:mt-0 w-full sm:w-auto">
          <input
            type="text"
            placeholder="Search anything you want"
            className="flex-1 sm:w-80 px-4 py-2 border-b border-gray-300 outline-none focus:border-blue-500 text-gray-700 bg-transparent font-poppins"
            disabled
          />
          <div className="flex items-center gap-2 ml-4">
            <span className="flex items-center gap-2 text-gray-700 font-medium font-poppins">
              <span className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
                <svg width="18" height="18" fill="none" viewBox="0 0 20 20">
                  <circle cx="10" cy="10" r="8" fill="#2563eb"/>
                </svg>
              </span>
              test Agency
            </span>
            <span className="relative ml-2">
              {/* Notification bell icon */}
              <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                <path d="M15 17h5l-1.405-1.405C18.37 15.368 18 14.698 18 14V11c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C5.64 5.36 4 7.92 4 11v3c0 .698-.37 1.368-.595 1.595L2 17h5m5 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
              </svg>
              <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
            </span>
          </div>
        </div>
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
        <form onSubmit={handleAssignSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 font-poppins">Order</label>
              <select
                name="orderId"
                value={assignData.orderId}
                onChange={handleAssignChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md font-poppins"
                required
              >
                <option value="">Select Order</option>
                {orders?.filter((order) => order.status === "pending").map((order) => (
                  <option key={order._id} value={order._id}>
                    Order #{order._id.slice(-6)} - {order.consumer?.name || "Unknown Customer"}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 font-poppins">Delivery Agent</label>
              <select
                name="deliveryAgentId"
                value={assignData.deliveryAgentId}
                onChange={handleAssignChange}
                className="w-full px-3 py-2 border border-gray-300 rounded-md font-poppins"
                required
              >
                <option value="">Select Delivery Agent</option>
                {users?.map((agent) => (
                  <option key={agent._id} value={agent._id}>{agent.name}</option>
                ))}
              </select>
            </div>
          </div>
          <button
            type="submit"
            className="mt-6 px-6 py-2 bg-blue-600 text-white rounded font-poppins text-base"
            disabled={assignMutation.isPending}
          >
            {assignMutation.isPending ? "Assigning..." : "Assign Delivery Agent"}
          </button>
        </form>
      </div>

      {/* ORDERS LIST */}
      {ordersLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
        </div>
      ) : ordersError ? (
        <div className="p-6 text-center text-red-500">Error loading orders. Please try again.</div>
      ) : orders?.length === 0 ? (
        <div className="p-6 text-center text-gray-500">No orders found.</div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => (
            <div key={order._id} className="bg-white rounded-xl border border-gray-200">
              <h2 className="text-lg font-semibold px-6 pt-6 pb-2 font-poppins">All Orders</h2>
              <div
                className="flex flex-wrap items-center justify-between gap-4 px-6 pb-6 pt-2 font-poppins"
                onClick={() => setSelectedOrder(order)}
                style={{ cursor: "pointer" }}
              >
                <div className="flex flex-col gap-1 min-w-[120px]">
                  <span className="text-xs text-[#8C8C8C] font-semibold">Order ID</span>
                  <span className="flex items-center gap-1 text-[#22223B] font-medium">
                    <Package2 className="h-4 w-4 mr-1 inline" />
                    #{order._id.slice(-6)}
                  </span>
                </div>
                <div className="flex flex-col gap-1 min-w-[120px]">
                  <span className="text-xs text-[#8C8C8C] font-semibold">Customer</span>
                  <span className="flex items-center gap-1 text-[#22223B]">
                    <User className="h-4 w-4 mr-1 inline" />
                    {order.consumer?.name || "Unknown"}
                  </span>
                </div>
                <div className="flex flex-col gap-1 min-w-[120px]">
                  <span className="text-xs text-[#8C8C8C] font-semibold">Delivery Agent</span>
                  <span className="flex items-center gap-1 text-[#22223B]">
                    <Truck className="h-4 w-4 mr-1 inline" />
                    {order.deliveryAgent?.name || "Not Assigned"}
                  </span>
                </div>
                <div className="flex flex-col gap-1 min-w-[120px]">
                  <span className="text-xs text-[#8C8C8C] font-semibold">Quantity</span>
                  <span className="text-[#22223B]">
                    {Object.values(order.quantity).reduce((a, b) => a + b, 0)} Cylinder(s)
                  </span>
                </div>
                <div className="flex flex-col gap-1 min-w-[140px]">
                  <span className="text-xs text-[#8C8C8C] font-semibold">Address</span>
                  <span className="flex items-center gap-1 text-[#22223B]">
                    <MapPin className="h-4 w-4 mr-1 inline" />
                    {order.address || "No Address"}
                  </span>
                </div>
                <div className="flex flex-col gap-1 min-w-[120px]">
                  <span className="text-xs text-[#8C8C8C] font-semibold">Date</span>
                  <span className="flex items-center gap-1 text-[#22223B]">
                    <Calendar className="h-4 w-4 mr-1 inline" />
                    {new Date(order.createdAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="flex flex-col gap-1 min-w-[100px]">
                  <span className="text-xs text-[#8C8C8C] font-semibold">Status</span>
                  <span
                    className="inline-block px-3 py-1 rounded-full text-sm font-semibold"
                    style={{
                      background: order.status === "delivered" ? "#C6FFCB" : "#F3F4F6",
                      color: order.status === "delivered" ? "#22223B" : "#8C8C8C",
                      minWidth: 80,
                      textAlign: "center"
                    }}
                  >
                    {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-30">
          <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-lg relative">
            <button
              onClick={() => setSelectedOrder(null)}
              className="absolute top-3 right-3 text-gray-600 hover:text-gray-800"
            >
              <X className="h-5 w-5" />
            </button>
            <h3 className="text-lg font-semibold mb-4">
              Order #{selectedOrder._id.slice(-6)} Details
            </h3>
            <div className="text-sm space-y-2">
              <p><strong>Customer:</strong> {selectedOrder.consumer?.name} ({selectedOrder.consumer?.phone})</p>
              <p><strong>Address:</strong> {selectedOrder.consumer?.address}</p>
              <p><strong>Agency:</strong> {selectedOrder.agency?.name}</p>
              <p><strong>Status:</strong> {selectedOrder.status}</p>
              <p><strong>Payment:</strong> {selectedOrder.paymentStatus} via {selectedOrder.payment.method}</p>
              <p><strong>Amount:</strong><IndianRupee className="h-4 w-4 text-gray-500 inline" />{selectedOrder.payment.amount}</p>
              <p><strong>Date:</strong> {new Date(selectedOrder.createdAt).toLocaleString()}</p>
              <div>
                <h4 className="mt-4 font-semibold">Quantities</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  {Object.entries(selectedOrder.originQuantity || {}).map(([key, value]) => {
                    const delivered = selectedOrder.quantity?.[key] || 0;
                    const remaining = value - delivered;
                    return (
                      <div key={key} className="flex justify-between border p-2 rounded">
                        <span>Size {key}:</span>
                        <span>{remaining} / {value} (Remaining: {delivered})</span>
                      </div>
                    );
                  })}
                </div>
              </div>
              {/* Admin control actions */}
              <div className="mt-6">
                {selectedOrder.status === "pending" && (
                  <button
                    onClick={() => handleAdminAction("cancel")}
                    className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
                  >
                    Cancel Order
                  </button>
                )}
                {selectedOrder.status === "assigned" && (
                  <button
                    onClick={() => handleAdminAction("unassign")}
                    className="bg-yellow-500 text-white px-4 py-2 rounded hover:bg-yellow-600"
                  >
                    Unassign Agent
                  </button>
                )}
                {selectedOrder.status === "delivered" && !selectedOrder.isDone && (
                  <button
                    onClick={() => handleAdminAction("complete")}
                    className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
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


// "use client"

// import { useState } from "react"
// import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
// import { getOrders, getUsers, assignDeliveryAgent, setOrderCompleteStatus } from "../api"
// import { Package2, Truck, User, Calendar, MapPin, X, IndianRupee } from "lucide-react"

// const Orders = () => {
//   const queryClient = useQueryClient()
//   const [assignData, setAssignData] = useState({ orderId: "", deliveryAgentId: "" })
//   const [selectedOrder, setSelectedOrder] = useState(null)

//   const {
//     data: orders,
//     isLoading: ordersLoading,
//     error: ordersError,
//   } = useQuery({ queryKey: ["orders"], queryFn: getOrders })

//   const { data: users } = useQuery({
//     queryKey: ["users"],
//     queryFn: getUsers,
//     select: (data) => data.filter((user) => user.role === "delivery_agent"),
//   })

//   const assignMutation = useMutation({
//     mutationFn: assignDeliveryAgent,
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ["orders"] })
//       setAssignData({ orderId: "", deliveryAgentId: "" })
//     },
//   })

//   const orderStatusMutation = useMutation({
//     mutationFn: setOrderCompleteStatus,
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ["orders"] })
//       setSelectedOrder(null)
//     },
//   })

//   const handleAssignChange = (e) => {
//     const { name, value } = e.target
//     setAssignData((prev) => ({ ...prev, [name]: value }))
//   }

//   const handleAssignSubmit = (e) => {
//     e.preventDefault()
//     assignMutation.mutate(assignData)
//   }

//   const getStatusBadgeColor = (status) => {
//     switch (status) {
//       case "pending": return "bg-yellow-100 text-yellow-800"
//       case "assigned": return "bg-blue-100 text-blue-800"
//       case "in-transit": return "bg-purple-100 text-purple-800"
//       case "delivered": return "bg-green-100 text-green-800"
//       case "partial-delivery": return "bg-orange-100 text-orange-800"
//       default: return "bg-gray-100 text-gray-800"
//     }
//   }

//   const calculateRemaining = (originQuantity, quantity) => {
//     const result = {}
//     for (let key in originQuantity) {
//       result[key] = originQuantity[key] - (quantity[key] || 0)
//     }
//     return result
//   }

//   const handleAdminAction = async (action) => {
//   try {
    
//     if (action === "complete") {
//       orderStatusMutation.mutate({
//         orderId: selectedOrder._id,
//         status : "complete",
//       });
//     }

//     if (action === "cancel" || action === "unassign") {
//       orderStatusMutation.mutate({
//         orderId: selectedOrder._id,
//         status : action === "cancel" ? "cancelled" : "unassigned",
//       });
//     }

//   } catch (error) {
//     console.error("Admin action failed:", error);
//     alert("Something went wrong : ", error);
//   }
// };


//   return (
//     <div>
//       <h1 className="text-2xl font-bold mb-6">Orders</h1>

//       {/* Assign Delivery Agent Form */}
//       <div className="bg-white rounded-lg shadow p-6 mb-8">
//         <h2 className="text-lg font-semibold mb-4">Assign Delivery Agent</h2>

//         {assignMutation.isError && (
//           <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
//             <p>Error assigning delivery agent. Please try again.</p>
//           </div>
//         )}

//         {assignMutation.isSuccess && (
//           <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
//             <p>Delivery agent assigned successfully!</p>
//           </div>
//         )}

//         <form onSubmit={handleAssignSubmit}>
//           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">Order</label>
//               <select
//                 name="orderId"
//                 value={assignData.orderId}
//                 onChange={handleAssignChange}
//                 className="w-full px-3 py-2 border border-gray-300 rounded-md"
//                 required
//               >
//                 <option value="">Select Order</option>
//                 {orders?.filter((order) => order.status === "pending").map((order) => (
//                   <option key={order._id} value={order._id}>
//                     Order #{order._id.slice(-6)} - {order.consumer?.name || "Unknown Customer"}
//                   </option>
//                 ))}
//               </select>
//             </div>
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">Delivery Agent</label>
//               <select
//                 name="deliveryAgentId"
//                 value={assignData.deliveryAgentId}
//                 onChange={handleAssignChange}
//                 className="w-full px-3 py-2 border border-gray-300 rounded-md"
//                 required
//               >
//                 <option value="">Select Delivery Agent</option>
//                 {users?.map((agent) => (
//                   <option key={agent._id} value={agent._id}>{agent.name}</option>
//                 ))}
//               </select>
//             </div>
//           </div>
//           <button
//             type="submit"
//             className="mt-6 px-4 py-2 bg-blue-600 text-white rounded-md"
//             disabled={assignMutation.isPending}
//           >
//             {assignMutation.isPending ? "Assigning..." : "Assign Delivery Agent"}
//           </button>
//         </form>
//       </div>

//       {/* Orders Table */}
//       <div className="bg-white rounded-lg shadow overflow-hidden">
//         <h2 className="text-lg font-semibold p-6 border-b">All Orders</h2>

//         {ordersLoading ? (
//           <div className="flex justify-center items-center h-64">
//             <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
//           </div>
//         ) : ordersError ? (
//           <div className="p-6 text-center text-red-500">Error loading orders. Please try again.</div>
//         ) : orders?.length === 0 ? (
//           <div className="p-6 text-center text-gray-500">No orders found.</div>
//         ) : (
//           <div className="overflow-x-auto">
//             <table className="min-w-full divide-y divide-gray-200">
//               <thead className="bg-gray-50">
//                 <tr>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order ID</th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Delivery Agent</th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Quantity</th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Address</th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
//                 </tr>
//               </thead>
//               <tbody className="bg-white divide-y divide-gray-200">
//                 {orders.map((order) => (
//                   order?.isDone === false && (
//                   <tr
//                     key={order._id}
//                     className="hover:bg-gray-100 cursor-pointer"
//                     onClick={() => setSelectedOrder(order)}
//                   >
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="flex items-center"><Package2 className="h-4 w-4 mr-2" />#{order._id.slice(-6)}</div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap"><User className="h-4 w-4 mr-2 inline" />{order.consumer?.name || "Unknown"}</td>
//                     <td className="px-6 py-4 whitespace-nowrap"><Truck className="h-4 w-4 mr-2 inline" />{order.deliveryAgent?.name || "Not Assigned"}</td>
//                     <td className="px-6 py-4 whitespace-nowrap">{Object.values(order.quantity).reduce((a, b) => a + b, 0)} cylinder(s)</td>
//                     <td className="px-6 py-4 whitespace-nowrap"><MapPin className="h-4 w-4 mr-2 inline" />{order.address || "No address"}</td>
//                     <td className="px-6 py-4 whitespace-nowrap"><Calendar className="h-4 w-4 mr-2 inline" />{new Date(order.createdAt).toLocaleDateString()}</td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeColor(order.status)}`}>
//                         {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
//                       </span>
//                     </td>
//                   </tr>
//                   )
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         )}
//       </div>

//       {/* Modal */}
//       {selectedOrder && (
//       <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-30">
//         <div className="bg-white p-6 rounded-lg shadow-xl w-full max-w-lg relative">
//           <button
//             onClick={() => setSelectedOrder(null)}
//             className="absolute top-3 right-3 text-gray-600 hover:text-gray-800"
//           >
//             <X className="h-5 w-5" />
//           </button>

//           <h3 className="text-lg font-semibold mb-4">
//             Order #{selectedOrder._id.slice(-6)} Details
//           </h3>

//           <div className="text-sm space-y-2">
//             <p><strong>Customer:</strong> {selectedOrder.consumer?.name} ({selectedOrder.consumer?.phone})</p>
//             <p><strong>Address:</strong> {selectedOrder.consumer?.address}</p>
//             <p><strong>Agency:</strong> {selectedOrder.agency?.name}</p>
//             <p><strong>Status:</strong> {selectedOrder.status}</p>
//             <p><strong>Payment:</strong> {selectedOrder.paymentStatus} via {selectedOrder.payment.method}</p>
//             <p><strong>Amount:</strong><IndianRupee className="h-4 w-4 text-gray-500 inline" />{selectedOrder.payment.amount}</p>
//             <p><strong>Date:</strong> {new Date(selectedOrder.createdAt).toLocaleString()}</p>

//             <div>
//               <h4 className="mt-4 font-semibold">Quantities</h4>
//               <div className="grid grid-cols-2 gap-2 text-sm">
//                 {Object.entries(selectedOrder.originQuantity || {}).map(([key, value]) => {
//                   const delivered = selectedOrder.quantity?.[key] || 0;
//                   const remaining = value - delivered;
//                   return (
//                     <div key={key} className="flex justify-between border p-2 rounded">
//                       <span>Size {key}:</span>
//                       <span>{remaining} / {value} (Remaining: {delivered})</span>
//                     </div>
//                   );
//                 })}
//               </div>
//             </div>

//             {/* Admin control actions */}
//             <div className="mt-6">
//               {selectedOrder.status === "pending" && (
//                 <button
//                   onClick={() => handleAdminAction("cancel")}
//                   className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
//                 >
//                   Cancel Order
//                 </button>
//               )}

//               {selectedOrder.status === "assigned" && (
//                 <button
//                   onClick={() => handleAdminAction("unassign")}
//                   className="bg-yellow-500 text-white px-4 py-2 rounded hover:bg-yellow-600"
//                 >
//                   Unassign Agent
//                 </button>
//               )}

//               {selectedOrder.status === "delivered" && !selectedOrder.isDone && (
//                 <button
//                   onClick={() => handleAdminAction("complete")}
//                   className="bg-green-600 text-white px-4 py-2 rounded hover:bg-green-700"
//                 >
//                   Mark as Done
//                 </button>
//               )}
//             </div>
//           </div>
//         </div>
//       </div>
//     )}

//     </div>
//   )
// }

// export default Orders
