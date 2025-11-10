"use client";
<<<<<<< Updated upstream
=======

>>>>>>> Stashed changes
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getDashboardData } from "../api";
import {
  Package2,
  ShoppingCart,
  Clock,
  CheckCircle,
  User,
  TrendingUp,
  Activity,
  Calendar,
<<<<<<< Updated upstream
  Truck,
  MapPin,
  Phone,
  Mail,
} from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router-dom";

const Dashboard = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [selectedStatus, setSelectedStatus] = useState("all");

=======
} from "lucide-react";

const Dashboard = () => {
  const queryClient = useQueryClient();
>>>>>>> Stashed changes
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboardData"],
    queryFn: getDashboardData,
  });

  const user = queryClient.getQueryData(["authAdmin"]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-400">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
<<<<<<< Updated upstream
      <div className="p-6 min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
        <div className="p-6 bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 rounded-lg">
          <p className="text-red-700 dark:text-red-400 font-semibold">
=======
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex items-center justify-center p-6">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 px-6 py-4 rounded-xl shadow-lg animate-pulse">
          <p className="font-medium">
>>>>>>> Stashed changes
            Error loading dashboard data. Please try again.
          </p>
        </div>
      </div>
    );
  }
 const filledCylinders = Object.keys(user?.inventory?.filled || {}).reduce(
    (sum, key) => sum + (user?.inventory?.filled[key] || 0),
    0
  );
  const emptyCylinders = Object.keys(user?.inventory?.empty || {}).reduce(
    (sum, key) => sum + (user?.inventory?.empty[key] || 0),
<<<<<<< Updated upstream
    0,
  )
=======
    0
  );

