"use client"

import { useParams } from "react-router-dom"
import { useQuery } from "@tanstack/react-query"
import { axiosInstance } from "../lib/axios"
import { ArrowLeft, Calendar, Phone, Mail, Truck, User, Package2, TrendingUp, Activity, Star } from "lucide-react"
import { Link } from "react-router-dom"
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts"

export default function DeliveryAgentDetail() {
  const { id } = useParams()

  const { data: agent, isLoading } = useQuery({
    queryKey: ["agent", id],
    queryFn: async () => {
      const res = await axiosInstance.get(`/analytics/agent/${id}`)
      return res.data
    },
  })

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-4 border-blue-200 dark:border-blue-800"></div>
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-blue-600 dark:border-blue-400 absolute inset-0"></div>
        </div>
      </div>
    )
  }

  // Transform usage data for chart
  const usageData = Object.entries(agent.usageGraph || {}).map(([month, count]) => {
    const [year, monthNum] = month.split("-")
    return {
      month: `${monthNum}/${year.slice(2)}`,
      deliveries: count,
    }
  })

  // Get cylinder sizes from inventory
  const cylinderSizes = Object.keys(agent.inventory.filled).sort((a, b) => Number(a) - Number(b))

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <div className="p-6 space-y-8">
        {/* Enhanced Header */}
        <div className="animate-fade-in-down">
          <Link
            to="/delivery-agents"
            className="group inline-flex items-center space-x-2 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-300 font-medium mb-6 transition-colors duration-300"
          >
            <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform duration-300" />
            <span>Back to Delivery Agents</span>
          </Link>

          <div className="flex items-center space-x-4">
            <div className="relative">
              <div className="p-4 bg-gradient-to-br from-blue-500 via-purple-500 to-indigo-600 rounded-2xl shadow-xl">
                <User className="h-10 w-10 text-white" />
              </div>
              <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-green-400 rounded-full border-2 border-white dark:border-gray-800 flex items-center justify-center">
                <Star className="h-3 w-3 text-white" />
              </div>
            </div>
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-indigo-600 dark:from-blue-400 dark:via-purple-400 dark:to-indigo-400 bg-clip-text text-transparent">
                {agent.basicInfo.name}
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">Delivery Agent Profile & Analytics</p>
            </div>
          </div>
        </div>

        {/* Enhanced Info Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 animate-fade-in-up delay-100">
          {/* Agent Information Card */}
          <div className="group bg-white dark:bg-gray-800 rounded-3xl shadow-2xl p-8 border border-gray-200 dark:border-gray-700 hover:shadow-3xl transition-all duration-500 hover:scale-105 overflow-hidden relative">
            {/* Background Pattern */}
            <div className="absolute inset-0 bg-gradient-to-br from-blue-500/5 to-purple-500/5 dark:from-blue-400/5 dark:to-purple-400/5"></div>

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-2xl shadow-lg group-hover:scale-110 transition-transform duration-300">
                  <User className="h-6 w-6 text-white" />
                </div>
                <div className="flex items-center space-x-2 bg-blue-100 dark:bg-blue-900/30 px-3 py-1 rounded-full">
                  <Activity className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  <span className="text-blue-600 dark:text-blue-400 font-semibold text-sm">Active</span>
                </div>
              </div>

              <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-6">Agent Information</h2>

              <div className="space-y-4">
                {[
                  { icon: Phone, label: "Phone", value: agent.basicInfo.phone, color: "text-green-500" },
                  { icon: Mail, label: "Email", value: agent.basicInfo.email, color: "text-blue-500" },
                  { icon: Truck, label: "Agency", value: agent.basicInfo.agency, color: "text-purple-500" },
                  {
                    icon: Calendar,
                    label: "Last Updated",
                    value: new Date(agent.inventory.lastUpdated).toLocaleDateString(),
                    color: "text-orange-500",
                  },
                ].map((item, index) => (
                  <div
                    key={item.label}
                    className="group/item flex items-center space-x-4 p-4 bg-gray-50 dark:bg-gray-700/50 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-600/50 transition-all duration-300 hover:scale-105"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <div
                      className={`p-2 bg-white dark:bg-gray-800 rounded-lg shadow-md group-hover/item:scale-110 transition-transform duration-300`}
                    >
                      <item.icon className={`h-5 w-5 ${item.color}`} />
                    </div>
                    <div>
                      <p className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                        {item.label}
                      </p>
                      <p className="text-sm font-semibold text-gray-900 dark:text-gray-100">{item.value}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Enhanced Inventory Card */}
          <div className="group bg-white dark:bg-gray-800 rounded-3xl shadow-2xl p-8 border border-gray-200 dark:border-gray-700 hover:shadow-3xl transition-all duration-500 hover:scale-105 overflow-hidden relative">
            {/* Background Pattern */}
            <div className="absolute inset-0 bg-gradient-to-br from-green-500/5 to-emerald-500/5 dark:from-green-400/5 dark:to-emerald-400/5"></div>

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="p-3 bg-gradient-to-br from-green-500 to-emerald-600 rounded-2xl shadow-lg group-hover:scale-110 transition-transform duration-300">
                  <Package2 className="h-6 w-6 text-white" />
                </div>
                <div className="flex items-center space-x-2 bg-green-100 dark:bg-green-900/30 px-3 py-1 rounded-full">
                  <TrendingUp className="h-4 w-4 text-green-600 dark:text-green-400" />
                  <span className="text-green-600 dark:text-green-400 font-semibold text-sm">Inventory</span>
                </div>
              </div>

              <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-6">Current Inventory</h2>

              <div className="grid grid-cols-2 gap-6">
                <div>
                  <h3 className="font-semibold text-blue-600 dark:text-blue-400 mb-4 flex items-center">
                    <div className="w-3 h-3 bg-blue-500 rounded-full mr-2"></div>
                    Filled Cylinders
                  </h3>
                  <ul className="space-y-3">
                    {cylinderSizes.map((size, index) => (
                      <li
                        key={`filled-${size}`}
                        className="group/item flex justify-between items-center p-3 bg-blue-50 dark:bg-blue-900/20 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-all duration-300 hover:scale-105"
                        style={{ animationDelay: `${index * 50}ms` }}
                      >
                        <div className="flex items-center space-x-2">
                          <div className="w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center">
                            <span className="text-white text-xs font-bold">{size}</span>
                          </div>
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{size} kg</span>
                        </div>
                        <span className="text-lg font-bold text-blue-600 dark:text-blue-400 group-hover/item:scale-110 transition-transform duration-300">
                          {agent.inventory.filled[size]}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="font-semibold text-amber-600 dark:text-amber-400 mb-4 flex items-center">
                    <div className="w-3 h-3 bg-amber-500 rounded-full mr-2"></div>
                    Empty Cylinders
                  </h3>
                  <ul className="space-y-3">
                    {cylinderSizes.map((size, index) => (
                      <li
                        key={`empty-${size}`}
                        className="group/item flex justify-between items-center p-3 bg-amber-50 dark:bg-amber-900/20 rounded-lg hover:bg-amber-100 dark:hover:bg-amber-900/30 transition-all duration-300 hover:scale-105"
                        style={{ animationDelay: `${index * 50}ms` }}
                      >
                        <div className="flex items-center space-x-2">
                          <div className="w-6 h-6 bg-amber-500 rounded-full flex items-center justify-center">
                            <span className="text-white text-xs font-bold">{size}</span>
                          </div>
                          <span className="text-sm font-medium text-gray-700 dark:text-gray-300">{size} kg</span>
                        </div>
                        <span className="text-lg font-bold text-amber-600 dark:text-amber-400 group-hover/item:scale-110 transition-transform duration-300">
                          {agent.inventory.empty[size]}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          {/* Enhanced Performance Chart Card */}
          <div className="group bg-white dark:bg-gray-800 rounded-3xl shadow-2xl p-8 border border-gray-200 dark:border-gray-700 hover:shadow-3xl transition-all duration-500 hover:scale-105 overflow-hidden relative">
            {/* Background Pattern */}
            <div className="absolute inset-0 bg-gradient-to-br from-purple-500/5 to-pink-500/5 dark:from-purple-400/5 dark:to-pink-400/5"></div>

            <div className="relative z-10">
              <div className="flex items-center justify-between mb-6">
                <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-2xl shadow-lg group-hover:scale-110 transition-transform duration-300">
                  <TrendingUp className="h-6 w-6 text-white" />
                </div>
                <div className="flex items-center space-x-2 bg-purple-100 dark:bg-purple-900/30 px-3 py-1 rounded-full">
                  <Activity className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                  <span className="text-purple-600 dark:text-purple-400 font-semibold text-sm">Performance</span>
                </div>
              </div>

              <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100 mb-6">Monthly Deliveries</h2>

              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={usageData} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: "12px",
                      fontSize: "13px",
                      boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.1)",
                      border: "none",
                      backgroundColor: "rgba(255, 255, 255, 0.95)",
                      backdropFilter: "blur(10px)",
                    }}
                  />
                  <Bar dataKey="deliveries" fill="url(#gradient)" radius={[6, 6, 0, 0]} />
                  <defs>
                    <linearGradient id="gradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8b5cf6" />
                      <stop offset="100%" stopColor="#ec4899" />
                    </linearGradient>
                  </defs>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Enhanced Current Orders Section */}
        <div className="animate-fade-in-up delay-200">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Section Header */}
            <div className="bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-600 p-6">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                  <Truck className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Current Assignments</h2>
                  <p className="text-blue-100">Active delivery orders and status</p>
                </div>
              </div>
            </div>

            <div className="p-8">
              {agent.currentOrders.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        {["Order ID", "Date", "Customer", "Status", "Payment", "Cylinders"].map((header) => (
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
                      {agent.currentOrders.map((order, index) => (
                        <tr
                          key={order._id}
                          className="group hover:bg-gradient-to-r hover:from-blue-50 hover:to-indigo-50 dark:hover:from-gray-700/50 dark:hover:to-gray-600/50 transition-all duration-300"
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                                <span className="text-white text-xs font-bold">#{order._id.substring(0, 6)}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-2">
                              <Calendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                              <span className="text-sm text-gray-600 dark:text-gray-300">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
                                <User className="h-4 w-4 text-green-600 dark:text-green-400" />
                              </div>
                              <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                                {order.consumer?.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold shadow-lg ${
                                order.status === "pending"
                                  ? "bg-gradient-to-r from-yellow-400 to-orange-500 text-white"
                                  : order.status === "assigned"
                                    ? "bg-gradient-to-r from-blue-400 to-indigo-500 text-white"
                                    : order.status === "in-transit"
                                      ? "bg-gradient-to-r from-purple-400 to-pink-500 text-white"
                                      : order.status === "delivered"
                                        ? "bg-gradient-to-r from-green-400 to-emerald-500 text-white"
                                        : "bg-gradient-to-r from-gray-400 to-gray-500 text-white"
                              }`}
                            >
                              <div className="w-2 h-2 bg-white rounded-full mr-2 animate-pulse"></div>
                              {order.status}
                            </span>
                          </td>
                          <td className="px-6 py-6">
                            <span
                              className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                                order.paymentStatus === "paid"
                                  ? "bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300"
                                  : "bg-red-100 dark:bg-red-900/30 text-red-800 dark:text-red-300"
                              }`}
                            >
                              {order.paymentStatus}
                            </span>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex flex-wrap gap-1">
                              {Object.entries(order.quantity).map(([size, qty]) =>
                                qty > 0 ? (
                                  <span
                                    key={size}
                                    className="inline-flex items-center px-2 py-1 bg-blue-100 dark:bg-blue-900/30 text-blue-800 dark:text-blue-300 rounded-md text-xs font-medium"
                                  >
                                    {qty}x {size}kg
                                  </span>
                                ) : null,
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Truck className="h-8 w-8 text-gray-400 dark:text-gray-500" />
                  </div>
                  <p className="text-gray-500 dark:text-gray-400 text-lg">No current assignments</p>
                  <p className="text-gray-400 dark:text-gray-500 text-sm mt-2">
                    This agent is available for new deliveries
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Enhanced Delivery History Section */}
        <div className="animate-fade-in-up delay-300">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Section Header */}
            <div className="bg-gradient-to-r from-green-500 via-emerald-500 to-teal-600 p-6">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                  <Activity className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Delivery History</h2>
                  <p className="text-green-100">Completed delivery records and performance</p>
                </div>
              </div>
            </div>

            <div className="p-8">
              {agent.previousOrders.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        {["Order ID", "Date", "Customer", "Status", "Payment", "Amount", "Cylinders"].map((header) => (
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
                      {agent.previousOrders.map((order, index) => (
                        <tr
                          key={order._id}
                          className="group hover:bg-gradient-to-r hover:from-green-50 hover:to-emerald-50 dark:hover:from-gray-700/50 dark:hover:to-gray-600/50 transition-all duration-300"
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-emerald-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                                <span className="text-white text-xs font-bold">#{order._id.substring(0, 6)}</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-2">
                              <Calendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                              <span className="text-sm text-gray-600 dark:text-gray-300">
                                {new Date(order.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-3">
                              <div className="w-8 h-8 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                                <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                              </div>
                              <span className="text-sm font-medium text-gray-900 dark:text-gray-100">
                                {order.consumer?.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300">
                              <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                              {order.status}
                            </span>
                          </td>
                          <td className="px-6 py-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300">
                              {order.paymentStatus}
                            </span>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-1">
                              <span className="text-lg font-bold text-green-600 dark:text-green-400">₹</span>
                              <span className="text-sm font-semibold text-gray-900 dark:text-gray-100">
                                {order.amountCollected?.toLocaleString() || "N/A"}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex flex-wrap gap-1">
                              {Object.entries(order.originQuantity).map(([size, qty]) =>
                                qty > 0 ? (
                                  <span
                                    key={size}
                                    className="inline-flex items-center px-2 py-1 bg-green-100 dark:bg-green-900/30 text-green-800 dark:text-green-300 rounded-md text-xs font-medium"
                                  >
                                    {qty}x {size}kg
                                  </span>
                                ) : null,
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12">
                  <div className="w-16 h-16 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Activity className="h-8 w-8 text-gray-400 dark:text-gray-500" />
                  </div>
                  <p className="text-gray-500 dark:text-gray-400 text-lg">No delivery history</p>
                  <p className="text-gray-400 dark:text-gray-500 text-sm mt-2">
                    This agent hasn't completed any deliveries yet
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
