"use client";

import { useState, useEffect } from "react";
import { Outlet, NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Truck,
  Users,
  ShoppingCart,
  Package2,
  Menu,
  X,
  Sun,
  Moon,
  LogOut,
  ChevronDown,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios";
import { Link } from "react-router-dom";

const Layout = ({ authAdmin }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  
  // State for each expandable menu
  const [customersExpanded, setCustomersExpanded] = useState(false);
  const [deliveryAgentsExpanded, setDeliveryAgentsExpanded] = useState(false);
  const [ordersExpanded, setOrdersExpanded] = useState(false);
  const [inventoryExpanded, setInventoryExpanded] = useState(false);

  const queryClient = useQueryClient();
  const { data: user } = useQuery({
    queryKey: ["authAdmin"],
  });

  const { mutate: logout } = useMutation({
    mutationFn: () => axiosInstance.post("/auth/logout"),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["authAdmin"] });
      window.location.href = "/";
    },
  });

  useEffect(() => {
    const savedTheme = localStorage.getItem("theme");
    if (savedTheme === "dark") {
      setDarkMode(true);
      document.documentElement.classList.add("dark");
    }
  }, []);

  useEffect(() => {
    const firstName = user?.name.split(" ")[0];
    document.title = `${firstName}'s Cylinders`;
  }, [user]);

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const toggleTheme = () => {
    setDarkMode((prevMode) => {
      const newMode = !prevMode;
      if (newMode) {
        document.documentElement.classList.add("dark");
        localStorage.setItem("theme", "dark");
      } else {
        document.documentElement.classList.remove("dark");
        localStorage.setItem("theme", "light");
      }
      return newMode;
    });
  };

  const handleLogout = () => {
    const shouldLogout = window.confirm("Are you sure you want to logout?");
    if (!shouldLogout) return;
    logout();
  };

  return (
    <div className={`flex h-screen ${darkMode ? "bg-[#1A202C]" : "bg-[#F7F8FA]"}`}>
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-10 bg-black bg-opacity-50 lg:hidden"
          onClick={toggleSidebar}
        ></div>
      )}

      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-20 w-64 transform shadow-lg transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 flex flex-col ${
          darkMode ? "bg-[#2D3748]" : "bg-white"
        } ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        {/* Header - Fixed */}
        <div
          className={`flex h-16 items-center justify-between px-4 border-b flex-shrink-0 ${
            darkMode ? "border-[#4A5568]" : "border-[#D1D5DB]"
          }`}
        >
          <h1
            className={`text-xl font-bold flex items-center ${
              darkMode ? "text-white" : "text-[#24272A]"
            }`}
          >
            <Package2 className="mr-2 text-[#1E3A8A]" />
            {user?.agency?.name}
          </h1>
          <button
            className="lg:hidden text-gray-500 hover:text-gray-700 focus:outline-none"
            onClick={toggleSidebar}
          >
            <X size={24} />
          </button>
        </div>
        
        {/* Navigation - Scrollable */}
        <nav className="flex-1 overflow-y-auto px-2 mt-6">
          {/* Dashboard - No submenu */}
          <NavLink
            to="/"
            className={({ isActive }) =>
              `flex items-center px-4 py-3 rounded-md mb-2 text-sm font-medium ${
                isActive
                  ? darkMode
                    ? "bg-[#4A5568] text-white"
                    : "bg-[#E0F2F7] text-[#1E3A8A]"
                  : darkMode
                  ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                  : "text-[#4B5563] hover:bg-gray-100"
              }`
            }
            end
          >
            <LayoutDashboard
              className={`mr-3 ${darkMode ? "text-[#CBD5E0]" : "text-[#6B7280]"}`}
              size={20}
            />
            Dashboard
          </NavLink>

          {/* Delivery Agents with Expandable Submenu */}
          <div className="mb-2">
            <div
              className={`flex items-center justify-between px-4 py-3 rounded-md cursor-pointer text-sm font-medium ${
                darkMode
                  ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                  : "text-[#4B5563] hover:bg-gray-100"
              }`}
              onClick={() => setDeliveryAgentsExpanded(!deliveryAgentsExpanded)}
            >
              <div className="flex items-center">
                <Truck
                  className={`mr-3 ${darkMode ? "text-[#CBD5E0]" : "text-[#6B7280]"}`}
                  size={20}
                />
                <span>Delivery Agents</span>
              </div>
              <ChevronDown
                className={`transition-transform duration-300 ${
                  deliveryAgentsExpanded ? "rotate-180" : ""
                }`}
                size={18}
              />
            </div>

            <div
              className={`overflow-hidden transition-all duration-300 ease-in-out ${
                deliveryAgentsExpanded ? "max-h-40 opacity-100" : "max-h-0 opacity-0"
              }`}
            >
              <div className={`pl-11 pt-1 space-y-1`}>
                <Link
                  to="/delivery-agents#all-agents"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  All Agents
                </Link>
                <Link
                  to="/delivery-agents#registor-new-delivery-agent"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  Add Agent
                </Link>
              </div>
            </div>
          </div>

          {/* Customers with Expandable Submenu */}
          <div className="mb-2">
            <div
              className={`flex items-center justify-between px-4 py-3 rounded-md cursor-pointer text-sm font-medium ${
                darkMode
                  ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                  : "text-[#4B5563] hover:bg-gray-100"
              }`}
              onClick={() => setCustomersExpanded(!customersExpanded)}
            >
              <div className="flex items-center">
                <Users
                  className={`mr-3 ${darkMode ? "text-[#CBD5E0]" : "text-[#6B7280]"}`}
                  size={20}
                />
                <span>Customers</span>
              </div>
              <ChevronDown
                className={`transition-transform duration-300 ${
                  customersExpanded ? "rotate-180" : ""
                }`}
                size={18}
              />
            </div>

            <div
              className={`overflow-hidden transition-all duration-300 ease-in-out ${
                customersExpanded ? "max-h-48 opacity-100" : "max-h-0 opacity-0"
              }`}
            >
              <div className={`pl-11 pt-1 space-y-1`}>
                <Link
                  to="/customers#all-customers"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  All Customers
                </Link>
                <Link
                  to="/customers#register-new-customer"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  Register New Customer
                </Link>
                <Link
                  to="/customers#update-cylinder-pricing"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  Update Cylinder Pricing
                </Link>
                <Link
                  to="/customers#update-max-credit"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  Update Max Credit
                </Link>
              </div>
            </div>
          </div>

          {/* Orders with Expandable Submenu */}
          <div className="mb-2">
            <div
              className={`flex items-center justify-between px-4 py-3 rounded-md cursor-pointer text-sm font-medium ${
                darkMode
                  ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                  : "text-[#4B5563] hover:bg-gray-100"
              }`}
              onClick={() => setOrdersExpanded(!ordersExpanded)}
            >
              <div className="flex items-center">
                <ShoppingCart
                  className={`mr-3 ${darkMode ? "text-[#CBD5E0]" : "text-[#6B7280]"}`}
                  size={20}
                />
                <span>Orders</span>
              </div>
              <ChevronDown
                className={`transition-transform duration-300 ${
                  ordersExpanded ? "rotate-180" : ""
                }`}
                size={18}
              />
            </div>

            <div
              className={`overflow-hidden transition-all duration-300 ease-in-out ${
                ordersExpanded ? "max-h-40 opacity-100" : "max-h-0 opacity-0"
              }`}
            >
              <div className={`pl-11 pt-1 space-y-1`}>
                <Link
                  to="/orders#all-orders"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  All Orders
                </Link>
                <Link
                  to="/orders#create-manual-order"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  Create Manual Order
                </Link>
                <Link
                  to="/orders#assign-delivery-agent"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  Assign Delivery Agent
                </Link>
              </div>
            </div>
          </div>

          {/* Inventory with Expandable Submenu */}
          <div className="mb-2">
            <div
              className={`flex items-center justify-between px-4 py-3 rounded-md cursor-pointer text-sm font-medium ${
                darkMode
                  ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                  : "text-[#4B5563] hover:bg-gray-100"
              }`}
              onClick={() => setInventoryExpanded(!inventoryExpanded)}
            >
              <div className="flex items-center">
                <Package2
                  className={`mr-3 ${darkMode ? "text-[#CBD5E0]" : "text-[#6B7280]"}`}
                  size={20}
                />
                <span>Inventory</span>
              </div>
              <ChevronDown
                className={`transition-transform duration-300 ${
                  inventoryExpanded ? "rotate-180" : ""
                }`}
                size={18}
              />
            </div>

            <div
              className={`overflow-hidden transition-all duration-300 ease-in-out ${
                inventoryExpanded ? "max-h-40 opacity-100" : "max-h-0 opacity-0"
              }`}
            >
              <div className={`pl-11 pt-1 space-y-1`}>
                <Link
                  to="/inventory#inventory"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  Inventory Management
                </Link>
                <Link
                  to="/inventory#stock-management"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  Warehouse Management
                </Link>
                <Link
                  to="/inventory#order-history"
                  className={`block px-4 py-2 rounded-md text-xs ${
                    darkMode
                      ? "text-[#A0AEC0] hover:bg-[#4A5568]"
                      : "text-[#6B7280] hover:bg-gray-100"
                  }`}
                >
                  Order History
                </Link>
              </div>
            </div>
          </div>
        </nav>

        {/* Logout Button - Fixed at Bottom */}
        <div
          className={`px-2 border-t py-3 flex-shrink-0 ${
            darkMode ? "border-[#4A5568]" : "border-[#D1D5DB]"
          }`}
        >
          <button
            className="flex items-center px-4 py-3 rounded-md mb-2 text-sm font-medium text-white bg-red-500 hover:bg-red-600 focus:outline-none w-full"
            onClick={() => handleLogout()}
          >
            <LogOut className="mr-3" size={20} />
            Logout
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        <header
          className={`flex h-16 items-center justify-between border-b px-6 ${
            darkMode ? "bg-[#2D3748] border-[#4A5568]" : "bg-white border-[#D1D5DB]"
          }`}
        >
          <div className="flex items-center">
            <button
              className="lg:hidden text-gray-500 hover:text-gray-700 focus:outline-none"
              onClick={toggleSidebar}
            >
              <Menu size={24} />
            </button>
          </div>

          <div className="flex items-center space-x-4">
            <button
              onClick={toggleTheme}
              className={`p-2 rounded-full hover:bg-opacity-20 transition-colors ${
                darkMode ? "text-yellow-400 hover:bg-yellow-400" : "text-blue-600 hover:bg-blue-600"
              }`}
              aria-label="Toggle dark mode"
            >
              {darkMode ? (
                <Sun size={20} className="transition-transform hover:scale-110" />
              ) : (
                <Moon size={20} className="transition-transform hover:scale-110" />
              )}
            </button>

            <button
              onClick={handleLogout}
              className="p-2 text-red-500 rounded-full hover:bg-red-100 dark:hover:bg-red-900/20 transition-colors"
              title="Logout"
              aria-label="Logout"
            >
              <LogOut size={20} className="transition-transform hover:scale-110" />
            </button>

            <span className={`text-sm font-medium ${darkMode ? "text-white" : "text-[#24272A]"}`}>
              {user?.name}
            </span>
          </div>
        </header>

        <main
          className={`flex-1 overflow-y-auto p-6 ${darkMode ? "bg-[#1A202C] text-white" : ""}`}
        >
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
