"use client";

import { useState } from "react";
import { Outlet, NavLink } from "react-router-dom";
import {
  LayoutDashboard,
  Truck,
  Users,
  ShoppingCart,
  Package2,
  Menu,
  X,
} from "lucide-react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { axiosInstance } from "../lib/axios";
import ThemeToggle from "../components/ThemeToggle"; // <-- Import the toggle

const Layout = ({ authAdmin }) => {
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  const handleLogout = () => {
    const shouldLogout = window.confirm("Are you sure you want to logout?");
    if (!shouldLogout) return;
    logout();
  };

  return (
    <div className="flex h-screen bg-gray-100 dark:bg-gray-900">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-10 bg-black bg-opacity-50 lg:hidden"
          onClick={toggleSidebar}
        ></div>
      )}

      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-20 w-64 transform bg-white dark:bg-gray-800 shadow-lg transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-16 items-center justify-between px-4 border-b dark:border-gray-700">
          <h1 className="text-xl font-bold flex items-center text-gray-800 dark:text-gray-100">
            <Package2 className="mr-2" />
            {user?.agency?.name}
          </h1>
          <button className="lg:hidden" onClick={toggleSidebar}>
            <X size={24} />
          </button>
        </div>
        <nav className="mt-6 px-4">
          <NavLink
            to="/"
            className={({ isActive }) =>
              `flex items-center px-4 py-3 rounded-lg mb-2 ${
                isActive
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`
            }
            end
          >
            <LayoutDashboard className="mr-3" size={20} />
            Dashboard
          </NavLink>
          <NavLink
            to="/delivery-agents"
            className={({ isActive }) =>
              `flex items-center px-4 py-3 rounded-lg mb-2 ${
                isActive
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`
            }
          >
            <Truck className="mr-3" size={20} />
            Delivery Agents
          </NavLink>
          <NavLink
            to="/customers"
            className={({ isActive }) =>
              `flex items-center px-4 py-3 rounded-lg mb-2 ${
                isActive
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`
            }
          >
            <Users className="mr-3" size={20} />
            Customers
          </NavLink>
          <NavLink
            to="/orders"
            className={({ isActive }) =>
              `flex items-center px-4 py-3 rounded-lg mb-2 ${
                isActive
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`
            }
          >
            <ShoppingCart className="mr-3" size={20} />
            Orders
          </NavLink>
          <NavLink
            to="/inventory"
            className={({ isActive }) =>
              `flex items-center px-4 py-3 rounded-lg mb-2 ${
                isActive
                  ? "bg-blue-100 text-blue-700"
                  : "text-gray-600 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700"
              }`
            }
          >
            <Package2 className="mr-3" size={20} />
            Inventory
          </NavLink>
        </nav>

        <div className="mt-6 px-4 border-t dark:border-gray-700 py-3">
          <button
            className="flex items-center px-4 py-3 rounded-lg mb-2 text-gray-600 bg-red-400 hover:bg-red-500 hover:text-white"
            onClick={() => handleLogout()}
          >
            <X className="mr-3" size={20} />
            Logout
          </button>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 flex flex-col overflow-hidden bg-gray-100 dark:bg-gray-900">
        <header className="flex h-16 items-center justify-between border-b bg-white dark:bg-gray-900 px-6">
          <button className="lg:hidden" onClick={toggleSidebar}>
            <Menu size={24} />
          </button>
          <div className="flex items-center space-x-3">
            <span className="text-sm font-medium text-gray-800 dark:text-gray-100">{authAdmin?.name}</span>
            <span className="text-lg font-semibold text-gray-700 dark:text-gray-200">test Agency</span>
            <ThemeToggle />
            {/* Your bell/notification icon can go here */}
          </div>
        </header>
        <main className="flex-1 overflow-y-auto p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;



// "use client";

// import { useState } from "react";
// import { Outlet, NavLink } from "react-router-dom";
// import {
//   LayoutDashboard,
//   Truck,
//   Users,
//   ShoppingCart,
//   Package2,
//   Menu,
//   X,
// } from "lucide-react";
// import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
// import { axiosInstance } from "../lib/axios";

// const Layout = ({ authAdmin }) => {
//   const [sidebarOpen, setSidebarOpen] = useState(false);

//   const queryClient = useQueryClient();
//   const { data: user } = useQuery({
//     queryKey: ["authAdmin"],
//   });

//   const {mutate: logout} = useMutation({
//     mutationFn: () => axiosInstance.post("/auth/logout"),
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ["authAdmin"] });
//       window.location.href = "/";
//     },
//   })

