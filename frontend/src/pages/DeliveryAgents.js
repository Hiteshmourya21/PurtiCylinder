"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getUsers, registerUser } from "../api"
import { Phone, Mail, User, Lock, Pencil, Bell } from "lucide-react"
import { useNavigate } from "react-router-dom"

const DeliveryAgents = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    role: "delivery_agent",
  })

  // Fetch all users
  const {
    data: users,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["users"],
    queryFn: getUsers,
    select: (data) => data.filter((user) => user.role === "delivery_agent"),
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
        role: "delivery_agent",
      })
    },
  })

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    registerMutation.mutate(formData)
  }

  const handleAgentClick = (id) => {
    navigate(`/delivery-agent/${id}`)
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-8">
      {/* Header */}
      <div className="bg-white rounded-b-2xl shadow-sm px-8 py-6 flex flex-col md:flex-row items-center justify-between mb-8">
        <div className="flex flex-col items-start mb-4 md:mb-0">
          <h1 className="text-2xl font-bold text-gray-800">Delivery Agent</h1>
          <span className="text-xs text-gray-400 mt-1">29 - 25 March, 2025</span>
        </div>
        <div className="flex-1 flex justify-center w-full md:w-auto mb-4 md:mb-0">
          <input
            type="text"
            placeholder="Search anything you want"
            className="w-full md:w-96 border-b border-gray-300 bg-transparent px-2 py-1 text-gray-700 placeholder-gray-400 outline-none focus:border-blue-500"
            disabled
          />
        </div>
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-gray-700 font-medium">
            <span className="w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center">
              <svg width="18" height="18" fill="none" viewBox="0 0 20 20">
                <circle cx="10" cy="10" r="8" fill="#2563eb" />
              </svg>
            </span>
            test Agency
          </span>
          <span className="relative ml-2">
            <Bell className="w-6 h-6 text-gray-400" />
            <span className="absolute top-0 right-0 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></span>
          </span>
        </div>
      </div>

      {/* Registration Form */}
      <div className="bg-white rounded-xl shadow p-8 max-w-4xl mx-auto mb-10">
        <div className="flex items-center mb-6">
          <span className="w-9 h-9 rounded-full bg-blue-500 flex items-center justify-center mr-3">
            <User className="text-white" size={20} />
          </span>
          <h2 className="text-lg font-semibold text-gray-800">Register New Delivery Agent</h2>
        </div>

        {registerMutation.isError && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
            <p>Error registering delivery agent. Please try again.</p>
          </div>
        )}

        {registerMutation.isSuccess && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
            <p>Delivery agent registered successfully!</p>
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
              <div className="relative">
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10 bg-gray-100"
                  required
                />
                <Pencil className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Email</label>
              <div className="relative">
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10"
                  required
                />
                <Mail className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10"
                  required
                />
                <Lock className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Phone</label>
              <div className="relative">
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 pr-10"
                  required
                />
                <Phone className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              </div>
            </div>
          </div>
          <div className="mt-8">
            <button
              type="submit"
              className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 font-semibold text-base"
              disabled={registerMutation.isPending}
            >
              {registerMutation.isPending ? "Registering..." : "Register Delivery Agent"}
            </button>
          </div>
        </form>
      </div>

      {/* Delivery Agents List */}
      <div className="bg-white rounded-xl shadow max-w-4xl mx-auto">
        <h2 className="text-lg font-semibold px-8 pt-8 pb-4 border-b">All Delivery Agent</h2>
        {isLoading ? (
          <div className="flex justify-center items-center h-32">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-red-500">Error loading delivery agents. Please try again.</div>
        ) : users?.length === 0 ? (
          <div className="p-6 text-center text-gray-500">No delivery agents found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full">
              <thead>
                <tr className="border-b">
                  <th className="px-8 py-3 text-left text-sm font-semibold text-gray-500">Name</th>
                  <th className="px-8 py-3 text-left text-sm font-semibold text-gray-500">Email</th>
                  <th className="px-8 py-3 text-left text-sm font-semibold text-gray-500">Phone</th>
                  <th className="px-8 py-3 text-left text-sm font-semibold text-gray-500">Status</th>
                </tr>
              </thead>
              <tbody>
                {users?.map((agent) => (
                  <tr key={agent._id} onClick={() => handleAgentClick(agent._id)} className="hover:bg-gray-50 cursor-pointer">
                    <td className="px-8 py-4 whitespace-nowrap">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-9 w-9 bg-gray-200 rounded-full flex items-center justify-center">
                          <User className="h-5 w-5 text-gray-500" />
                        </div>
                        <div className="ml-3 text-base font-medium text-gray-900">{agent.name}</div>
                      </div>
                    </td>
                    <td className="px-8 py-4 whitespace-nowrap">
                      <div className="flex items-center text-base text-gray-700">
                        <Mail className="h-4 w-4 text-gray-500 mr-2" />
                        {agent.email}
                      </div>
                    </td>
                    <td className="px-8 py-4 whitespace-nowrap">
                      <div className="flex items-center text-base text-gray-700">
                        <Phone className="h-4 w-4 text-gray-500 mr-2" />
                        {agent.phone}
                      </div>
                    </td>
                    <td className="px-8 py-4 whitespace-nowrap">
                      <span className="px-4 py-1 inline-flex text-sm leading-5 font-semibold rounded-full bg-green-100 text-green-800 shadow-sm">
                        Active
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

export default DeliveryAgents


// "use client"

// import { useState } from "react"
// import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
// import { getUsers, registerUser } from "../api"
// import { Phone, Mail, User } from "lucide-react"
// import { useNavigate } from "react-router-dom"

// const DeliveryAgents = () => {
//   const navigate = useNavigate()
//   const queryClient = useQueryClient()
//   const [formData, setFormData] = useState({
//     name: "",
//     email: "",
//     password: "",
//     phone: "",
//     role: "delivery_agent",
//   })

//   // Fetch all users
//   const {
//     data: users,
//     isLoading,
//     error,
//   } = useQuery({
//     queryKey: ["users"],
//     queryFn: getUsers,
//     select: (data) => data.filter((user) => user.role === "delivery_agent"),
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
//         role: "delivery_agent",
//       })
//     },
//   })

//   const handleChange = (e) => {
//     const { name, value } = e.target
//     setFormData((prev) => ({ ...prev, [name]: value }))
//   }

//   const handleSubmit = (e) => {
//     e.preventDefault()
//     registerMutation.mutate(formData)
//   }

//   const handleAgentClick = (id) => {
//     navigate(`/delivery-agent/${id}`)
//   }

//   return (
//     <div>
//       <h1 className="text-2xl font-bold mb-6">Delivery Agents</h1>

//       {/* Registration Form */}
//       <div className="bg-white rounded-lg shadow p-6 mb-8">
//         <h2 className="text-lg font-semibold mb-4">Register New Delivery Agent</h2>

//         {registerMutation.isError && (
//           <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded mb-4">
//             <p>Error registering delivery agent. Please try again.</p>
//           </div>
//         )}

//         {registerMutation.isSuccess && (
//           <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded mb-4">
//             <p>Delivery agent registered successfully!</p>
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
//           </div>
//           <div className="mt-6">
//             <button
//               type="submit"
//               className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
//               disabled={registerMutation.isPending}
//             >
//               {registerMutation.isPending ? "Registering..." : "Register Delivery Agent"}
//             </button>
//           </div>
//         </form>
//       </div>

//       {/* Delivery Agents List */}
//       <div className="bg-white rounded-lg shadow overflow-hidden">
//         <h2 className="text-lg font-semibold p-6 border-b">All Delivery Agents</h2>

//         {isLoading ? (
//           <div className="flex justify-center items-center h-64">
//             <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
//           </div>
//         ) : error ? (
//           <div className="p-6 text-center text-red-500">Error loading delivery agents. Please try again.</div>
//         ) : users?.length === 0 ? (
//           <div className="p-6 text-center text-gray-500">No delivery agents found.</div>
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
//                     Status
//                   </th>
//                 </tr>
//               </thead>
//               <tbody className="bg-white divide-y divide-gray-200">
//                 {users?.map((agent) => (
//                   <tr key={agent._id} onClick={() => handleAgentClick(agent._id)} className="cursor-pointer hover:bg-gray-50">
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="flex items-center">
//                         <div className="flex-shrink-0 h-10 w-10 bg-gray-200 rounded-full flex items-center justify-center">
//                           <User className="h-5 w-5 text-gray-500" />
//                         </div>
//                         <div className="ml-4">
//                           <div className="text-sm font-medium text-gray-900">{agent.name}</div>
//                         </div>
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="flex items-center">
//                         <Mail className="h-4 w-4 text-gray-500 mr-2" />
//                         <div className="text-sm text-gray-500">{agent.email}</div>
//                       </div>
//                     </td>
//                     <td className="px-6 py-4 whitespace-nowrap">
//                       <div className="flex items-center">
//                         <Phone className="h-4 w-4 text-gray-500 mr-2" />
//                         <div className="text-sm text-gray-500">{agent.phone}</div>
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

// export default DeliveryAgents

