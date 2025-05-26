"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getUsers, registerUser, updateCylinderPrice } from "../api"
import { Phone, Mail, User, IndianRupee } from "lucide-react"
import { useNavigate } from "react-router-dom"

const Customers = () => {
  const navigate = useNavigate()

  const queryClient = useQueryClient()
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    role: "consumer",
    address: "",
  })
  const [priceData, setPriceData] = useState({
    consumerId: "",
    price: "",
  })

  // Fetch all users
  const {
    data: users,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["users"],
    queryFn: getUsers,
    select: (data) => data.filter((user) => user.role === "consumer"),
  })

  // Register user mutation
  const registerMutation = useMutation({
    mutationFn: registerUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] })
      setFormData({
        name: "",
        email: "",
        password: "",
        phone: "",
        role: "consumer",
        address: "",
      })
    },
  })

  // Update cylinder price mutation
  const updatePriceMutation = useMutation({
    mutationFn: updateCylinderPrice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] })
      setPriceData({
        consumerId: "",
        price: "",
      })
    },
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handlePriceChange = (e) => {
    const { name, value } = e.target
    setPriceData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    registerMutation.mutate(formData)
  }

  const handlePriceSubmit = (e) => {
    e.preventDefault()
    updatePriceMutation.mutate(priceData)
  }

  const handleCustomerClick = (id) => {
    navigate(`/customers/${id}`)
  }

  return (
    <div className="bg-white min-h-screen rounded-2xl max-w-6xl mx-auto shadow-none relative p-0">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between px-8 pt-8 pb-4">
        <div>
          <h1 className="text-3xl font-bold text-[#22223B] font-poppins">Customers</h1>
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

      {/* Register New Customers */}
      <section className="max-w-4xl mx-auto mt-2 px-8">
        {/* Sub-header */}
        <div className="flex items-center mb-6">
          <span className="bg-blue-500 rounded-full p-3 flex items-center justify-center mr-3">
            {/* Book icon SVG */}
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 20h9" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4h9v16h-9" />
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h6v14H3z" />
            </svg>
          </span>
          <h2 className="text-2xl font-semibold font-poppins">Register New Customers</h2>
        </div>

        {registerMutation?.isError && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            <p>Error registering customer. Please try again.</p>
          </div>
        )}

        {registerMutation?.isSuccess && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
            <p>Customer registered successfully!</p>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Full Name */}
            <label className="flex flex-col font-poppins">
              <span className="text-sm font-medium text-gray-700 mb-1">Full Name</span>
              <span className="relative">
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md bg-gray-200 text-gray-700 cursor-not-allowed"
                  disabled
                />
                {/* Pencil icon */}
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.586-6.586a2 2 0 112.828 2.828L11.828 15.828a4 4 0 01-1.414.828l-4.243 1.415 1.415-4.243a4 4 0 01.828-1.414z" />
                  </svg>
                </span>
              </span>
            </label>
            {/* Email */}
            <label className="flex flex-col font-poppins">
              <span className="text-sm font-medium text-gray-700 mb-1">Email</span>
              <span className="relative">
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md"
                  required
                />
                {/* Mail icon */}
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Mail className="w-5 h-5 text-gray-500" />
                </span>
              </span>
            </label>
            {/* Password */}
            <label className="flex flex-col font-poppins">
              <span className="text-sm font-medium text-gray-700 mb-1">Password</span>
              <span className="relative">
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md"
                  required
                />
                {/* Lock icon */}
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                    <rect width="20" height="14" x="2" y="8" rx="2" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M12 12v4" />
                    <circle cx="12" cy="16" r="1" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 8V6a5 5 0 0110 0v2" />
                  </svg>
                </span>
              </span>
            </label>
            {/* Phone */}
            <label className="flex flex-col font-poppins">
              <span className="text-sm font-medium text-gray-700 mb-1">Phone</span>
              <span className="relative">
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md"
                  required
                />
                {/* Phone icon */}
                <span className="absolute right-3 top-1/2 -translate-y-1/2">
                  <Phone className="w-5 h-5 text-gray-500" />
                </span>
              </span>
            </label>
          </div>
          {/* Address (full width) */}
          <label className="flex flex-col mt-6 font-poppins">
            <span className="text-sm font-medium text-gray-700 mb-1">Address</span>
            <span className="relative">
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleChange}
                className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md"
                required
              />
              {/* Address icon */}
              <span className="absolute right-3 top-1/2 -translate-y-1/2">
                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-4.5 8-10A8 8 0 004 12c0 5.5 8 10 8 10z" />
                  <circle cx="12" cy="12" r="3" />
                </svg>
              </span>
            </span>
          </label>
          <button
            type="submit"
            className="mt-8 px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 text-lg font-poppins"
            disabled={registerMutation?.isPending}
          >
            {registerMutation?.isPending ? "Registering..." : "Register Customers"}
          </button>
        </form>
      </section>

      {/* Update Cylinder Price Form */}
      <div className="max-w-4xl mx-auto mt-12 px-8">
        <div className="bg-white rounded-lg shadow p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4 font-poppins">Update Cylinder Price</h2>
          {updatePriceMutation.isError && (
            <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
              <p>Error updating price. Please try again.</p>
            </div>
          )}
          {updatePriceMutation.isSuccess && (
            <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
              <p>Cylinder price updated successfully!</p>
            </div>
          )}
          <form onSubmit={handlePriceSubmit}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Customer</label>
                <select
                  name="consumerId"
                  value={priceData.consumerId}
                  onChange={handlePriceChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                >
                  <option value="">Select Customer</option>
                  {users?.map((user) => (
                    <option key={user._id} value={user._id}>
                      {user.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Cylinder Price</label>
                <input
                  type="number"
                  name="price"
                  value={priceData.price}
                  onChange={handlePriceChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                  required
                />
              </div>
            </div>
            <div className="mt-6">
              <button
                type="submit"
                className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
                disabled={updatePriceMutation.isPending}
              >
                {updatePriceMutation.isPending ? "Updating..." : "Update Price"}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Customers List */}
      <div className="max-w-4xl mx-auto mt-12 px-8">
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <h2 className="text-lg font-semibold p-6 border-b font-poppins">All Customers</h2>
          {isLoading ? (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
            </div>
          ) : error ? (
            <div className="p-6 text-center text-red-500">Error loading customers. Please try again.</div>
          ) : users?.length === 0 ? (
            <div className="p-6 text-center text-gray-500">No customers found.</div>
          ) : (
            <table className="min-w-full">
              <thead>
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Phone</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Address</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr
                    key={user._id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() => handleCustomerClick(user._id)}
                  >
                    <td className="px-6 py-4 whitespace-nowrap">{user.name}</td>
                    <td className="px-6 py-4 whitespace-nowrap">{user.email}</td>
                    <td className="px-6 py-4 whitespace-nowrap">{user.phone}</td>
                    <td className="px-6 py-4 whitespace-nowrap">{user.address}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}

export default Customers




// "use client"

// import { useState } from "react"
// import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
// import { getUsers, registerUser, updateCylinderPrice } from "../api"
// import { Phone, Mail, User, IndianRupee } from "lucide-react"
// import { useNavigate } from "react-router-dom"


// const Customers = () => {
//   const navigate = useNavigate()

//   const queryClient = useQueryClient()
//   const [formData, setFormData] = useState({
//     name: "",
//     email: "",
//     password: "",
//     phone: "",
//     role: "consumer",
//     address: "",
//   })
//   const [priceData, setPriceData] = useState({
//     consumerId: "",
//     price: "",
//   })

//   // Fetch all users
//   const {
//     data: users,
//     isLoading,
//     error,
//   } = useQuery({
//     queryKey: ["users"],
//     queryFn: getUsers,
//     select: (data) => data.filter((user) => user.role === "consumer"),
//   })

//   // Register user mutation
//   const registerMutation = useMutation({
//     mutationFn: registerUser,
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ["users"] })
//       setFormData({
//         name: "",
//         email: "",
//         password: "",
//         phone: "",
//         role: "consumer",
//         address: "",
//       })
//     },
//   })

//   // Update cylinder price mutation
//   const updatePriceMutation = useMutation({
//     mutationFn: updateCylinderPrice,
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: ["users"] })
//       setPriceData({
//         consumerId: "",
//         price: "",
//       })
//     },
//   })

//   const handleChange = (e) => {
//     const { name, value } = e.target
//     setFormData((prev) => ({ ...prev, [name]: value }))
//   }

//   const handlePriceChange = (e) => {
//     const { name, value } = e.target
//     setPriceData((prev) => ({ ...prev, [name]: value }))
//   }

//   const handleSubmit = (e) => {
//     e.preventDefault()
//     registerMutation.mutate(formData)
//   }

//   const handlePriceSubmit = (e) => {
//     e.preventDefault()
//     updatePriceMutation.mutate(priceData)
//   }

//   const handleCustomerClick = (id) => {
//     navigate(`/customers/${id}`)
//   }

//   return (
//     <div>
//       <h1 className="text-2xl font-bold mb-6">Customers</h1>

      

//       {/* Registration Form */}
      
//       <section className="max-w-4xl mx-auto mt-8">
//       {/* Header with icon and title */}
//       <div className="flex items-center mb-6">
//         <span className="bg-blue-500 rounded-full p-3 flex items-center justify-center mr-3">
//           {/* Book icon SVG */}
//           <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
//             <path strokeLinecap="round" strokeLinejoin="round" d="M12 20h9" />
//             <path strokeLinecap="round" strokeLinejoin="round" d="M12 4h9v16h-9" />
//             <path strokeLinecap="round" strokeLinejoin="round" d="M3 6h6v14H3z" />
//           </svg>
//         </span>
//         <h2 className="text-2xl font-semibold">Register New Customers</h2>
//       </div>

//       {registerMutation?.isError && (
//         <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
//           <p>Error registering customer. Please try again.</p>
//         </div>
//       )}

//       {registerMutation?.isSuccess && (
//         <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
//           <p>Customer registered successfully!</p>
//         </div>
//       )}

//       <form onSubmit={handleSubmit}>
//         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
//           {/* Full Name */}
//           <label className="flex flex-col">
//             <span className="text-sm font-medium text-gray-700 mb-1">Full Name</span>
//             <span className="relative">
//               <input
//                 type="text"
//                 name="name"
//                 value={formData.name}
//                 onChange={handleChange}
//                 className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md bg-gray-200 text-gray-700 cursor-not-allowed"
//                 disabled
//               />
//               {/* Pencil icon */}
//               <span className="absolute right-3 top-1/2 -translate-y-1/2">
//                 <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" d="M15.232 5.232l3.536 3.536M9 13l6.586-6.586a2 2 0 112.828 2.828L11.828 15.828a4 4 0 01-1.414.828l-4.243 1.415 1.415-4.243a4 4 0 01.828-1.414z" />
//                 </svg>
//               </span>
//             </span>
//           </label>
//           {/* Email */}
//           <label className="flex flex-col">
//             <span className="text-sm font-medium text-gray-700 mb-1">Email</span>
//             <span className="relative">
//               <input
//                 type="email"
//                 name="email"
//                 value={formData.email}
//                 onChange={handleChange}
//                 className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md"
//                 required
//               />
//               {/* Mail icon */}
//               <span className="absolute right-3 top-1/2 -translate-y-1/2">
//                 <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" d="M16 4H8a2 2 0 00-2 2v12a2 2 0 002 2h8a2 2 0 002-2V6a2 2 0 00-2-2z" />
//                   <path strokeLinecap="round" strokeLinejoin="round" d="M22 6l-10 7L2 6" />
//                 </svg>
//               </span>
//             </span>
//           </label>
//           {/* Password */}
//           <label className="flex flex-col">
//             <span className="text-sm font-medium text-gray-700 mb-1">Password</span>
//             <span className="relative">
//               <input
//                 type="password"
//                 name="password"
//                 value={formData.password}
//                 onChange={handleChange}
//                 className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md"
//                 required
//               />
//               {/* Lock icon */}
//               <span className="absolute right-3 top-1/2 -translate-y-1/2">
//                 <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
//                   <rect width="20" height="14" x="2" y="8" rx="2" />
//                   <path strokeLinecap="round" strokeLinejoin="round" d="M12 12v4" />
//                   <circle cx="12" cy="16" r="1" />
//                   <path strokeLinecap="round" strokeLinejoin="round" d="M7 8V6a5 5 0 0110 0v2" />
//                 </svg>
//               </span>
//             </span>
//           </label>
//           {/* Phone */}
//           <label className="flex flex-col">
//             <span className="text-sm font-medium text-gray-700 mb-1">Phone</span>
//             <span className="relative">
//               <input
//                 type="text"
//                 name="phone"
//                 value={formData.phone}
//                 onChange={handleChange}
//                 className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md"
//                 required
//               />
//               {/* Phone icon */}
//               <span className="absolute right-3 top-1/2 -translate-y-1/2">
//                 <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
//                   <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H5a2 2 0 01-2-2V5zm0 12a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H5a2 2 0 01-2-2v-2zm12-12a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V5zm0 12a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
//                   <path strokeLinecap="round" strokeLinejoin="round" d="M16 3v1a4 4 0 01-4 4H8m8 8v1a4 4 0 01-4 4h-4" />
//                 </svg>
//               </span>
//             </span>
//           </label>
//         </div>
//         {/* Address (full width) */}
//         <label className="flex flex-col mt-6">
//           <span className="text-sm font-medium text-gray-700 mb-1">Address</span>
//           <span className="relative">
//             <input
//               type="text"
//               name="address"
//               value={formData.address}
//               onChange={handleChange}
//               className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-md"
//               required
//             />
//             {/* Address icon */}
//             <span className="absolute right-3 top-1/2 -translate-y-1/2">
//               <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
//                 <path strokeLinecap="round" strokeLinejoin="round" d="M12 22s8-4.5 8-10A8 8 0 004 12c0 5.5 8 10 8 10z" />
//                 <circle cx="12" cy="12" r="3" />
//               </svg>
//             </span>
//           </span>
//         </label>
//         <button
//           type="submit"
//           className="mt-8 px-6 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 text-lg"
//           disabled={registerMutation?.isPending}
//         >
//           {registerMutation?.isPending ? "Registering..." : "Register Customers"}
//         </button>
//       </form>
//     </section>
//       {/* <div className="bg-white rounded-lg shadow p-6 mb-8">
//         <h2 className="text-lg font-semibold mb-4">Register New Customer</h2>

//         {registerMutation.isError && (
//           <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
//             <p>Error registering customer. Please try again.</p>
//           </div>
//         )}

//         {registerMutation.isSuccess && (
//           <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
//             <p>Customer registered successfully!</p>
//           </div>
//         )}

//         <form onSubmit={handleSubmit}>
//           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
//               <input
//                 type="text"
//                 name="name"
//                 value={formData.name}
//                 onChange={handleChange}
//                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
//                 required
//               />
//             </div>
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
//               <input
//                 type="email"
//                 name="email"
//                 value={formData.email}
//                 onChange={handleChange}
//                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
//                 required
//               />
//             </div>
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
//               <input
//                 type="password"
//                 name="password"
//                 value={formData.password}
//                 onChange={handleChange}
//                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
//                 required
//               />
//             </div>
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
//               <input
//                 type="text"
//                 name="phone"
//                 value={formData.phone}
//                 onChange={handleChange}
//                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
//                 required
//               />
//             </div>
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">Address</label>
//               <input
//                 type="text"
//                 name="address"
//                 value={formData.address}
//                 onChange={handleChange}
//                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
//                 required
//               />
//             </div>
//           </div>
//           <div className="mt-6">
//             <button
//               type="submit"
//               className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
//               disabled={registerMutation.isPending}
//             >
//               {registerMutation.isPending ? "Registering..." : "Register Customer"}
//             </button>
//           </div>
//         </form>
//       </div> */}

//       {/* Update Cylinder Price Form */}
//       <div className="bg-white rounded-lg shadow p-6 mb-8">
//         <h2 className="text-lg font-semibold mb-4">Update Cylinder Price</h2>

//         {updatePriceMutation.isError && (
//           <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
//             <p>Error updating price. Please try again.</p>
//           </div>
//         )}

//         {updatePriceMutation.isSuccess && (
//           <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
//             <p>Cylinder price updated successfully!</p>
//           </div>
//         )}

//         <form onSubmit={handlePriceSubmit}>
//           <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">Customer</label>
//               <select
//                 name="consumerId"
//                 value={priceData.consumerId}
//                 onChange={handlePriceChange}
//                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
//                 required
//               >
//                 <option value="">Select Customer</option>
//                 {users?.map((user) => (
//                   <option key={user._id} value={user._id}>
//                     {user.name}
//                   </option>
//                 ))}
//               </select>
//             </div>
//             <div>
//               <label className="block text-sm font-medium text-gray-700 mb-1">Cylinder Price</label>
//               <input
//                 type="number"
//                 name="price"
//                 value={priceData.price}
//                 onChange={handlePriceChange}
//                 className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
//                 required
//               />
//             </div>
//           </div>
//           <div className="mt-6">
//             <button
//               type="submit"
//               className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
//               disabled={updatePriceMutation.isPending}
//             >
//               {updatePriceMutation.isPending ? "Updating..." : "Update Price"}
//             </button>
//           </div>
//         </form>
//       </div>

//       {/* Customers List */}
//       <div className="bg-white rounded-lg shadow overflow-hidden">
//         <h2 className="text-lg font-semibold p-6 border-b">All Customers</h2>

//         {isLoading ? (
//           <div className="flex justify-center items-center h-64">
//             <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
//           </div>
//         ) : error ? (
//           <div className="p-6 text-center text-red-500">Error loading customers. Please try again.</div>
//         ) : users?.length === 0 ? (
//           <div className="p-6 text-center text-gray-500">No customers found.</div>
//         ) : (
//           <div className="overflow-x-auto">
//             <table className="min-w-full divide-y divide-gray-200">
//               <thead className="bg-gray-50">
//                 <tr>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Name
//                   </th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Email
//                   </th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Phone
//                   </th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Cylinder Price
//                   </th>
//                   <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
//                     Status
//                   </th>
//                 </tr>
//               </thead>
//               <tbody className="bg-white divide-y divide-gray-200">
//                 {users?.map((customer) => (

//                   <tr key={customer._id} onClick={() => handleCustomerClick(customer._id)} className="cursor-pointer hover:bg-gray-50">
//                     <td className="px-6 py-4 whitespace-nowrap" >
//                       <div className="flex items-center">
//                         <div className="flex-shrink-0 h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center">
//                           <User className="h-5 w-5 text-gray-500" />
//                         </div>
//                         <div className="ml-4">
//                           <div className="text-sm font-medium text-gray-900">{customer.name}</div>
//                         </div>
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="flex items-center">
//                         <Mail className="h-4 w-4 text-gray-500 mr-2" />
//                         <div className="text-sm text-gray-500">{customer.email}</div>
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="flex items-center">
//                         <Phone className="h-4 w-4 text-gray-500 mr-2" />
//                         <div className="text-sm text-gray-500">{customer.phone}</div>
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="flex items-center">
//                         <IndianRupee className="h-4 w-4 text-gray-500 mr-2" />
//                         <div className="text-sm text-gray-500">{customer.cylinderPrice || "Not set"}</div>
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <span className="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
//                         Active
//                       </span>
//                     </td>
//                   </tr>
//                 ))}
//               </tbody>
//             </table>
//           </div>
//         )}
//       </div>
//     </div>
//   )
// }

// export default Customers