//   const toggleSidebar = () => {
//     setSidebarOpen(!sidebarOpen);
//   };

//   const handleLogout = () => {
//     const shouldLogout = window.confirm("Are you sure you want to logout?");
//     if (!shouldLogout) return;
//     logout();
//   };

//   return (
//     <div className="flex h-screen bg-gray-100">
//       {/* Mobile sidebar backdrop */}
//       {sidebarOpen && (
//         <div
//           className="fixed inset-0 z-10 bg-black bg-opacity-50 lg:hidden"
//           onClick={toggleSidebar}
//         ></div>
//       )}

//       {/* Sidebar */}
//       <div
//         className={`fixed inset-y-0 left-0 z-20 w-64 transform bg-white shadow-lg transition-transform duration-300 ease-in-out lg:static lg:translate-x-0 ${
//           sidebarOpen ? "translate-x-0" : "-translate-x-full"
//         }`}
//       >
//         <div className="flex h-16 items-center justify-between px-4 border-b">
//           <h1 className="text-xl font-bold flex items-center">
//             <Package2 className="mr-2" />
//             {user?.agency?.name}
//           </h1>
//           <button className="lg:hidden" onClick={toggleSidebar}>
//             <X size={24} />
//           </button>
//         </div>
//         <nav className="mt-6 px-4">
//           <NavLink
//             to="/"
//             className={({ isActive }) =>
//               `flex items-center px-4 py-3 rounded-lg mb-2 ${
//                 isActive
//                   ? "bg-blue-100 text-blue-700"
//                   : "text-gray-600 hover:bg-gray-100"
//               }`
//             }
//             end
//           >
//             <LayoutDashboard className="mr-3" size={20} />
//             Dashboard
//           </NavLink>
//           <NavLink
//             to="/delivery-agents"
//             className={({ isActive }) =>
//               `flex items-center px-4 py-3 rounded-lg mb-2 ${
//                 isActive
//                   ? "bg-blue-100 text-blue-700"
//                   : "text-gray-600 hover:bg-gray-100"
//               }`
//             }
//           >
//             <Truck className="mr-3" size={20} />
//             Delivery Agents
//           </NavLink>
//           <NavLink
//             to="/customers"
//             className={({ isActive }) =>
//               `flex items-center px-4 py-3 rounded-lg mb-2 ${
//                 isActive
//                   ? "bg-blue-100 text-blue-700"
//                   : "text-gray-600 hover:bg-gray-100"
//               }`
//             }
//           >
//             <Users className="mr-3" size={20} />
//             Customers
//           </NavLink>
//           <NavLink
//             to="/orders"
//             className={({ isActive }) =>
//               `flex items-center px-4 py-3 rounded-lg mb-2 ${
//                 isActive
//                   ? "bg-blue-100 text-blue-700"
//                   : "text-gray-600 hover:bg-gray-100"
//               }`
//             }
//           >
//             <ShoppingCart className="mr-3" size={20} />
//             Orders
//           </NavLink>
//           <NavLink
//             to="/inventory"
//             className={({ isActive }) =>
//               `flex items-center px-4 py-3 rounded-lg mb-2 ${
//                 isActive
//                   ? "bg-blue-100 text-blue-700"
//                   : "text-gray-600 hover:bg-gray-100"
//               }`
//             }
//           >
//             <Package2 className="mr-3" size={20} />
//             Inventory
//           </NavLink>
//         </nav>

//         <div className="mt-6 px-4 border-t py-3">
//           <button
//             className="flex items-center px-4 py-3 rounded-lg mb-2 text-gray-600 bg-red-400 hover:bg-red-500 hover:text-white"  
//             onClick={() => handleLogout()}
//           >
//             <X className="mr-3" size={20} />
//             Logout
//           </button>
//         </div>
//       </div>

//       {/* Main content */}
//       <div className="flex-1 flex flex-col overflow-hidden">
//         <header className="flex h-16 items-center justify-between border-b bg-white px-6">
//           <button className="lg:hidden" onClick={toggleSidebar}>
//             <Menu size={24} />
//           </button>
//           <div className="flex items-center">
//             <span className="text-sm font-medium">{authAdmin?.name}</span>
//           </div>
//         </header>
//         <main className="flex-1 overflow-y-auto p-6">
//           <Outlet />
//         </main>
//       </div>
//     </div>
//   );
// };

// export default Layout;
