import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getInventoryHistory, updateInventory } from "../api";
import { axiosInstance } from "../lib/axios";

const CYLINDER_IMG =
  "https://pngimg.com/d/gas_cylinder_PNG46.png"; // Transparent PNG

const Inventory = () => {
  const queryClient = useQueryClient();
  const { data: user = {}, isLoading } = useQuery({
    queryKey: ["authAdmin"],
    queryFn: () => axiosInstance.get("/auth/me").then((res) => res.data),
    retry: false,
  });

  const [page, setPage] = useState(1);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  const [orderInputs, setOrderInputs] = useState({});
  const [selectedStatus, setSelectedStatus] = useState("filled");

  const { data: orderData = { orders: [], totalPages: 1 } } = useQuery({
    queryKey: ["inventoryHistory", page],
    queryFn: () => getInventoryHistory(page),
    keepPreviousData: true,
  });

  const updateMutation = useMutation({
    mutationFn: updateInventory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["inventoryHistory"] });
      queryClient.invalidateQueries({ queryKey: ["authAdmin"] });
    },
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setOrderInputs((prev) => ({ ...prev, [name]: value }));
  };

  const handleOrderSubmit = (e) => {
    e.preventDefault();
    setIsConfirmModalOpen(true);
  };

  const confirmOrder = () => {
    const newOrder = {
      status: selectedStatus === "filled" ? "Filled Cylinder" : "Empty Cylinder",
      orderedAt: orderInputs.date,
      quantities: {},
    };
    Object.keys(orderInputs).forEach((key) => {
      if (key !== "date") newOrder.quantities[key] = Number(orderInputs[key]) || 0;
    });
    updateMutation.mutate(newOrder);
    setOrderInputs({});
    setIsConfirmModalOpen(false);
  };

  const sizes = user?.inventory?.filled ? Object.keys(user.inventory.filled) : [];

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white font-poppins relative overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between pt-10 px-8">
        <div>
          <h1 className="text-3xl font-bold text-[#232946]">Inventory</h1>
          <span className="text-xs text-gray-400 font-medium ml-1">
            29 - 25 March, 2025
          </span>
        </div>
        <div className="flex-1 flex justify-center md:justify-center mt-3 md:mt-0">
          <input
            type="text"
            placeholder="Search anything you want"
            className="w-full max-w-md border-b border-gray-300 bg-transparent px-2 py-1 text-gray-700 placeholder-gray-400 outline-none focus:border-blue-500"
            disabled
          />
        </div>
        <div className="flex items-center gap-2 mt-4 md:mt-0">
          <span className="flex items-center gap-1 text-gray-700 font-medium">
            <span className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
              <svg width="18" height="18" fill="none" viewBox="0 0 20 20">
                <circle cx="10" cy="10" r="8" fill="#2563eb" />
              </svg>
            </span>
            test Agency
          </span>
          <span className="relative ml-2">
            <svg
              className="w-6 h-6 text-gray-400"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              viewBox="0 0 24 24"
            >
              <path d="M15 17h5l-1.405-1.405C18.37 15.368 18 14.698 18 14V11c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C5.64 5.36 4 7.92 4 11v3c0 .698-.37 1.368-.595 1.595L2 17h5m5 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
            </svg>
            <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
          </span>
        </div>
      </div>

      {/* Inventory Stats - Two Separate Sections */}
      <div className="relative z-10 flex flex-col md:flex-row justify-between items-stretch px-8 mt-10 gap-10">
        {/* Filled Cylinder Section */}
        <div className="flex-1 bg-white rounded-2xl shadow border border-gray-200 p-8 flex flex-col justify-between min-h-[320px]">
          <div>
            <div className="flex items-center mb-4">
              <span className="w-10 h-10 rounded-full bg-blue-600 flex items-center justify-center mr-2">
                <svg width="24" height="24" fill="none" viewBox="0 0 20 20">
                  <path d="M10 2C11.1 2 12 2.9 12 4V5H8V4C8 2.9 8.9 2 10 2ZM15 7H5C3.9 7 3 7.9 3 9V18C3 19.1 3.9 20 5 20H15C16.1 20 17 19.1 17 18V9C17 7.9 16.1 7 15 7ZM15 18H5V9H15V18Z" fill="#fff"/>
                </svg>
              </span>
              <h2 className="text-xl font-semibold text-[#232946]">
                Filled Cylinder
              </h2>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {sizes.map((size) => (
                <div
                  key={size}
                  className="flex items-center justify-between border border-gray-300 rounded-lg px-4 py-2 text-base font-medium"
                >
                  <span>{size} kg</span>
                  <span>{user.inventory.filled[size]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
        {/* Empty Cylinder Section */}
        <div className="flex-1 bg-white rounded-2xl shadow border border-gray-200 p-8 flex flex-col justify-between min-h-[320px]">
          <div>
            <div className="flex items-center mb-4">
              <span className="w-10 h-10 rounded-full bg-red-500 flex items-center justify-center mr-2">
                <svg width="24" height="24" fill="none" viewBox="0 0 20 20">
                  <path d="M10 2C11.1 2 12 2.9 12 4V5H8V4C8 2.9 8.9 2 10 2ZM15 7H5C3.9 7 3 7.9 3 9V18C3 19.1 3.9 20 5 20H15C16.1 20 17 19.1 17 18V9C17 7.9 16.1 7 15 7ZM15 18H5V9H15V18Z" fill="#fff"/>
                </svg>
              </span>
              <h2 className="text-xl font-semibold text-[#232946]">
                Empty Cylinder
              </h2>
            </div>
            <div className="grid grid-cols-3 gap-3">
              {sizes.map((size) => (
                <div
                  key={size}
                  className="flex items-center justify-between border border-gray-300 rounded-lg px-4 py-2 text-base font-medium"
                >
                  <span>{size} kg</span>
                  <span>{user.inventory.empty[size]}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Cylinder PNG image in bottom right, never overlaps content */}
      <img
        src={CYLINDER_IMG}
        alt="Cylinder"
        className="pointer-events-none select-none fixed z-0 right-0 bottom-0 w-36 md:w-52 lg:w-64 object-contain"
        style={{
          marginRight: "2vw",
          marginBottom: "1vw",
          opacity: 0.96,
        }}
      />

      {/* Order Form */}
      <div className="px-8 mt-8 max-w-2xl">
        <select className="w-full px-4 py-3 border border-gray-300 rounded-lg text-base font-medium">
          <option>Place Cylinder Order</option>
        </select>
      </div>

      {/* Order Details Table */}
      <div className="bg-white rounded-2xl px-8 pt-10 pb-6 shadow-none mt-12">
        {/* Table Header Row */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <div className="flex items-center mb-4 md:mb-0">
            <span className="w-7 h-7 rounded-full bg-blue-700 mr-3 flex items-center justify-center"></span>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-[#22223B]">
                Order Details
              </h1>
              <span className="text-xs text-gray-400">29 – 25 March, 2025</span>
            </div>
          </div>
          <div className="flex-1 flex items-center justify-between md:justify-end gap-4">
            <input
              type="text"
              placeholder="Search anything you want"
              className="w-full md:w-96 border-b border-gray-300 bg-transparent px-2 py-1 text-gray-700 placeholder-gray-400 outline-none focus:border-blue-500"
              disabled
            />
            <div className="flex items-center gap-2 ml-4">
              <span className="flex items-center gap-1 text-gray-700 font-medium">
                <span className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
                  <svg width="18" height="18" fill="none" viewBox="0 0 20 20">
                    <circle cx="10" cy="10" r="8" fill="#2563eb" />
                  </svg>
                </span>
                test Agency
              </span>
              <span className="relative ml-2">
                <svg
                  className="w-6 h-6 text-gray-400"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  viewBox="0 0 24 24"
                >
                  <path d="M15 17h5l-1.405-1.405C18.37 15.368 18 14.698 18 14V11c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C5.64 5.36 4 7.92 4 11v3c0 .698-.37 1.368-.595 1.595L2 17h5m5 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
                </svg>
                <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
              </span>
            </div>
          </div>
        </div>
        {/* Table */}
        <div className="overflow-x-auto">
          <table className="min-w-full text-base">
            <thead>
              <tr className="border-b">
                <th className="px-4 py-3 font-semibold text-left">Cylinder Typy</th>
                {sizes.map((size) => (
                  <th key={size} className="px-4 py-3 font-semibold text-left">
                    Quantity ({size})
                  </th>
                ))}
                <th className="px-4 py-3 font-semibold text-left">Order Placed At</th>
              </tr>
            </thead>
            <tbody>
              {orderData?.orders?.length === 0 ? (
                <tr>
                  <td
                    colSpan={sizes.length + 2}
                    className="text-center py-8 text-gray-400"
                  >
                    No orders placed yet.
                  </td>
                </tr>
              ) : (
                orderData.orders.map((order, idx) => (
                  <tr className="border-b last:border-b-0" key={idx}>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-3 py-1 rounded-full font-medium text-sm gap-2 ${
                          order.status === "Filled Cylinder"
                            ? "bg-green-100 text-green-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            order.status === "Filled Cylinder"
                              ? "bg-green-500"
                              : "bg-red-500"
                          }`}
                        ></span>
                        {order.status}
                      </span>
                    </td>
                    {sizes.map((size) => (
                      <td key={size} className="px-4 py-3">
                        {order.quantities[size] || 0}
                      </td>
                    ))}
                    <td className="px-4 py-3">
                      {order.orderedAt?.split("T")[0]}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {/* Pagination */}
        <div className="flex flex-col md:flex-row items-center justify-center gap-4 mt-8">
          <button
            onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
            disabled={page === 1}
            className="flex items-center px-6 py-2 border border-gray-400 rounded-lg bg-white text-black font-medium gap-2 hover:bg-gray-50 transition disabled:opacity-50"
          >
            <span className="text-xl">&larr;</span> Previous Page
          </button>
          <button
            onClick={() =>
              setPage((prev) => Math.min(prev + 1, orderData.totalPages))
            }
            disabled={page === orderData.totalPages}
            className="flex items-center px-6 py-2 rounded-lg bg-green-500 text-white font-medium gap-2 hover:bg-green-600 transition disabled:opacity-50"
            style={{ minWidth: 130 }}
          >
            Next Page <span className="text-xl">&rarr;</span>
          </button>
          <span className="ml-0 md:ml-8 text-black text-base flex items-center gap-2">
            Page{" "}
            <span className="border border-gray-400 rounded-lg px-3 py-1">
              {page}
            </span>{" "}
            of {orderData.totalPages}
          </span>
        </div>
      </div>

      {/* Confirmation Modal */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-50 backdrop-blur-sm z-50">
          <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-md">
            <h2 className="text-lg font-semibold text-gray-800 text-center">
              Confirm Cylinder Order
            </h2>
            <p className="text-gray-600 text-center mt-2">
              Are you sure you want to place this order?
            </p>
            <div className="flex justify-center gap-4 mt-6">
              <button
                onClick={confirmOrder}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
              >
                Yes, Confirm
              </button>
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Inventory;




// "use client";

// import { useState } from "react";
// import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
// import { getInventoryHistory, updateInventory } from "../api";
// import { Package2 } from "lucide-react";
// import { axiosInstance } from "../lib/axios";

// const Inventory = () => {
//   const queryClient = useQueryClient();
//   const { data: user = {}, isLoading } = useQuery({
//     queryKey: ["authAdmin"],
//     queryFn: () => axiosInstance.get("/auth/me").then((res) => res.data),
//     retry: false,
//   });

//   const [selectedStatus, setSelectedStatus] = useState("");
//   const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
//   const [isFormOpen, setIsFormOpen] = useState(false);
//   const [page, setPage] = useState(1);
//   const [orderInputs, setOrderInputs] = useState({});

//   const { data: orderData = { orders: [], totalPages: 1 } } = useQuery({
//     queryKey: ["inventoryHistory", page],
//     queryFn: () => getInventoryHistory(page),
//     keepPreviousData: true,
//   });

//   const updateMutation = useMutation({
//     mutationFn: updateInventory,
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ["inventoryHistory"] });
//       queryClient.invalidateQueries({ queryKey: ["authAdmin"] });
//     },
//   });

//   const handleStatusChange = (e) => {
//     setSelectedStatus(e.target.value);
//   };

//   const handleInputChange = (e) => {
//     const { name, value } = e.target;
//     if (selectedStatus === "empty" && user.inventory.empty[name] < value) {
//       return;
//     }
//     setOrderInputs((prev) => ({ ...prev, [name]: value }));
//   };

//   const handleOrderSubmit = (e) => {
//     e.preventDefault();
//     if (!selectedStatus) {
//       alert("Please select a cylinder status.");
//       return;
//     }

//     const today = new Date().setHours(0, 0, 0, 0);
//     const selectedDate = new Date(orderInputs.date).setHours(0, 0, 0, 0);
//     if (selectedDate > today) {
//       alert(
//         "You cannot select a future date. Please select today or a past date."
//       );
//       return;
//     }

//     setIsConfirmModalOpen(true);
//   };

//   const confirmOrder = () => {
//     const newOrder = {
//       status:
//         selectedStatus === "filled" ? "Filled Cylinder" : "Empty Cylinder",
//       orderedAt: orderInputs.date,
//       quantities: {},
//     };

//     Object.keys(orderInputs).forEach((key) => {
//       if (key !== "date") {
//         newOrder.quantities[key] = Number(orderInputs[key]) || 0;
//       }
//     });

//     updateMutation.mutate(newOrder);
//     setSelectedStatus("");
//     setOrderInputs({});
//     setIsConfirmModalOpen(false);
//   };

//   const todayStr = new Date().toISOString().split("T")[0];
//   const sizes = user?.inventory?.filled ? Object.keys(user.inventory.filled) : [];

//   if (isLoading) {
//     return (
//       <div className="flex justify-center items-center h-64">
//         <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
//       </div>
//     );
//   }

//   return (
//     <div className="p-4 sm:p-6 max-w-7xl mx-auto">
//       {/* Dashboard Header */}
//       <h1 className="text-2xl sm:text-3xl font-bold mb-6 text-gray-800">
//         Inventory Dashboard
//       </h1>

//       {/* Inventory Stats */}
//       <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
//         {/* Filled Cylinders */}
//         <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
//           <div className="flex items-start">
//             <div className="p-3 rounded-full bg-blue-100 text-blue-600">
//               <Package2 size={24} />
//             </div>
//             <div className="ml-4 w-full">
//               <p className="text-sm text-gray-600 font-medium mb-4">
//                 Filled Cylinders
//               </p>
//               <div className="grid grid-cols-2 gap-3">
//                 {Object.keys(user.inventory.filled).map((key) => (
//                   <div
//                     key={key}
//                     className="flex items-center justify-between bg-blue-50 text-blue-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-blue-100"
//                   >
//                     <span>{key} kg</span>
//                     <span className="font-bold">
//                       {user.inventory.filled[key]}
//                     </span>
//                   </div>
//                 ))}
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* Empty Cylinders */}
//         <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
//           <div className="flex items-start">
//             <div className="p-3 rounded-full bg-yellow-100 text-yellow-600">
//               <Package2 size={24} />
//             </div>
//             <div className="ml-4 w-full">
//               <p className="text-sm text-gray-600 font-medium mb-4">
//                 Empty Cylinders
//               </p>
//               <div className="grid grid-cols-2 gap-3">
//                 {Object.keys(user.inventory.empty).map((key) => (
//                   <div
//                     key={key}
//                     className="flex items-center justify-between bg-yellow-50 text-yellow-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-yellow-100"
//                   >
//                     <span>{key} kg</span>
//                     <span className="font-bold">
//                       {user.inventory.empty[key]}
//                     </span>
//                   </div>
//                 ))}
//               </div>
//             </div>
//           </div>
//         </div>
//       </div>

//       {/* Order Form */}
//       <div className="bg-white rounded-xl shadow-md p-5 mb-8 transition-all hover:shadow-lg">
//         <div
//           className="flex justify-between items-center cursor-pointer"
//           onClick={() => setIsFormOpen(!isFormOpen)}
//         >
//           <h2 className="text-lg font-semibold text-gray-800">
//             Place Cylinder Order
//           </h2>
//           <span className="text-gray-500">{isFormOpen ? "▲" : "▼"}</span>
//         </div>
//         {isFormOpen && (
//           <form onSubmit={handleOrderSubmit} className="mt-4">
//             <div className="mb-4">
//               <p className="mb-2 font-medium text-gray-700">
//                 Select Cylinder Type:
//               </p>
//               <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-3 sm:space-y-0 sm:space-x-6">
//                 {["filled", "empty"].map((type) => (
//                   <label className="inline-flex items-center" key={type}>
//                     <input
//                       type="radio"
//                       name="status"
//                       value={type}
//                       checked={selectedStatus === type}
//                       onChange={handleStatusChange}
//                       className="form-radio text-blue-600 focus:ring-blue-500"
//                     />
//                     <span className="ml-2 capitalize text-gray-700">
//                       {type} Cylinder
//                     </span>
//                   </label>
//                 ))}
//               </div>
//             </div>

//             {selectedStatus && (
//               <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-4">
//                 {sizes.map((size) => (
//                   <div key={size}>
//                     <label className="block text-sm font-medium text-gray-700 mb-1">
//                       {size}
//                     </label>
//                     <input
//                       type="number"
//                       name={size}
//                       value={orderInputs[size] || "0"}
//                       onChange={handleInputChange}
//                       className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
//                       min="0"
//                       max={
//                         selectedStatus === "empty"
//                           ? user.inventory.empty[size]
//                           : undefined
//                       }
//                       required
//                     />
//                   </div>
//                 ))}
//                 <div>
//                   <label className="block text-sm font-medium text-gray-700 mb-1">
//                     Order Date
//                   </label>
//                   <input
//                     type="date"
//                     name="date"
//                     value={orderInputs.date}
//                     onChange={handleInputChange}
//                     className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
//                     max={todayStr}
//                     required
//                   />
//                 </div>
//               </div>
//             )}

//             <button
//               type="submit"
//               className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
//             >
//               Update Inventory
//             </button>
//           </form>
//         )}
//       </div>

//       {/* Confirmation Modal */}
//       {isConfirmModalOpen && (
//         <div className="fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-50 backdrop-blur-sm">
//           <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-md">
//             <h2 className="text-lg font-semibold text-gray-800 text-center">
//               Confirm Cylinder Order
//             </h2>
//             <p className="text-gray-600 text-center mt-2">
//               Are you sure you want to place this order?
//             </p>
//             <div className="flex justify-center gap-4 mt-6">
//               <button
//                 onClick={confirmOrder}
//                 className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
//               >
//                 Yes, Confirm
//               </button>
//               <button
//                 onClick={() => setIsConfirmModalOpen(false)}
//                 className="px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
//               >
//                 Cancel
//               </button>
//             </div>
//           </div>
//         </div>
//       )}

//       {/* Orders Table - MATCHES YOUR IMAGE */}
//       <div className="bg-white rounded-2xl p-0 mt-8 shadow-none border-none">
//         {/* Custom Header */}
//         <div className="flex flex-col sm:flex-row items-center justify-between px-6 pt-6 pb-2">
//           <div className="flex items-center gap-3">
//             <span className="w-6 h-6 rounded-full bg-blue-700 inline-block"></span>
//             <div>
//               <h2
//                 className="text-2xl font-bold text-gray-900"
//                 style={{ fontFamily: "Poppins, sans-serif" }}
//               >
//                 Order Details
//               </h2>
//               <p className="text-gray-500 text-sm -mt-1">
//                 29 - 25 March, 2025
//               </p>
//             </div>
//           </div>
//           <div className="flex items-center gap-4 w-full sm:w-auto mt-4 sm:mt-0">
//             <input
//               type="text"
//               placeholder="Search anything you want"
//               className="flex-1 sm:w-80 px-2 py-1 border-b border-gray-300 outline-none focus:border-blue-500 text-gray-700 bg-transparent"
//               disabled
//             />
//             <div className="flex items-center gap-2 ml-4">
//               <span className="flex items-center gap-2 text-gray-700 font-medium">
//                 <span className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
//                   <svg
//                     width="18"
//                     height="18"
//                     fill="none"
//                     viewBox="0 0 20 20"
//                   >
//                     <circle cx="10" cy="10" r="8" fill="#2563eb" />
//                   </svg>
//                 </span>
//                 test Agency
//               </span>
//               <span className="relative ml-2">
//                 {/* Notification bell icon */}
//                 <svg
//                   className="w-6 h-6 text-gray-400"
//                   fill="none"
//                   stroke="currentColor"
//                   strokeWidth="2"
//                   viewBox="0 0 24 24"
//                 >
//                   <path d="M15 17h5l-1.405-1.405C18.37 15.368 18 14.698 18 14V11c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C5.64 5.36 4 7.92 4 11v3c0 .698-.37 1.368-.595 1.595L2 17h5m5 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
//                 </svg>
//                 <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
//               </span>
//             </div>
//           </div>
//         </div>

//         {/* Table */}
//         <div className="overflow-x-auto px-2 pb-2">
//           <table
//             className="min-w-full border-separate border-spacing-y-2"
//             style={{ fontFamily: "Poppins, sans-serif" }}
//           >
//             <thead>
//               <tr>
//                 <th className="text-left font-semibold text-black border-b border-gray-300 pb-2">
//                   Cylinder Typy
//                 </th>
//                 {sizes.map((size) => (
//                   <th
//                     key={size}
//                     className="text-left font-semibold text-black border-b border-gray-300 pb-2"
//                   >
//                     Quantity ({size})
//                   </th>
//                 ))}
//                 <th className="text-left font-semibold text-black border-b border-gray-300 pb-2">
//                   Order Placed At
//                 </th>
//               </tr>
//             </thead>
//             <tbody>
//               {orderData?.orders?.length === 0 ? (
//                 <tr>
//                   <td
//                     colSpan={sizes.length + 2}
//                     className="text-center py-8 text-gray-400"
//                   >
//                     No orders placed yet.
//                   </td>
//                 </tr>
//               ) : (
//                 orderData.orders.map((order, idx) => (
//                   <tr key={idx} className="border-t-0">
//                     <td className="py-2">
//                       <span
//                         className={`inline-flex items-center px-3 py-1 rounded-full font-medium text-sm gap-2
//                         ${
//                           order.status === "Filled Cylinder"
//                             ? "bg-green-100 text-green-700"
//                             : "bg-red-100 text-red-700"
//                         }`}
//                       >
//                         <span
//                           className={`w-2 h-2 rounded-full
//                           ${
//                             order.status === "Filled Cylinder"
//                               ? "bg-green-500"
//                               : "bg-red-500"
//                           }`}
//                         ></span>
//                         {order.status}
//                       </span>
//                     </td>
//                     {sizes.map((size) => (
//                       <td key={size} className="text-center py-2 text-black">
//                         {order.quantities[size] || 0}
//                       </td>
//                     ))}
//                     <td className="py-2 text-black">
//                       {order.orderedAt?.split("T")[0]}
//                     </td>
//                   </tr>
//                 ))
//               )}
//             </tbody>
//           </table>
//         </div>

//         {/* Pagination */}
//         <div className="flex flex-col sm:flex-row justify-center sm:justify-between items-center gap-3 mt-6 px-6 pb-6">
//           <div className="flex gap-3">
//             <button
//               onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
//               disabled={page === 1}
//               className="px-6 py-2 border border-gray-400 rounded-xl bg-white text-black font-medium flex items-center gap-2 disabled:opacity-50"
//               style={{ fontFamily: "Poppins, sans-serif" }}
//             >
//               <span className="text-xl">←</span> Previous Page
//             </button>
//             <button
//               onClick={() =>
//                 setPage((prev) => Math.min(prev + 1, orderData.totalPages))
//               }
//               disabled={page === orderData.totalPages}
//               className="px-6 py-2 rounded-xl bg-green-500 text-white font-medium flex items-center gap-2 disabled:opacity-50"
//               style={{ fontFamily: "Poppins, sans-serif" }}
//             >
//               Next Page <span className="text-xl">→</span>
//             </button>
//           </div>
//           <div
//             className="flex items-center gap-2 mt-2 sm:mt-0"
//             style={{ fontFamily: "Poppins, sans-serif" }}
//           >
//             <span className="text-black text-base">Page</span>
//             <span className="border border-gray-400 rounded-lg px-3 py-1 text-black">
//               {page}
//             </span>
//             <span className="text-black text-base">of {orderData.totalPages}</span>
//           </div>
//         </div>
//       </div>
//     </div>
//   );
// };

// export default Inventory;





// "use client"

// import { useState } from "react"
// import { useQuery } from "@tanstack/react-query"
// import { getInventoryHistory } from "../api"
// import { axiosInstance } from "../lib/axios"

// const Inventory = () => {
//   const [page, setPage] = useState(1)

//   const { data: user = {} } = useQuery({
//     queryKey: ["authAdmin"],
//     queryFn: () => axiosInstance.get("/auth/me").then((res) => res.data),
//     retry: false,
//   })

//   const { data: orderData = { orders: [], totalPages: 1 } } = useQuery({
//     queryKey: ["inventoryHistory", page],
//     queryFn: () => getInventoryHistory(page),
//     keepPreviousData: true,
//   })

//   // Fallback sizes if user.inventory is not loaded yet
//   const sizes = user?.inventory?.filled
//     ? Object.keys(user.inventory.filled)
//     : ["10", "13", "15", "17", "19", "21"]

//   return (
//     <div className="p-6 bg-white min-h-screen rounded-2xl max-w-6xl mx-auto shadow-none relative">
//       {/* Header */}
//       <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between mb-6">
//         <div className="flex items-center gap-3">
//           <span className="w-6 h-6 rounded-full bg-blue-700 inline-block"></span>
//           <div>
//             <h1 className="text-2xl font-bold text-gray-900">Order Details</h1>
//             <p className="text-gray-500 text-sm -mt-1">29 - 25 March, 2025</p>
//           </div>
//         </div>
//         <div className="flex items-center gap-4 mt-4 sm:mt-0 w-full sm:w-auto">
//           <input
//             type="text"
//             placeholder="Search anything you want"
//             className="flex-1 sm:w-80 px-4 py-2 border-b border-gray-300 outline-none focus:border-blue-500 text-gray-700 bg-transparent"
//             disabled
//           />
//           <div className="flex items-center gap-2 ml-4">
//             <span className="flex items-center gap-2 text-gray-700 font-medium">
//               <span className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
//                 <svg width="18" height="18" fill="none" viewBox="0 0 20 20">
//                   <circle cx="10" cy="10" r="8" fill="#2563eb"/>
//                 </svg>
//               </span>
//               test Agency
//             </span>
//             <span className="relative ml-2">
//               {/* Notification bell icon */}
//               <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
//                 <path d="M15 17h5l-1.405-1.405C18.37 15.368 18 14.698 18 14V11c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C5.64 5.36 4 7.92 4 11v3c0 .698-.37 1.368-.595 1.595L2 17h5m5 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
//               </svg>
//               <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
//             </span>
//           </div>
//         </div>
//       </div>

//       {/* Orders Table */}
//       <div className="mt-2">
//         <div className="overflow-x-auto rounded-xl border border-gray-200">
//           <table className="min-w-full bg-white rounded-xl">
//             <thead>
//               <tr className="border-b border-gray-200">
//                 <th className="px-4 py-3 text-left font-semibold text-gray-800">Cylinder Typy</th>
//                 {sizes.map((size) => (
//                   <th key={size} className="px-4 py-3 text-center font-semibold text-gray-800">
//                     Quantity ({size})
//                   </th>
//                 ))}
//                 <th className="px-4 py-3 text-left font-semibold text-gray-800">Order Placed At</th>
//               </tr>
//             </thead>
//             <tbody>
//               {orderData?.orders?.length === 0 ? (
//                 <tr>
//                   <td colSpan={sizes.length + 2} className="text-center py-8 text-gray-400">
//                     No orders placed yet.
//                   </td>
//                 </tr>
//               ) : (
//                 orderData.orders.map((order, idx) => (
//                   <tr key={idx} className="border-b border-gray-100 last:border-b-0">
//                     <td className="px-4 py-3">
//                       <span className={`inline-flex items-center px-3 py-1 rounded-full font-medium text-sm gap-2
//                         ${order.status === "Filled Cylinder"
//                           ? "bg-green-100 text-green-700"
//                           : "bg-red-100 text-red-700"}`}>
//                         <span className={`w-2 h-2 rounded-full
//                           ${order.status === "Filled Cylinder"
//                             ? "bg-green-500"
//                             : "bg-red-500"}`}></span>
//                         {order.status}
//                       </span>
//                     </td>
//                     {sizes.map((size) => (
//                       <td key={size} className="px-4 py-3 text-center text-gray-800">
//                         {order.quantities[size] || 0}
//                       </td>
//                     ))}
//                     <td className="px-4 py-3 text-gray-800">
//                       {order.orderedAt?.split("T")[0]}
//                     </td>
//                   </tr>
//                 ))
//               )}
//             </tbody>
//           </table>
//         </div>

//         {/* Pagination */}
//         <div className="flex flex-col sm:flex-row justify-center sm:justify-between items-center gap-3 mt-8">
//           <div className="flex gap-3">
//             <button
//               onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
//               disabled={page === 1}
//               className="px-6 py-2 border border-gray-400 rounded-xl bg-white text-gray-800 font-medium flex items-center gap-2 disabled:opacity-50"
//             >
//               <span className="text-xl">←</span> Previous Page
//             </button>
//             <button
//               onClick={() => setPage((prev) => Math.min(prev + 1, orderData.totalPages))}
//               disabled={page === orderData.totalPages}
//               className="px-6 py-2 rounded-xl bg-green-500 text-white font-medium flex items-center gap-2 disabled:opacity-50"
//             >
//               Next Page <span className="text-xl">→</span>
//             </button>
//           </div>
//           <div className="flex items-center gap-2 mt-2 sm:mt-0">
//             <span className="text-gray-700 text-base">Page</span>
//             <span className="border border-gray-400 rounded-lg px-3 py-1 text-gray-800">{page}</span>
//             <span className="text-gray-700 text-base">of {orderData.totalPages}</span>
//           </div>
//         </div>
//       </div>
//     </div>
//   )
// }

// export default Inventory




// // import { useState } from "react"
// // import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
// // import { getInventoryHistory, updateInventory } from "../api"
// // import { Package2 } from "lucide-react"
// // import {axiosInstance} from "../lib/axios"

// // const Inventory = () => {
// //   const queryClient = useQueryClient()
// //   const { data: user = {}, isLoading } = useQuery({
// //      queryKey: ["authAdmin"],
// //      queryFn: () => axiosInstance.get("/auth/me").then((res) => res.data),
// //      retry: false, 
// //     })

// //   const [selectedStatus, setSelectedStatus] = useState("")
// //   const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false)
// //   const [isFormOpen, setIsFormOpen] = useState(false) // New state for form toggle
// //   const [page, setPage] = useState(1)



// //   const [orderInputs, setOrderInputs] = useState({})

// //   const {data: orderData = { orders: [], totalPages: 1 }} = useQuery({
// //     queryKey: ["inventoryHistory",page],
// //     queryFn: () => getInventoryHistory(page),
// //     keepPreviousData: true,
// //   })

// //   const updateMutation = useMutation({
// //     mutationFn: updateInventory,
// //     onSuccess: () => {
// //       queryClient.invalidateQueries({ queryKey: ["inventoryHistory"] })
// //       queryClient.invalidateQueries({ queryKey: ["authAdmin"] })
// //     },
// //   })

// //   const handleStatusChange = (e) => {
// //     setSelectedStatus(e.target.value)
// //   }

// //   const handleInputChange = (e) => {
// //     const { name, value } = e.target
// //     if (selectedStatus === "empty" && user.inventory.empty[name] < value) {
// //       return
// //     }
// //     setOrderInputs((prev) => ({ ...prev, [name]: value }))
// //   }

// //   const handleOrderSubmit = (e) => {
// //     e.preventDefault()
// //     if (!selectedStatus) {
// //       alert("Please select a cylinder status.")
// //       return
// //     }

// //     const today = new Date().setHours(0, 0, 0, 0)
// //     const selectedDate = new Date(orderInputs.date).setHours(0, 0, 0, 0)
// //     if (selectedDate > today) {
// //       alert("You cannot select a future date. Please select today or a past date.")
// //       return
// //     }

// //     setIsConfirmModalOpen(true)
// //   }

// //   const confirmOrder = () => {
// //     const newOrder = {
// //       status: selectedStatus === "filled" ? "Filled Cylinder" : "Empty Cylinder",
// //       orderedAt: orderInputs.date,
// //       quantities: {},
// //     }

// //     Object.keys(orderInputs).forEach((key) => {
// //       if (key !== "date") {
// //         newOrder.quantities[key] = Number(orderInputs[key]) || 0
// //       }
// //     })

// //     updateMutation.mutate(newOrder)
// //     setSelectedStatus("")
// //     setOrderInputs({})
// //     setIsConfirmModalOpen(false)
    
// //   }

// //   const todayStr = new Date().toISOString().split("T")[0]
// //   const sizes = Object.keys(user.inventory.filled)


// //   if(isLoading){
// //     return (
// //       <div className="flex justify-center items-center h-64">
// //         <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
// //       </div>
// //     )
// //   }

// //   return (
// //     <div className="p-4 sm:p-6 max-w-7xl mx-auto">
// //       <h1 className="text-2xl sm:text-3xl font-bold mb-6 text-gray-800">Inventory Dashboard</h1>

// //       {/* Inventory Stats */}
// //       <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
// //         {/* Filled Cylinders */}
// //         <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
// //           <div className="flex items-start">
// //             <div className="p-3 rounded-full bg-blue-100 text-blue-600">
// //               <Package2 size={24} />
// //             </div>
// //             <div className="ml-4 w-full">
// //               <p className="text-sm text-gray-600 font-medium mb-4">Filled Cylinders</p>
// //               <div className="grid grid-cols-2 gap-3">
// //                 {Object.keys(user.inventory.filled).map((key) => (
// //                   <div
// //                     key={key}
// //                     className="flex items-center justify-between bg-blue-50 text-blue-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-blue-100"
// //                   >
// //                     <span>{key} kg</span>
// //                     <span className="font-bold">{user.inventory.filled[key]}</span>
// //                   </div>
// //                 ))}
// //               </div>
// //             </div>
// //           </div>
// //         </div>

// //         {/* Empty Cylinders */}
// //         <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
// //           <div className="flex items-start">
// //             <div className="p-3 rounded-full bg-yellow-100 text-yellow-600">
// //               <Package2 size={24} />
// //             </div>
// //             <div className="ml-4 w-full">
// //               <p className="text-sm text-gray-600 font-medium mb-4">Empty Cylinders</p>
// //               <div className="grid grid-cols-2 gap-3">
// //                 {Object.keys(user.inventory.empty).map((key) => (
// //                   <div
// //                     key={key}
// //                     className="flex items-center justify-between bg-yellow-50 text-yellow-700 px-3 py-2 rounded-lg text-sm font-medium transition-colors hover:bg-yellow-100"
// //                   >
// //                     <span>{key} kg</span>
// //                     <span className="font-bold">{user.inventory.empty[key]}</span>
// //                   </div>
// //                 ))}
// //               </div>
// //             </div>
// //           </div>
// //         </div>
// //       </div>

// //       {/* Order Form */}
// //       <div className="bg-white rounded-xl shadow-md p-5 mb-8 transition-all hover:shadow-lg">
// //         <div
// //           className="flex justify-between items-center cursor-pointer"
// //           onClick={() => setIsFormOpen(!isFormOpen)}
// //         >
// //           <h2 className="text-lg font-semibold text-gray-800">Place Cylinder Order</h2>
// //           <span className="text-gray-500">{isFormOpen ? "▲" : "▼"}</span>
// //         </div>
// //         {isFormOpen && (
// //           <form onSubmit={handleOrderSubmit} className="mt-4">
// //             <div className="mb-4">
// //               <p className="mb-2 font-medium text-gray-700">Select Cylinder Type:</p>
// //               <div className="flex flex-col sm:flex-row items-start sm:items-center space-y-3 sm:space-y-0 sm:space-x-6">
// //                 {["filled", "empty"].map((type) => (
// //                   <label className="inline-flex items-center" key={type}>
// //                     <input
// //                       type="radio"
// //                       name="status"
// //                       value={type}
// //                       checked={selectedStatus === type}
// //                       onChange={handleStatusChange}
// //                       className="form-radio text-blue-600 focus:ring-blue-500"
// //                     />
// //                     <span className="ml-2 capitalize text-gray-700">{type} Cylinder</span>
// //                   </label>
// //                 ))}
// //               </div>
// //             </div>

// //             {selectedStatus && (
// //               <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 mb-4">
// //                 {sizes.map((size) => (
// //                   <div key={size}>
// //                     <label className="block text-sm font-medium text-gray-700 mb-1">
// //                       {size}
// //                     </label>
// //                     <input
// //                       type="number"
// //                       name={size}
// //                       value={orderInputs[size] || "0"}
// //                       onChange={handleInputChange}
// //                       className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
// //                       min="0"
// //                       max={selectedStatus === "empty" ? user.inventory.empty[size] : undefined}
                      
// //                       required
// //                     />
// //                   </div>
// //                 ))}
// //                 <div>
// //                 <label className="block text-sm font-medium text-gray-700 mb-1">
// //                   Order Date
// //                 </label>
// //                 <input
// //                   type="date"
// //                   name="date"
// //                   value={orderInputs.date}
// //                   onChange={handleInputChange}
// //                   className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
// //                   max={todayStr} 
// //                   required
// //                 />
// //               </div>
// //               </div>
              
// //             )}
              
// //             <button
// //               type="submit"
// //               className="mt-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
// //             >
// //               Update Inventory
// //             </button>
// //           </form>
// //         )}
// //       </div>

// //       {/* Confirmation Modal */}
// //       {isConfirmModalOpen && (
// //         <div className="fixed inset-0 flex items-center justify-center bg-gray-500 bg-opacity-50 backdrop-blur-sm">
// //           <div className="bg-white p-6 rounded-xl shadow-2xl w-full max-w-md">
// //             <h2 className="text-lg font-semibold text-gray-800 text-center">
// //               Confirm Cylinder Order
// //             </h2>
// //             <p className="text-gray-600 text-center mt-2">
// //               Are you sure you want to place this order?
// //             </p>
// //             <div className="flex justify-center gap-4 mt-6">
// //               <button
// //                 onClick={confirmOrder}
// //                 className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
// //               >
// //                 Yes, Confirm
// //               </button>
// //               <button
// //                 onClick={() => setIsConfirmModalOpen(false)}
// //                 className="px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
// //               >
// //                 Cancel
// //               </button>
// //             </div>
// //           </div>
// //         </div>
// //       )}

// //       {/* Orders Table */}
// //       <div className="bg-white rounded-xl shadow-md p-5 transition-all hover:shadow-lg">
// //         <h2 className="text-lg font-semibold mb-4 text-gray-800">Order Details</h2>
// //         {orderData?.orders?.length === 0 ? (
// //           <p className="text-gray-500 text-center py-8">No orders placed yet.</p>
// //         ) : (
// //           <div className="overflow-x-auto">
// //             <table className="min-w-full divide-y divide-gray-200">
// //               <thead className="bg-gray-50">
// //                 <tr>
// //                   <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Cylinder Type</th>
// //                   {sizes.map((size) => (
// //                     <th key={size} className="px-4 py-3 text-left text-sm font-medium text-gray-500">
// //                       Quantity ({size})
// //                     </th>
// //                   ))}
// //                   <th className="px-4 py-3 text-left text-sm font-medium text-gray-500">Order Placed At</th>
// //                 </tr>
// //               </thead>
// //               <tbody className="bg-white divide-y divide-gray-200">
// //                 {orderData?.orders?.map((order, index) => (
// //                   <tr key={index} className="hover:bg-gray-50">
// //                     <td className="px-4 py-4 whitespace-nowrap">
// //                       <span
// //                         className={`inline-block px-3 py-1 text-sm font-semibold rounded-full ${
// //                           order.status === "Filled Cylinder"
// //                             ? "bg-green-100 text-green-700"
// //                             : "bg-red-100 text-red-700"
// //                         }`}
// //                       >
// //                         {order.status}
// //                       </span>
// //                     </td>
// //                     {sizes.map((size) => (
// //                       <td key={size} className="px-4 py-4 whitespace-nowrap text-sm text-gray-700">
// //                         {order.quantities[size] || 0}
// //                       </td>
// //                     ))}
// //                     <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-700">
// //                       {order.orderedAt.split("T")[0]}
// //                     </td>
// //                   </tr>
// //                 ))}
// //               </tbody>
// //             </table>
// //             <div className="flex justify-between items-center mt-4 px-2">
// //             <button
// //               onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
// //               disabled={page === 1}
// //               className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
// //             >
// //               Previous
// //             </button>

// //             <span className="text-sm text-gray-600">Page {page} of {orderData.totalPages}</span>

// //             <button
// //               onClick={() => setPage((prev) => Math.min(prev + 1, orderData.totalPages))}
// //               disabled={page === orderData.totalPages}
// //               className="px-4 py-2 bg-gray-200 rounded disabled:opacity-50"
// //             >
// //               Next
// //             </button>
// //           </div>

// //           </div>
// //         )}
// //       </div>
// //     </div>
// //   )
// // }

// // export default Inventory