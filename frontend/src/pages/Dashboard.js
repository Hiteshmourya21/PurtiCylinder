import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getDashboardData } from "../api";

const Dashboard = () => {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboardData"],
    queryFn: getDashboardData,
  });

  // Safely get user data; default to an empty object if not found
  const user = queryClient.getQueryData(["authAdmin"]) || {};

  // Safely calculate filled and empty cylinders
  // Use optional chaining for 'inventory', 'filled', 'empty' to prevent errors if they are undefined
  const filledCylinders = Object.keys(user?.inventory?.filled || {}).map((key) => user?.inventory?.filled[key]).reduce((a, b) => a + b, 0);
  const emptyCylinders = Object.keys(user?.inventory?.empty || {}).map((key) => user?.inventory?.empty[key]).reduce((a, b) => a + b, 0);

  // Dummy orders for illustration
  const orders = [
    {
      id: "#234",
      user: "Pranjal Sharma",
      avatar: "/PNG/iconamoon_profile-fill.png",
      date: "28/05/2025",
      timeslot: "05:35 AM to 09:30 PM",
      location: "16 a, Sector 6 Burry Road Chhattisgarh Bhilai",
      driver: "James Bond",
      status: "Ongoing",
    },
    {
      id: "#235",
      user: "Aisha Khan",
      avatar: "/PNG/iconamoon_profile-fill.png",
      date: "29/05/2025",
      timeslot: "09:00 AM to 12:00 PM",
      location: "B-4, Green Park, Delhi",
      driver: "Alice Smith",
      status: "Delivered",
    },
    {
      id: "#236",
      user: "Rahul Verma",
      avatar: "/PNG/iconamoon_profile-fill.png",
      date: "30/05/2025",
      timeslot: "02:00 PM to 06:00 PM",
      location: "Plot No. 10, MG Road, Bangalore",
      driver: "Bob Johnson",
      status: "Canceled",
    },
    {
      id: "#237",
      user: "Priya Singh",
      avatar: "/PNG/iconamoon_profile-fill.png",
      date: "31/05/2025",
      timeslot: "10:00 AM to 01:00 PM",
      location: "Sector 18, Cyber City, Gurgaon",
      driver: "Charlie Brown",
      status: "Ongoing",
    },
  ];

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
        <p>Error loading dashboard data. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="bg-[#FAFAFB] min-h-screen px-4 py-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-2">
        <div>
          <h1 className="text-3xl font-bold font-sans text-[#22223B]">Dashboard</h1>
          <span className="text-xs text-gray-400 font-medium ml-1">29 - 25 March, 2025</span>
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
              <img src="/PNG/Group 120.png" alt="Agency" className="w-4 h-4" />
            </span>
            test Agency
          </span>
          <span className="relative ml-2">
            <img src="/PNG/notification 1.png" alt="Notifications" className="w-6 h-6" />
            <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
          </span>
        </div>
      </div>

      {/* Today's sales summary */}
      <div className="mt-6 mb-2">
        <h2 className="text-base font-semibold text-gray-700">Today's sales</h2>
        <span className="text-xs text-gray-400">Sales Summary</span>
      </div>

      {/* Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 mb-8">
        {/* Inventory */}
        <div className="rounded-xl bg-[#FBEAEA] p-6 flex flex-col gap-1 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-full bg-[#F8B4B4] text-white">
              <img src="/SVG/gas-cylinder-icon 1.svg" alt="Inventory" className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-[#C53030]">Inventory</span>
          </div>
          <div className="flex items-end gap-2">
            <span className="text-3xl font-bold text-[#22223B]">{filledCylinders}</span>
            <span className="text-base font-semibold text-[#22223B]">|</span>
            <span className="text-lg font-semibold text-[#22223B]">{emptyCylinders}</span>
          </div>
          <div className="flex items-center gap-2 text-xs mt-1">
            <span className="text-[#C53030] font-semibold">Filled</span>
            <span className="text-[#A0AEC0]">Empty</span>
          </div>
          <div className="text-xs text-[#C53030] mt-2 font-medium">+8% sales from yesterdays</div>
        </div>
        {/* Total Orders */}
        <div className="rounded-xl bg-[#FFF4DF] p-6 flex flex-col gap-1 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-full bg-[#FCD34D] text-white">
              <img src="/SVG/Order.svg" alt="Total Orders" className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-[#B7791F]">Totals Orders</span>
          </div>
          <span className="text-3xl font-bold text-[#22223B]">{data?.totalOrders || 0}</span>
          <div className="text-xs text-[#B7791F] mt-2 font-medium">+8% sales from yesterdays</div>
        </div>
        {/* Pending Orders */}
        <div className="rounded-xl bg-[#EAFBEA] p-6 flex flex-col gap-1 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-full bg-[#38A169] text-white">
              <img src="/SVG/carbon_notification.svg" alt="Pending Orders" className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-[#38A169]">Pending Orders</span>
          </div>
          <span className="text-3xl font-bold text-[#22223B]">{data?.pendingOrders || 0}</span>
          <div className="text-xs text-[#38A169] mt-2 font-medium">+8% sales from yesterdays</div>
        </div>
        {/* Completed Orders */}
        <div className="rounded-xl bg-[#F0EAFB] p-6 flex flex-col gap-1 shadow-sm">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 rounded-full bg-[#9F7AEA] text-white">
              {/* Using a different icon since CheckCircle.svg doesn't exist in your directory */}
              <img src="/SVG/Group 122.svg" alt="Completed Orders" className="w-6 h-6" />
            </div>
            <span className="text-xs font-semibold text-[#6B46C1]">Completed Orders</span>
          </div>
          <span className="text-3xl font-bold text-[#22223B]">{data?.completedOrders || 0}</span>
          <div className="text-xs text-[#6B46C1] mt-2 font-medium">+8% sales from yesterdays</div>
        </div>
      </div>

      {/* Orders Table */}
      <div className="mt-6">
        <div className="flex items-center gap-6 mb-2">
          <span className="text-[#2563eb] font-semibold text-base cursor-pointer border-b-2 border-[#2563eb] pb-1">New Orders</span>
          <span className="text-gray-400 font-semibold text-base">105 Total</span>
          <div className="ml-auto flex gap-2">
            <button className="px-4 py-1 rounded-full bg-[#2563eb] text-white text-xs font-semibold">New</button>
            <button className="px-4 py-1 rounded-full bg-gray-100 text-gray-500 text-xs font-semibold">Delivered</button>
            <button className="px-4 py-1 rounded-full bg-gray-100 text-gray-500 text-xs font-semibold">Canceled</button>
            <button className="px-4 py-1 rounded-full bg-gray-100 text-gray-500 text-xs font-semibold">All</button>
          </div>
        </div>
        <div className="overflow-x-auto bg-white rounded-xl shadow-sm">
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-[#22223B] font-semibold border-b">
                <th className="py-3 px-4 text-left">ID</th>
                <th className="py-3 px-4 text-left">User Name</th>
                <th className="py-3 px-4 text-left">Date</th>
                <th className="py-3 px-4 text-left">Time-slot</th>
                <th className="py-3 px-4 text-left">Location</th>
                <th className="py-3 px-4 text-left">Driver</th>
                <th className="py-3 px-4 text-left">Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order, idx) => (
                <tr className="border-b last:border-b-0 hover:bg-gray-50" key={idx}>
                  <td className="py-3 px-4">{order.id}</td>
                  <td className="py-3 px-4 flex items-center gap-2">
                    <img src={order.avatar} alt="avatar" className="w-7 h-7 rounded-full object-cover" />
                    <span className="font-medium">{order.user}</span>
                  </td>
                  <td className="py-3 px-4">{order.date}</td>
                  <td className="py-3 px-4">{order.timeslot}</td>
                  <td className="py-3 px-4">{order.location}</td>
                  <td className="py-3 px-4">{order.driver}</td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-4 py-1 rounded-full font-semibold text-xs ${
                        order.status === "Ongoing"
                          ? "bg-orange-500 text-white"
                          : order.status === "Delivered"
                          ? "bg-green-500 text-white"
                          : order.status === "Canceled"
                          ? "bg-red-500 text-white"
                          : "bg-gray-200 text-gray-800" // Default/fallback color
                      }`}
                    >
                      {order.status}
                    </span>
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

// import { useQuery, useQueryClient } from "@tanstack/react-query"
// import { getDashboardData } from "../api"
// import { Package2, ShoppingCart, Clock, CheckCircle } from "lucide-react"

// const Dashboard = () => {
//   const queryClient = useQueryClient()
//   const { data, isLoading, error } = useQuery({
//     queryKey: ["dashboardData"],
//     queryFn: getDashboardData,
//   })

//   const user = queryClient.getQueryData(["authAdmin"])
//   const filledCylinders = Object.keys(user?.inventory?.filled || {}).map((key) => user?.inventory?.filled[key]).reduce((a, b) => a + b, 0)
//   const emptyCylinders = Object.keys(user?.inventory?.empty || {}).map((key) => user?.inventory?.empty[key]).reduce((a, b) => a + b, 0)

//   if (isLoading) {
//     return (
//       <div className="flex justify-center items-center h-64">
//         <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
//       </div>
//     )
//   }

//   if (error) {
//     return (
//       <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
//         <p>Error loading dashboard data. Please try again.</p>
//       </div>
//     )
//   }

//   // Dummy orders for illustration
//   const orders = [
//     {
//       id: "#234",
//       user: "Pranjal Sharma",
//       avatar: "https://randomuser.me/api/portraits/men/32.jpg",
//       date: "28/05/2025",
//       timeslot: "05:35 AM to 09:30 PM",
//       location: "16 a, Sector 6 Burry Road Chhattisgarh Bhilai",
//       driver: "James Bond",
//       status: "Ongoing",
//     },
//     {
//       id: "#234",
//       user: "Pranjal Sharma",
//       avatar: "https://randomuser.me/api/portraits/men/32.jpg",
//       date: "28/05/2025",
//       timeslot: "05:35 AM to 09:30 PM",
//       location: "16 a, Sector 6 Burry Road Chhattisgarh Bhilai",
//       driver: "James Bond",
//       status: "Ongoing",
//     },
//     {
//       id: "#234",
//       user: "Pranjal Sharma",
//       avatar: "https://randomuser.me/api/portraits/men/32.jpg",
//       date: "28/05/2025",
//       timeslot: "05:35 AM to 09:30 PM",
//       location: "16 a, Sector 6 Burry Road Chhattisgarh Bhilai",
//       driver: "James Bond",
//       status: "Ongoing",
//     },
//     {
//       id: "#234",
//       user: "Pranjal Sharma",
//       avatar: "https://randomuser.me/api/portraits/men/32.jpg",
//       date: "28/05/2025",
//       timeslot: "05:35 AM to 09:30 PM",
//       location: "16 a, Sector 6 Burry Road Chhattisgarh Bhilai",
//       driver: "James Bond",
//       status: "Ongoing",
//     },
//   ]

//   return (
//     <div className="bg-[#FAFAFB] min-h-screen px-4 py-6">
//       {/* Header */}
//       <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-2">
//         <div>
//           <h1 className="text-3xl font-bold font-sans text-[#22223B]">Dashboard</h1>
//           <span className="text-xs text-gray-400 font-medium ml-1">29 - 25 March, 2025</span>
//         </div>
//         <div className="flex-1 flex justify-center md:justify-center mt-3 md:mt-0">
//           <input
//             type="text"
//             placeholder="Search anything you want"
//             className="w-full max-w-md border-b border-gray-300 bg-transparent px-2 py-1 text-gray-700 placeholder-gray-400 outline-none focus:border-blue-500"
//             disabled
//           />
//         </div>
//         <div className="flex items-center gap-2 mt-4 md:mt-0">
//           <span className="flex items-center gap-1 text-gray-700 font-medium">
//             <span className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
//               <svg width="18" height="18" fill="none" viewBox="0 0 20 20">
//                 <circle cx="10" cy="10" r="8" fill="#2563eb" />
//               </svg>
//             </span>
//             test Agency
//           </span>
//           <span className="relative ml-2">
//             {/* Notification bell */}
//             <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
//               <path d="M15 17h5l-1.405-1.405C18.37 15.368 18 14.698 18 14V11c0-3.07-1.64-5.64-4.5-6.32V4a1.5 1.5 0 0 0-3 0v.68C5.64 5.36 4 7.92 4 11v3c0 .698-.37 1.368-.595 1.595L2 17h5m5 0v1a3 3 0 1 1-6 0v-1m6 0H9" />
//             </svg>
//             <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
//           </span>
//         </div>
//       </div>

//       {/* Today's sales summary */}
//       <div className="mt-6 mb-2">
//         <h2 className="text-base font-semibold text-gray-700">Today's sales</h2>
//         <span className="text-xs text-gray-400">Sales Summery</span>
//       </div>

//       {/* Cards */}
//       <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6 mb-8">
//         {/* Inventory */}
//         <div className="rounded-xl bg-[#FBEAEA] p-6 flex flex-col gap-1 shadow-sm">
//           <div className="flex items-center gap-3 mb-2">
//             <div className="p-2 rounded-full bg-[#F8B4B4] text-white">
//               <Package2 size={24} />
//             </div>
//             <span className="text-xs font-semibold text-[#C53030]">Inventory</span>
//           </div>
//           <div className="flex items-end gap-2">
//             <span className="text-3xl font-bold text-[#22223B]">{filledCylinders || 0}</span>
//             <span className="text-base font-semibold text-[#22223B]">|</span>
//             <span className="text-lg font-semibold text-[#22223B]">{emptyCylinders || 0}</span>
//           </div>
//           <div className="flex items-center gap-2 text-xs mt-1">
//             <span className="text-[#C53030] font-semibold">Filled</span>
//             <span className="text-[#A0AEC0]">Empty</span>
//           </div>
//           <div className="text-xs text-[#C53030] mt-2 font-medium">+8% sales from yesterdays</div>
//         </div>
//         {/* Total Orders */}
//         <div className="rounded-xl bg-[#FFF4DF] p-6 flex flex-col gap-1 shadow-sm">
//           <div className="flex items-center gap-3 mb-2">
//             <div className="p-2 rounded-full bg-[#FCD34D] text-white">
//               <ShoppingCart size={24} />
//             </div>
//             <span className="text-xs font-semibold text-[#B7791F]">Totals Orders</span>
//           </div>
//           <span className="text-3xl font-bold text-[#22223B]">{data?.totalOrders || 0}</span>
//           <div className="text-xs text-[#B7791F] mt-2 font-medium">+8% sales from yesterdays</div>
//         </div>
//         {/* Pending Orders */}
//         <div className="rounded-xl bg-[#EAFBEA] p-6 flex flex-col gap-1 shadow-sm">
//           <div className="flex items-center gap-3 mb-2">
//             <div className="p-2 rounded-full bg-[#38A169] text-white">
//               <Clock size={24} />
//             </div>
//             <span className="text-xs font-semibold text-[#38A169]">Pending Orders</span>
//           </div>
//           <span className="text-3xl font-bold text-[#22223B]">{data?.pendingOrders || 0}</span>
//           <div className="text-xs text-[#38A169] mt-2 font-medium">+8% sales from yesterdays</div>
//         </div>
//         {/* Completed Orders */}
//         <div className="rounded-xl bg-[#F0EAFB] p-6 flex flex-col gap-1 shadow-sm">
//           <div className="flex items-center gap-3 mb-2">
//             <div className="p-2 rounded-full bg-[#9F7AEA] text-white">
//               <CheckCircle size={24} />
//             </div>
//             <span className="text-xs font-semibold text-[#6B46C1]">Completed Orders</span>
//           </div>
//           <span className="text-3xl font-bold text-[#22223B]">{data?.completedOrders || 0}</span>
//           <div className="text-xs text-[#6B46C1] mt-2 font-medium">+8% sales from yesterdays</div>
//         </div>
//       </div>

//       {/* Orders Table */}
//       <div className="mt-6">
//         <div className="flex items-center gap-6 mb-2">
//           <span className="text-[#2563eb] font-semibold text-base cursor-pointer border-b-2 border-[#2563eb] pb-1">New Orders</span>
//           <span className="text-gray-400 font-semibold text-base">105 Total</span>
//           <div className="ml-auto flex gap-2">
//             <button className="px-4 py-1 rounded-full bg-[#2563eb] text-white text-xs font-semibold">New</button>
//             <button className="px-4 py-1 rounded-full bg-gray-100 text-gray-500 text-xs font-semibold">Delivered</button>
//             <button className="px-4 py-1 rounded-full bg-gray-100 text-gray-500 text-xs font-semibold">Canceled</button>
//             <button className="px-4 py-1 rounded-full bg-gray-100 text-gray-500 text-xs font-semibold">All</button>
//           </div>
//         </div>
//         <div className="overflow-x-auto bg-white rounded-xl shadow-sm">
//           <table className="min-w-full text-sm">
//             <thead>
//               <tr className="text-[#22223B] font-semibold border-b">
//                 <th className="py-3 px-4 text-left">ID</th>
//                 <th className="py-3 px-4 text-left">User Name</th>
//                 <th className="py-3 px-4 text-left">Date</th>
//                 <th className="py-3 px-4 text-left">Time-slot</th>
//                 <th className="py-3 px-4 text-left">Location</th>
//                 <th className="py-3 px-4 text-left">Driver</th>
//                 <th className="py-3 px-4 text-left">Status</th>
//               </tr>
//             </thead>
//             <tbody>
//               {orders.map((order, idx) => (
//                 <tr className="border-b last:border-b-0 hover:bg-gray-50" key={idx}>
//                   <td className="py-3 px-4">{order.id}</td>
//                   <td className="py-3 px-4 flex items-center gap-2">
//                     <img src={order.avatar} alt="avatar" className="w-7 h-7 rounded-full object-cover" />
//                     <span className="font-medium">{order.user}</span>
//                   </td>
//                   <td className="py-3 px-4">{order.date}</td>
//                   <td className="py-3 px-4">{order.timeslot}</td>
//                   <td className="py-3 px-4">{order.location}</td>
//                   <td className="py-3 px-4">{order.driver}</td>
//                   <td className="py-3 px-4">
//                     <span className="inline-block px-4 py-1 rounded-full bg-orange-500 text-white font-semibold text-xs">
//                       {order.status}
//                     </span>
//                   </td>
//                 </tr>
//               ))}
//             </tbody>
//           </table>
//         </div>
//       </div>
//     </div>
//   )
// }

// export default Dashboard



// import { useQuery, useQueryClient } from "@tanstack/react-query"
// import { getDashboardData } from "../api"
// import { Package2, ShoppingCart, Clock, CheckCircle } from "lucide-react"

// const Dashboard = () => {
//   const queryClient = useQueryClient()
//   const { data, isLoading, error } = useQuery({
//     queryKey: ["dashboardData"],
//     queryFn: getDashboardData,
//   })


//   const user = queryClient.getQueryData(["authAdmin"])
//   if (isLoading) {
//     return (
//       <div className="flex justify-center items-center h-64">
//         <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
//       </div>
//     )
//   }

//   if (error) {
//     return (
//       <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
//         <p>Error loading dashboard data. Please try again.</p>
//       </div>
//     )
//   }


//   const filledCylinders = Object.keys(user?.inventory?.filled).map((key) => user?.inventory?.filled[key]).reduce((a, b) => a + b, 0);
//   const emptyCylinders = Object.keys(user?.inventory?.empty).map((key) => user?.inventory?.empty[key]).reduce((a, b) => a + b, 0);


//   return (
//     <div>
//       <h1 className="text-2xl font-bold mb-6">Dashboard</h1>

//       <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
//         {/* Inventory Card */}
//         <div className="bg-white rounded-lg shadow p-6">
//           <div className="flex items-center">
//             <div className="p-3 rounded-full bg-blue-100 text-blue-600">
//               <Package2 size={24} />
//             </div>
//             <div className="ml-4">
//               <p className="text-sm text-gray-500 font-medium">Inventory</p>
//               <div className="flex space-x-4 mt-1">
//                 <div>
//                   <p className="text-xl font-bold">{filledCylinders ||0}</p>
//                   <p className="text-xs text-gray-500">Filled</p>
//                 </div>
//                 <div>
//                   <p className="text-xl font-bold">{emptyCylinders || 0}</p>
//                   <p className="text-xs text-gray-500">Empty</p>
//                 </div>
//               </div>
//             </div>
//           </div>
//         </div>

//         {/* Total Orders Card */}
//         <div className="bg-white rounded-lg shadow p-6">
//           <div className="flex items-center">
//             <div className="p-3 rounded-full bg-green-100 text-green-600">
//               <ShoppingCart size={24} />
//             </div>
//             <div className="ml-4">
//               <p className="text-sm text-gray-500 font-medium">Total Orders</p>
//               <p className="text-xl font-bold">{data?.totalOrders || 0}</p>
//             </div>
//           </div>
//         </div>

//         {/* Pending Orders Card */}
//         <div className="bg-white rounded-lg shadow p-6">
//           <div className="flex items-center">
//             <div className="p-3 rounded-full bg-yellow-100 text-yellow-600">
//               <Clock size={24} />
//             </div>
//             <div className="ml-4">
//               <p className="text-sm text-gray-500 font-medium">Pending Orders</p>
//               <p className="text-xl font-bold">{data?.pendingOrders || 0}</p>
//             </div>
//           </div>
//         </div>

//         {/* Completed Orders Card */}
//         <div className="bg-white rounded-lg shadow p-6">
//           <div className="flex items-center">
//             <div className="p-3 rounded-full bg-purple-100 text-purple-600">
//               <CheckCircle size={24} />
//             </div>
//             <div className="ml-4">
//               <p className="text-sm text-gray-500 font-medium">Completed Orders</p>
//               <p className="text-xl font-bold">{data?.completedOrders || 0}</p>
//             </div>
//           </div>
//         </div>
//       </div>

//       {/* Recent Activity Section */}
//       <div className="bg-white rounded-lg shadow p-6">
//         <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
//         <div className="border-t">
//           <p className="py-4 text-gray-500 text-center">Connect to the API to display recent activities</p>
//         </div>
//       </div>
//     </div>
//   )
// }

// export default Dashboard

