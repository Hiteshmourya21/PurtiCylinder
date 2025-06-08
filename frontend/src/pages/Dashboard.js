"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getDashboardData } from "../api";
import { Package2, ShoppingCart, Clock, CheckCircle, Bell, User } from "lucide-react";

const Dashboard = () => {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboardData"],
    queryFn: getDashboardData,
  });

  const user = queryClient.getQueryData(["authAdmin"]);
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-screen bg-[#F7F8FA]">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#1E3A8A]"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-md">
        <p>Error loading dashboard data. Please try again.</p>
      </div>
    );
  }

  const filledCylinders = Object.keys(user?.inventory?.filled || {}).reduce(
    (sum, key) => sum + (user?.inventory?.filled[key] || 0),
    0
  );
  const emptyCylinders = Object.keys(user?.inventory?.empty || {}).reduce(
    (sum, key) => sum + (user?.inventory?.empty[key] || 0),
    0
  );

  return (
    <div className="bg-[#F7F8FA] min-h-screen p-6">
      {/* Top Bar */}
      <div className="bg-white rounded-lg shadow p-6 mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold text-[#24272A]">Dashboard</h1>
          <p className="text-sm text-[#6B7280]">29 - 25 March, 2025</p>
        </div>
        <div className="flex items-center space-x-4">
          <div className="relative">
            <input
              type="text"
              placeholder="Search anything you want"
              className="bg-[#F7F8FA] border border-[#D1D5DB] rounded-md py-2 px-3 w-64 focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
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

      {/* Today's sales */}
      <div className="mb-6">
        <h2 className="text-lg font-semibold text-[#24272A] mb-1">Today's sales</h2>
        <p className="text-sm text-[#6B7280]">Sales Summery</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* Inventory Card */}
        <div className="bg-[#F9FAFB] rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-[#E0F2F7] text-[#1E3A8A]">
              <Package2 size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-[#6B7280] font-medium">Inventory</p>
              <div className="flex space-x-4 mt-1">
                <div>
                  <p className="text-xl font-bold text-[#24272A]">{filledCylinders || 0}</p>
                  <p className="text-xs text-[#6B7280]">Filled</p>
                </div>
                <div>
                  <p className="text-xl font-bold text-[#F43F5E]">{emptyCylinders || 0}</p>
                  <p className="text-xs text-[#6B7280]">Empty</p>
                </div>
              </div>
              <p className="text-xs text-[#16A34A] mt-2">+8% sales from yesterday</p>
            </div>
          </div>
        </div>

        {/* Total Orders Card */}
        <div className="bg-[#F9FAFB] rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-[#DCFCE7] text-[#16A34A]">
              <ShoppingCart size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-[#6B7280] font-medium">Totals Orders</p>
              <p className="text-xl font-bold text-[#16A34A]">{data?.totalOrders || 0}</p>
              <p className="text-xs text-[#16A34A] mt-2">+8% sales from yesterday</p>
            </div>
          </div>
        </div>

        {/* Pending Orders Card */}
        <div className="bg-[#F9FAFB] rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-[#FFFBEB] text-[#F59E0B]">
              <Clock size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-[#6B7280] font-medium">Pending Orders</p>
              <p className="text-xl font-bold text-[#F59E0B]">{data?.pendingOrders || 0}</p>
              <p className="text-xs text-[#16A34A] mt-2">+8% sales from yesterday</p>
            </div>
          </div>
        </div>

        {/* Completed Orders Card */}
        <div className="bg-[#F9FAFB] rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-[#EDE7F6] text-[#5E2E91]">
              <CheckCircle size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-[#6B7280] font-medium">Completed Orders</p>
              <p className="text-xl font-bold text-[#5E2E91]">{data?.completedOrders || 0}</p>
              <p className="text-xs text-[#16A34A] mt-2">+8% sales from yesterday</p>
            </div>
          </div>
        </div>
      </div>

      {/* New Orders Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-[#24272A]">New Orders <span className="text-[#6B7280] font-normal">105 Total</span></h2>
          <div className="flex items-center space-x-2">
            <button className="bg-[#1E3A8A] text-white rounded-md px-3 py-1 text-sm font-medium">New</button>
            <button className="bg-white border border-[#D1D5DB] text-[#4B5563] rounded-md px-3 py-1 text-sm font-medium">Delivered</button>
            <button className="bg-white border border-[#D1D5DB] text-[#4B5563] rounded-md px-3 py-1 text-sm font-medium">Cancelled</button>
            <button className="bg-white border border-[#D1D5DB] text-[#4B5563] rounded-md px-3 py-1 text-sm font-medium">All</button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-[#D1D5DB]">
            <thead className="bg-[#F9FAFB]">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">User Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Date</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Time-slot</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Location</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Driver</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-[#D1D5DB]">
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
  );
};

export default Dashboard;