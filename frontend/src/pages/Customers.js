"use client"

import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { getUsers, registerUser, updateCylinderPrice } from "../api"
import { Phone, Mail, User, IndianRupee, Plus, Pencil, Lock, MapPin } from "lucide-react"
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
    prices: {},
  })

  const [newPriceEntry, setNewPriceEntry] = useState({
    type: "",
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

  const admin = queryClient.getQueryData(["authAdmin"])

  const handleChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handlePriceChange = (e) => {
    const { name, value } = e.target

    if (name === "consumerId") {
      const selectedCustomer = users.find((user) => user._id === value)

      setPriceData({
        consumerId: value,
        prices: selectedCustomer?.cylinderPrices || {},
      })
    } else {
      setPriceData((prev) => ({ ...prev, [name]: value }))
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    registerMutation.mutate(formData)
  }

  const handlePriceSubmit = (e) => {
    e.preventDefault()
    updatePriceMutation.mutate({
      userId: priceData.consumerId,
      cylinderPrices: priceData.prices,
    })
  }

  const handleCustomerClick = (id) => {
    navigate(`/customers/${id}`)
  }

  return (
    <div className="bg-gray-50 dark:bg-gray-900 min-h-screen p-6 transition-colors">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
            <User className="h-6 w-6 text-blue-600 dark:text-blue-400" />
            Customer
          </h1>
        </div>
      </div>

      {/* Registration Form */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md p-8 mb-8 transition-colors">
        <div className="flex items-center mb-6">
          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center mr-4">
            <Plus className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Register New Customer</h2>
        </div>

        {registerMutation.isError && (
          <div className="bg-red-100 dark:bg-red-900/50 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 px-4 py-3 rounded-md mb-4">
            <p className="text-sm">Error registering customer. Please try again.</p>
          </div>
        )}

        {registerMutation.isSuccess && (
          <div className="bg-green-100 dark:bg-green-900/50 border border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 px-4 py-3 rounded-md mb-4">
            <p className="text-sm">Customer registered successfully!</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Name</label>
            <User className="absolute left-3 top-9 h-5 w-5 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
              required
            />
          </div>
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Email</label>
            <Mail className="absolute left-3 top-9 h-5 w-5 text-gray-400 dark:text-gray-500" />
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
              required
            />
          </div>
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Password</label>
            <Lock className="absolute left-3 top-9 h-5 w-5 text-gray-400 dark:text-gray-500" />
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
              required
            />
          </div>
          <div className="relative">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Phone</label>
            <Phone className="absolute left-3 top-9 h-5 w-5 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
              required
            />
          </div>
          <div className="md:col-span-2 relative">
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Address</label>
            <MapPin className="absolute left-3 top-9 h-5 w-5 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              name="address"
              value={formData.address}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md focus:outline-none focus:border-blue-500 dark:focus:border-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
              required
            />
          </div>
          <div className="md:col-span-2 mt-6">
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 bg-blue-600 dark:bg-blue-500 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 focus:ring-opacity-50 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-sm font-medium transition-colors"
              disabled={registerMutation.isPending}
            >
              {registerMutation.isPending ? "Registering..." : "Register Customer"}
            </button>
          </div>
        </form>
      </div>

      {/* Update Cylinder Price Form */}
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 mb-8 border border-gray-100 dark:border-gray-700 transition-colors">
        <div className="flex items-center mb-6">
          <div className="w-10 h-10 rounded-full bg-blue-100 dark:bg-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center mr-4 shadow-sm">
            <Pencil className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100">Update Cylinder Price</h2>
        </div>

        {updatePriceMutation.isError && (
          <div className="bg-red-100 dark:bg-red-900/50 border border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 px-4 py-3 rounded-md mb-4">
            <p className="text-sm">Error updating price. Please try again.</p>
          </div>
        )}

        {updatePriceMutation.isSuccess && (
          <div className="bg-green-100 dark:bg-green-900/50 border border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 px-4 py-3 rounded-md mb-4">
            <p className="text-sm">Cylinder price updated successfully!</p>
          </div>
        )}

        <form onSubmit={handlePriceSubmit} className="space-y-6">
          {/* Horizontal Input Line */}
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-end">
            {/* Customer */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Customer</label>
              <select
                name="consumerId"
                value={priceData.consumerId}
                onChange={handlePriceChange}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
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

            {/* Cylinder Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                Cylinder Type (kg)
              </label>
              <select
                value={newPriceEntry.type}
                onChange={(e) => setNewPriceEntry((prev) => ({ ...prev, type: e.target.value }))}
                className="w-full px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
              >
                <option value="">Select Type</option>
                {admin.agency?.cylinderTypes?.map((type) => (
                  <option key={type} value={type}>
                    {type} Kg
                  </option>
                ))}
              </select>
            </div>

            {/* Price Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">Price</label>
              <div className="relative">
                <input
                  type="number"
                  value={newPriceEntry.price}
                  onChange={(e) => setNewPriceEntry((prev) => ({ ...prev, price: e.target.value }))}
                  className="w-full px-4 py-2 pr-10 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-colors"
                  placeholder="Enter price"
                />
                <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-gray-500 dark:text-gray-400">
                  <IndianRupee className="h-4 w-4" />
                </div>
              </div>
            </div>

            {/* Add Button */}
            <div className="pt-1.5">
              <button
                type="button"
                onClick={() => {
                  if (!newPriceEntry.type || !newPriceEntry.price) return
                  setPriceData((prev) => ({
                    ...prev,
                    prices: {
                      ...prev.prices,
                      [newPriceEntry.type]: newPriceEntry.price,
                    },
                  }))
                  setNewPriceEntry({ type: "", price: "" })
                }}
                className="w-full px-4 py-2.5 bg-blue-600 dark:bg-blue-500 text-white rounded-md hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-500 dark:focus:ring-blue-400 text-sm font-medium transition-colors"
              >
                Add
              </button>
            </div>
          </div>

          {/* Price Entries in Grid */}
          {Object.keys(priceData.prices || {}).length > 0 && (
            <div className="mt-6">
              <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-4">Selected Prices</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Object.entries(priceData.prices).map(([type, price]) => (
                  <div
                    key={type}
                    className="flex justify-between items-center px-4 py-3 border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 rounded-lg shadow-sm transition-colors"
                  >
                    <div className="text-sm font-medium text-gray-800 dark:text-gray-200">{type} Kg</div>
                    <div className="flex items-center gap-4 text-sm">
                      <span className="text-gray-700 dark:text-gray-300 font-semibold">₹{price}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setPriceData((prev) => {
                            const updated = { ...prev.prices }
                            delete updated[type]
                            return { ...prev, prices: updated }
                          })
                        }
                        className="text-red-600 dark:text-red-400 hover:underline text-xs"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Update Button */}
          <div className="mt-8 flex justify-center">
            <button
              type="submit"
              className="px-8 py-3 bg-green-600 dark:bg-green-500 text-white rounded-lg shadow-md hover:bg-green-700 dark:hover:bg-green-600 focus:outline-none focus:ring-2 focus:ring-green-500 dark:focus:ring-green-400 disabled:bg-gray-400 dark:disabled:bg-gray-600 text-sm font-semibold transition-colors"
              disabled={updatePriceMutation.isPending}
            >
              {updatePriceMutation.isPending ? "Updating..." : "Update Price"}
            </button>
          </div>
        </form>
      </div>

      {/* Customers List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-md overflow-hidden transition-colors">
        <div className="px-8 py-4 border-b border-gray-200 dark:border-gray-700">
          <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-100">All Customers</h2>
        </div>

        {isLoading ? (
          <div className="flex justify-center items-center h-48">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-600 dark:border-blue-400"></div>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-red-500 dark:text-red-400">
            Error loading customers. Please try again.
          </div>
        ) : users?.length === 0 ? (
          <div className="p-6 text-center text-gray-500 dark:text-gray-400">No customers found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
              <thead className="bg-gray-50 dark:bg-gray-700">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Phone
                  </th>
                  {admin.agency?.cylinderTypes?.map((type) => (
                    <th
                      key={type}
                      className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider"
                    >
                      {type}Kg
                    </th>
                  ))}
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
                {users?.map((customer) => (
                  <tr
                    key={customer._id}
                    onClick={() => handleCustomerClick(customer._id)}
                    className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-8 w-8 bg-blue-100 dark:bg-blue-900 rounded-full flex items-center justify-center">
                          <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        </div>
                        <div className="ml-4">
                          <div className="font-medium text-gray-800 dark:text-gray-200">{customer.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                      <div className="flex items-center">
                        <Mail className="h-4 w-4 text-gray-500 dark:text-gray-400 mr-2" />
                        {customer.email}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                      <div className="flex items-center">
                        <Phone className="h-4 w-4 text-gray-500 dark:text-gray-400 mr-2" />
                        {customer.phone}
                      </div>
                    </td>
                    {admin.agency?.cylinderTypes?.map((type) => (
                      <td key={type} className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 dark:text-gray-300">
                        <div className="flex items-center">
                          <IndianRupee className="h-4 w-4 text-gray-500 dark:text-gray-400 mr-2" />
                          {customer?.cylinderPrices[type] || 0}
                        </div>
                      </td>
                    ))}
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-300">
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

export default Customers
