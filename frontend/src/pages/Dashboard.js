"use client"

import { useQuery, useQueryClient } from "@tanstack/react-query"
import { getDashboardData } from "../api"
import { Package2, ShoppingCart, Clock, CheckCircle, User, TrendingUp, Activity, Calendar } from "lucide-react"

const Dashboard = () => {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboardData"],
    queryFn: getDashboardData,
  })

  const user = queryClient.getQueryData(["authAdmin"])

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen bg-gray-50 dark:bg-gray-900 transition-colors">
        <div className="relative">
          <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-blue-600 dark:border-blue-400"></div>
          <div className="absolute inset-0 rounded-full border-4 border-gray-200 dark:border-gray-700"></div>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-6">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-6 py-4 rounded-xl shadow-lg animate-pulse">
          <p className="font-medium">Error loading dashboard data. Please try again.</p>
        </div>
      </div>
    )
  }

  const filledCylinders = Object.keys(user?.inventory?.filled || {}).reduce(
    (sum, key) => sum + (user?.inventory?.filled[key] || 0),
    0,
  )
  const emptyCylinders = Object.keys(user?.inventory?.empty || {}).reduce(
    (sum, key) => sum + (user?.inventory?.empty[key] || 0),
    0,
  )

  const statsCards = [
    {
      title: "Inventory",
      icon: Package2,
      bgColor: "bg-gradient-to-br from-blue-500 to-blue-600 dark:from-blue-600 dark:to-blue-700",
      iconBg: "bg-blue-100 dark:bg-blue-900/50",
      iconColor: "text-blue-600 dark:text-blue-400",
      data: [
        { label: "Filled", value: filledCylinders || 0, color: "text-blue-600 dark:text-blue-400" },
        { label: "Empty", value: emptyCylinders || 0, color: "text-red-600 dark:text-red-400" },
      ],
    },
    {
      title: "Total Orders",
      icon: ShoppingCart,
      bgColor: "bg-gradient-to-br from-green-500 to-green-600 dark:from-green-600 dark:to-green-700",
      iconBg: "bg-green-100 dark:bg-green-900/50",
      iconColor: "text-green-600 dark:text-green-400",
      value: data?.totalOrders || 0,
    },
    {
      title: "Pending Orders",
      icon: Clock,
      bgColor: "bg-gradient-to-br from-yellow-500 to-yellow-600 dark:from-yellow-600 dark:to-yellow-700",
      iconBg: "bg-yellow-100 dark:bg-yellow-900/50",
      iconColor: "text-yellow-600 dark:text-yellow-400",
      value: data?.pendingOrders || 0,
    },
    {
      title: "Completed Orders",
      icon: CheckCircle,
      bgColor: "bg-gradient-to-br from-purple-500 to-purple-600 dark:from-purple-600 dark:to-purple-700",
      iconBg: "bg-purple-100 dark:bg-purple-900/50",
      iconColor: "text-purple-600 dark:text-purple-400",
      value: data?.completedOrders || 0,
    },
  ]

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-gray-100 to-gray-200 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <div className="p-6 space-y-8">
        {/* Header Section with Animation */}
        <div className="animate-fade-in-down">
          <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-2">
            <div className="flex items-center space-x-3">
              <div className="p-3 bg-gradient-to-br from-blue-500 to-purple-600 rounded-xl shadow-lg">
                <User className="h-8 w-8 text-white" />
              </div>
              <div>
                <h1 className="text-3xl font-bold bg-gradient-to-r from-gray-800 to-gray-600 dark:from-gray-100 dark:to-gray-300 bg-clip-text text-transparent">
                  Dashboard
                </h1>
                <p className="text-gray-600 dark:text-gray-400 mt-1">Welcome back! Here's what's happening today.</p>
              </div>
            </div>
            <div className="flex items-center space-x-2 mt-4 md:mt-0">
              <div className="flex items-center space-x-2 bg-white dark:bg-gray-800 px-4 py-2 rounded-lg shadow-md border border-gray-200 dark:border-gray-700">
                <Calendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                <span className="text-sm text-gray-600 dark:text-gray-300">{new Date().toLocaleDateString()}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Today's Sales Header */}
        <div className="animate-fade-in-up delay-100">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 p-6 mb-8">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-lg">
                <TrendingUp className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Today's Overview</h2>
                <p className="text-gray-600 dark:text-gray-400">Real-time business metrics and performance</p>
              </div>
            </div>
          </div>
        </div>

        {/* Enhanced Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-fade-in-up delay-200">
          {statsCards.map((card, index) => (
            <div
              key={card.title}
              className="group relative bg-white dark:bg-gray-800 rounded-2xl shadow-lg hover:shadow-2xl border border-gray-200 dark:border-gray-700 p-6 transition-all duration-500 hover:scale-105 hover:-translate-y-2 cursor-pointer overflow-hidden"
              style={{ animationDelay: `${index * 100}ms` }}
            >
              {/* Background Gradient Overlay */}
              <div className="absolute inset-0 bg-gradient-to-br from-transparent via-transparent to-gray-50 dark:to-gray-700/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>

              <div className="relative z-10">
                <div className="flex items-center justify-between mb-4">
                  <div
                    className={`p-3 rounded-xl ${card.iconBg} group-hover:scale-110 transition-transform duration-300`}
                  >
                    <card.icon className={`h-6 w-6 ${card.iconColor}`} />
                  </div>
                  

                {card.data ? (
                  <div className="flex space-x-6">
                    {card.data.map((item, idx) => (
                      <div key={idx}>
                        <p
                          className={`text-2xl font-bold ${item.color} group-hover:scale-110 transition-transform duration-300`}
                        >
                          {item.value}
                        </p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">{item.label}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p
                    className={`text-3xl font-bold ${card.iconColor} group-hover:scale-110 transition-transform duration-300`}
                  >
                    {card.value}
                  </p>
                )}
              </div>
              <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">{card.title}</h3>
                </div>

                

              {/* Hover Effect Border */}
              <div className="absolute inset-0 rounded-2xl border-2 border-transparent group-hover:border-blue-200 dark:group-hover:border-blue-700 transition-colors duration-300"></div>
            </div>
          ))}
        </div>

        {/* Enhanced Orders Section */}
        <div className="animate-fade-in-up delay-300">
          <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 px-8 py-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
                    <ShoppingCart className="h-6 w-6 text-white" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100">Recent Orders</h2>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
                      Latest order activities and status updates
                    </p>
                  </div>
                </div>

                <div className="flex items-center space-x-2">
                  {["New", "Delivered", "Cancelled", "All"].map((status, index) => (
                    <button
                      key={status}
                      className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-300 ${
                        index === 0
                          ? "bg-blue-600 dark:bg-blue-500 text-white shadow-lg hover:shadow-xl"
                          : "bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-600 hover:scale-105"
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/50">
                  <tr>
                    {["ID", "Customer", "Date", "Time Slot", "Location", "Driver", "Status"].map((header) => (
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
                  {Array.from({ length: 3 }).map((_, index) => (
                <tr key={index}>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">#234</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                    <div className="flex items-center">
                      <div className="w-6 h-6 rounded-full bg-[#E0F2F7] flex items-center justify-center mr-2">
                        <User className="w-3 h-3 text-[#06B6D4]" />
                      </div>
                      Pranjal Sharma
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">28/05/2025</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">05:35 AM to 09:30 PM</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">16 a, Sector 6 Burry Road Chhattishgar Bhilai</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">James Bond</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                    <span className="px-2 py-1 rounded-full bg-[#FFEDD5] text-[#F59E0B] font-medium text-xs">Ongoing</span>
                  </td>
                </tr>
              ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default Dashboard
