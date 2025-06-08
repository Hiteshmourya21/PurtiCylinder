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
  User,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios";
import ThemeToggle from "../components/ThemeToggle"; // <-- Import the toggle

const Layout = ({ authAdmin }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);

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
        className={`fixed inset-y-0 left-0 z-20 w-64 transform shadow-lg transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          darkMode ? "bg-[#2D3748]" : "bg-white"
        } ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div
          className={`flex h-16 items-center justify-between px-4 border-b ${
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
        <nav className="mt-6 px-2">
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
          <NavLink
            to="/delivery-agents"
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
          >
            <Truck
              className={`mr-3 ${darkMode ? "text-[#CBD5E0]" : "text-[#6B7280]"}`}
              size={20}
            />
            Delivery Agents
          </NavLink>
          <NavLink
            to="/customers"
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
          >
            <Users
              className={`mr-3 ${darkMode ? "text-[#CBD5E0]" : "text-[#6B7280]"}`}
              size={20}
            />
            Customers
          </NavLink>
          <NavLink
            to="/orders"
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
          >
            <ShoppingCart
              className={`mr-3 ${darkMode ? "text-[#CBD5E0]" : "text-[#6B7280]"}`}
              size={20}
            />
            Orders
          </NavLink>
          <NavLink
            to="/inventory"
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
          >
            <Package2
              className={`mr-3 ${darkMode ? "text-[#CBD5E0]" : "text-[#6B7280]"}`}
              size={20}
            />
            Inventory
          </NavLink>
        </nav>

        <div
          className={`mt-6 px-2 border-t py-3 ${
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
            {/* Dark Mode Toggle */}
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

            {/* Logout Button */}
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