>>>>>>> Stashed changes
  const statsCards = [
    {
      title: "Inventory",
      icon: Package2,
      bgColor:
        "bg-gradient-to-br from-blue-500 to-blue-600 dark:from-blue-600 dark:to-blue-700",
      iconBg: "bg-blue-100 dark:bg-blue-900/50",
      iconColor: "text-blue-600 dark:text-blue-400",
      data: [
        {
          label: "Filled",
          value: filledCylinders || 0,
          color: "text-blue-600 dark:text-blue-400",
        },
        {
          label: "Empty",
          value: emptyCylinders || 0,
          color: "text-red-600 dark:text-red-400",
        },
      ],
    },
    {
      title: "Total Orders",
      icon: ShoppingCart,
      bgColor:
        "bg-gradient-to-br from-green-500 to-green-600 dark:from-green-600 dark:to-green-700",
      iconBg: "bg-green-100 dark:bg-green-900/50",
      iconColor: "text-green-600 dark:text-green-400",
      value: data?.totalOrders || 0,
    },
    {
      title: "Not Completed Orders",
      icon: Clock,
      bgColor:
        "bg-gradient-to-br from-yellow-500 to-yellow-600 dark:from-yellow-600 dark:to-yellow-700",
      iconBg: "bg-yellow-100 dark:bg-yellow-900/50",
      iconColor: "text-yellow-600 dark:text-yellow-400",
      value: data?.pendingOrders || 0,
    },
    {
      title: "Completed Orders",
      icon: CheckCircle,
      bgColor:
        "bg-gradient-to-br from-purple-500 to-purple-600 dark:from-purple-600 dark:to-purple-700",
      iconBg: "bg-purple-100 dark:bg-purple-900/50",
      iconColor: "text-purple-600 dark:text-purple-400",
      value: data?.completedOrders || 0,
    },
  ];

  const statusMetrics = [
    { label: "Total Inventory", value: calculateTotalInventory(data?.inventory), icon: Package2, color: "from-blue-500 to-blue-600" },
    { label: "Total Orders", value: data?.totalOrders || 0, icon: ShoppingCart, color: "from-purple-500 to-purple-600" },
    { label: "Pending Orders", value: data?.pendingOrders || 0, icon: Clock, color: "from-yellow-500 to-orange-600" },
    { label: "Completed Orders", value: data?.completedOrders || 0, icon: CheckCircle, color: "from-green-500 to-green-600" },
  ];

  function calculateTotalInventory(inventory) {
    if (!inventory || !inventory.filled) return 0;
    let total = 0;
    for (const [key, value] of Object.entries(inventory.filled)) {
      total += value;
    }
    return total;
  }

  const getStatusBadgeColor = (status) => {
    switch (status) {
      case "pending":
        return "bg-gradient-to-r from-yellow-400 to-orange-500 text-white shadow-lg";
      case "assigned":
        return "bg-gradient-to-r from-blue-400 to-indigo-500 text-white shadow-lg";
      case "pickedup":
        return "bg-gradient-to-r from-cyan-400 to-blue-500 text-white shadow-lg";
      case "in-transit":
        return "bg-gradient-to-r from-purple-400 to-pink-500 text-white shadow-lg";
      case "partial-delivery":
        return "bg-gradient-to-r from-orange-400 to-red-500 text-white shadow-lg";
      case "delivered":
        return "bg-gradient-to-r from-green-400 to-emerald-500 text-white shadow-lg";
      case "cancelled":
        return "bg-gradient-to-r from-red-400 to-red-600 text-white shadow-lg";
      default:
        return "bg-gradient-to-r from-gray-400 to-gray-500 text-white shadow-lg";
    }
  };

  const getPaymentStatusColor = (status) => {
    switch (status) {
      case "paid":
        return "text-green-600 dark:text-green-400";
      case "partial-paid":
        return "text-orange-600 dark:text-orange-400";
      case "unpaid":
        return "text-red-600 dark:text-red-400";
      default:
        return "text-gray-600 dark:text-gray-400";
    }
  };

  const handleOrderClick = (order) => {
    navigate(`/orders`, { state: { order } });
  };

  // Get orders to display based on selected status
  const getDisplayOrders = () => {
    if (!data?.recentOrdersByStatus) return [];
    
    if (selectedStatus === "all") {
      return data.allRecentOrders || [];
    }
    
    return data.recentOrdersByStatus[selectedStatus] || [];
  };

  const displayOrders = getDisplayOrders();

  const statusTabs = [
    { key: "all", label: "All Recent", count: data?.allRecentOrders?.length || 0 },
    { key: "pending", label: "Pending", count: data?.recentOrdersByStatus?.pending?.length || 0 },
    { key: "pickedup", label: "Picked Up", count: data?.recentOrdersByStatus?.pickedup?.length || 0 },
    { key: "assigned", label: "Assigned", count: data?.recentOrdersByStatus?.assigned?.length || 0 },
    { key: "partial-delivery", label: "Partial", count: data?.recentOrdersByStatus?.["partial-delivery"]?.length || 0 },
    { key: "in-transit", label: "In Transit", count: data?.recentOrdersByStatus?.["in-transit"]?.length || 0 },
    { key: "delivered", label: "Delivered", count: data?.recentOrdersByStatus?.delivered?.length || 0 },
    { key: "completed", label: "Completed", count: data?.recentOrdersByStatus?.completed?.length || 0 },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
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
                <p className="text-gray-600 dark:text-gray-400 mt-1">
                  Welcome back! Here's what's happening today.
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2 mt-4 md:mt-0">
              <div className="flex items-center space-x-2 bg-white dark:bg-gray-800 px-4 py-2 rounded-lg shadow-md border border-gray-200 dark:border-gray-700">
                <Calendar className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                <span className="text-sm text-gray-600 dark:text-gray-300">
                  {new Date().toLocaleDateString()}
                </span>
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
<<<<<<< Updated upstream
            </div>
            <div>
                <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">Today's Overview</h2>
                <p className="text-gray-600 dark:text-gray-400">Real-time business metrics and performance</p>
=======
              </div>
              <div>
                <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
                  Today's Overview
                </h2>
                <p className="text-gray-600 dark:text-gray-400">
                  Real-time business metrics and performance
                </p>
>>>>>>> Stashed changes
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

<<<<<<< Updated upstream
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
=======
                  {card.data ? (
                    <div className="flex space-x-6">
                      {card.data.map((item, idx) => (
                        <div key={idx}>
                          <p
                            className={`text-2xl font-bold ${item.color} group-hover:scale-110 transition-transform duration-300`}
                          >
                            {item.value}
                          </p>
                          <p className="text-xs text-gray-500 dark:text-gray-400">
                            {item.label}
                          </p>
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
>>>>>>> Stashed changes
                </div>
                <h3 className="text-sm font-medium text-gray-600 dark:text-gray-400 mb-2">
                  {card.title}
                </h3>
              </div>

              {/* Hover Effect Border */}
              <div className="absolute inset-0 rounded-2xl border-2 border-transparent group-hover:border-blue-200 dark:group-hover:border-blue-700 transition-colors duration-300"></div>
            </div>
          ))}
        </div>

        {/* Inventory Breakdown */}
        <div className="animate-fade-in-up delay-200">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 px-8 py-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl shadow-lg">
                  <Package2 className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
                    Inventory Overview
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400">
                    Real-time business metrics and performance
                  </p>
                </div>
              </div>
            </div>
            <div className="p-8">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
                {data?.inventory?.filled &&
                  Object.entries(data.inventory.filled).map(([key, value], index) => (
                    <div
                      key={key}
                      className="group bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 rounded-2xl p-6 hover:shadow-xl transition-all duration-300 hover:-translate-y-1 border border-gray-200 dark:border-gray-600"
                      style={{ animationDelay: `${index * 50}ms` }}
                    >
                      <div className="flex items-center space-x-3 mb-3">
                        <div className="p-2 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg shadow-lg group-hover:scale-110 transition-transform duration-300">
                          <Package2 className="h-4 w-4 text-white" />
                        </div>
                        <span className="text-sm font-semibold text-gray-600 dark:text-gray-300">
                          {key}kg
                        </span>
                      </div>
                      <p className="text-2xl font-bold text-gray-900 dark:text-gray-100 group-hover:scale-105 transition-transform duration-300">
                        {value}
                      </p>
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">Filled Cylinders</p>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        </div>

        {/* Recent Orders Section */}
        <div className="animate-fade-in-up delay-300">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 px-8 py-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl shadow-lg">
                    <ShoppingCart className="h-6 w-6 text-white" />
                  </div>
                  <div>
<<<<<<< Updated upstream
                    <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
                      Recent Orders
                    </h2>
                    <p className="text-gray-600 dark:text-gray-400">
=======
                    <h2 className="text-xl font-bold text-gray-800 dark:text-gray-100">
                      Recent Orders
                    </h2>
                    <p className="text-sm text-gray-600 dark:text-gray-400">
>>>>>>> Stashed changes
                      Latest order activities and status updates
                    </p>
                  </div>
                </div>
<<<<<<< Updated upstream
              </div>
            </div>

            {/* Status Tabs */}
            <div className="bg-gray-50 dark:bg-gray-700/50 px-8 py-4 border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
              <div className="flex space-x-2">
                {statusTabs.map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setSelectedStatus(tab.key)}
                    className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all duration-300 whitespace-nowrap ${
                      selectedStatus === tab.key
                        ? "bg-gradient-to-r from-indigo-500 to-purple-600 text-white shadow-lg scale-105"
                        : "bg-white dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-600"
                    }`}
                  >
                    {tab.label}
                    <span className={`ml-2 px-2 py-0.5 rounded-full text-xs ${
                      selectedStatus === tab.key
                        ? "bg-white/20"
                        : "bg-gray-200 dark:bg-gray-600"
                    }`}>
                      {tab.count}
                    </span>
                  </button>
                ))}
              </div>
=======

                <div className="flex items-center space-x-2">
                  {["New", "Delivered", "Cancelled", "All"].map(
                    (status, index) => (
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
                    )
                  )}
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="min-w-full">
                <thead className="bg-gray-50 dark:bg-gray-700/50">
                  <tr>
                    {[
                      "ID",
                      "Customer",
                      "Date",
                      "Time Slot",
                      "Location",
                      "Driver",
                      "Status",
                    ].map((header) => (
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
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                        #234
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                        <div className="flex items-center">
                          <div className="w-6 h-6 rounded-full bg-[#E0F2F7] flex items-center justify-center mr-2">
                            <User className="w-3 h-3 text-[#06B6D4]" />
                          </div>
                          Pranjal Sharma
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                        28/05/2025
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                        05:35 AM to 09:30 PM
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                        16 a, Sector 6 Burry Road Chhattishgar Bhilai
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                        James Bond
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm">
                        <span className="px-2 py-1 rounded-full bg-[#FFEDD5] text-[#F59E0B] font-medium text-xs">
                          Ongoing
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
>>>>>>> Stashed changes
            </div>

            {/* Orders Table */}
            {displayOrders.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-20 h-20 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                  <ShoppingCart className="h-10 w-10 text-gray-400 dark:text-gray-500" />
                </div>
                <p className="text-gray-500 dark:text-gray-400 text-lg">
                  No orders found for {selectedStatus === "all" ? "recent activity" : selectedStatus} status.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full">
                  <thead className="bg-gray-50 dark:bg-gray-700/50">
                    <tr>
                      {["Order ID", "Customer", "Agent", "Quantity", "Date", "Payment", "Status"].map((header) => (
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
                    {displayOrders.map((order, index) => (
                      <tr
                        key={order._id}
                        onClick={() => handleOrderClick(order)}
                        className="group hover:bg-gradient-to-r hover:from-gray-50 hover:to-gray-100 dark:hover:from-gray-700/50 dark:hover:to-gray-600/50 transition-all duration-300 cursor-pointer"
                        style={{ animationDelay: `${index * 30}ms` }}
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-2">
                            <Package2 className="h-4 w-4 text-indigo-500" />
                            <span className="text-sm font-mono text-gray-600 dark:text-gray-300">
                              #{order._id.slice(-6)}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg flex items-center justify-center">
                              <User className="h-4 w-4 text-white" />
                            </div>
                            <div>
                              <div className="font-semibold text-gray-900 dark:text-gray-100 text-sm">
                                {order.consumer?.name || "Unknown"}
                              </div>
                              <div className="text-xs text-gray-500 dark:text-gray-400">
                                {order.consumer?.phone || "N/A"}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          {order.deliveryAgent ? (
                            <div className="flex items-center space-x-2">
                              <Truck className="h-4 w-4 text-green-500" />
                              <span className="text-sm text-gray-600 dark:text-gray-300">
                                {order.deliveryAgent?.name}
                              </span>
                            </div>
                          ) : (
                            <span className="text-sm text-gray-400 italic">Not assigned</span>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(order.quantity).map(([key, value]) => (
                              <span
                                key={key}
                                className="inline-flex items-center px-2 py-1 rounded-md text-xs font-semibold bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                              >
                                {key}: {value}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center space-x-2">
                            <Calendar className="h-4 w-4 text-gray-400" />
                            <span className="text-sm text-gray-600 dark:text-gray-300">
                              {new Date(order.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm">
                            <span className={`font-semibold ${getPaymentStatusColor(order.paymentStatus)}`}>
                              {order.paymentStatus?.toUpperCase() || "UNPAID"}
                            </span>
                            {order.totalAmount > 0 && (
                              <div className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                                ₹{order.amountCollected || 0} / ₹{order.totalAmount || 0}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeColor(
                              order.status
                            )}`}
                          >
                            {order.status.charAt(0).toUpperCase() + order.status.slice(1).replace("-", " ")}
                          </span>
                          {order.isDone && (
                            <div className="mt-1">
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-gradient-to-r from-emerald-400 to-green-500 text-white">
                                ✓ Completed
                              </span>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
