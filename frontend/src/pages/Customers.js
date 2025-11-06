"use client";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getUsers, registerUser, updateCylinderPrice, updateMaxCredit } from "../api";
import {
  Phone,
  Mail,
  User,
  IndianRupee,
  Plus,
  Pencil,
  Lock,
  MapPin,
  Users,
  TrendingUp,
  Star,
  CoinsIcon,
  ArrowLeft,
  ArrowRight,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

const Customers = () => {
 const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const limit = 15;

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
    role: "consumer",
    address: "",
  });

  const [priceData, setPriceData] = useState({
    consumerId: "",
    prices: {},
  });

  const [newPriceEntry, setNewPriceEntry] = useState({
    type: "",
    price: "",
  });

  const [creditData, setCreditData] = useState({
    consumerId: "",
    maxCredit: "",
  });

  // Fetch all users with pagination
  const {
    data: userData,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["users", "consumer", page],
    queryFn: () => getUsers(page, limit, "consumer"),
    keepPreviousData: true,
  });

  const users = userData?.users || [];
  const totalPages = userData?.totalPages || 1;

  // Register user mutation
  const registerMutation = useMutation({
    mutationFn: registerUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setFormData({
        name: "",
        email: "",
        password: "",
        phone: "",
        role: "consumer",
        address: "",
      });
    },
  });

  // Update cylinder price mutation
  const updatePriceMutation = useMutation({
    mutationFn: updateCylinderPrice,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setPriceData({
        consumerId: "",
        prices: {},
      });
    },
  });

  const updateMaxCreditMutation = useMutation({
    mutationFn: updateMaxCredit,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["users"] });
      setCreditData({
        consumerId: "",
        maxCredit: "",
      });
    },
  });

  const admin = queryClient.getQueryData(["authAdmin"]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePriceChange = (e) => {
    const { name, value } = e.target;
    if (name === "consumerId") {
      const selectedCustomer = users.find((user) => user._id === value);
      setPriceData({
        consumerId: value,
        prices: selectedCustomer?.cylinderPrices || {},
      });
    } else {
      setPriceData((prev) => ({ ...prev, [name]: value }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    registerMutation.mutate(formData);
  };

  const handlePriceSubmit = (e) => {
    e.preventDefault();
    updatePriceMutation.mutate({
      userId: priceData.consumerId,
      cylinderPrices: priceData.prices,
    });
  };

  const handleCreditSubmit = (e) => {
    e.preventDefault();
    updateMaxCreditMutation.mutate({
      userId: creditData.consumerId,
      maxCredit: creditData.maxCredit,
    });
  };

  const handleCustomerClick = (id) => {
    navigate(`/customers/${id}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 transition-all duration-500">
      <div className="p-6 space-y-8">
        {/* Header */}
        <div className="animate-fade-in-down">
          <div className="flex items-center space-x-4 mb-2">
            <div className="relative">
              <div className="p-4 bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-600 rounded-2xl shadow-xl">
                <Users className="h-8 w-8 text-white" />
              </div>
              <div className="absolute -top-1 -right-1 w-4 h-4 bg-green-400 rounded-full border-2 border-white dark:border-gray-800 animate-pulse"></div>
            </div>
            <div>
              <h1 className="text-4xl font-bold bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 dark:from-indigo-400 dark:via-purple-400 dark:to-pink-400 bg-clip-text text-transparent">
                Customer Management
              </h1>
              <p className="text-gray-600 dark:text-gray-400 mt-1">
                Manage customer relationships and pricing
              </p>
            </div>
          </div>
        </div>

        {/* Enhanced Registration Form */}
        <div className="animate-fade-in-up delay-100">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Form Header */}
            <div id="register-new-customer" className="bg-gradient-to-r from-green-500 via-emerald-500 to-teal-600 p-6">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                  <Plus className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Register New Customer</h2>
                  <p className="text-green-100">Add a new customer to your network</p>
                </div>
              </div>
            </div>

            <div className="p-8">
              {/* Status Messages */}
              {registerMutation.isError && (
                <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 p-4 rounded-lg mb-6 animate-shake">
                  <p className="text-sm font-medium">Error registering customer. Please try again.</p>
                </div>
              )}

              {registerMutation.isSuccess && (
                <div className="bg-green-50 dark:bg-green-900/20 border-l-4 border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 p-4 rounded-lg mb-6 animate-bounce">
                  <p className="text-sm font-medium">Customer registered successfully!</p>
                </div>
              )}

              <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {[
                  { name: "name", label: "Full Name", type: "text", icon: User, span: false },
                  { name: "email", label: "Email Address", type: "email", icon: Mail, span: false },
                  { name: "password", label: "Password", type: "password", icon: Lock, span: false },
                  { name: "phone", label: "Phone Number", type: "tel", icon: Phone, span: false },
                  { name: "address", label: "Address", type: "text", icon: MapPin, span: true },
                ].map((field) => (
                  <div key={field.name} className={`group ${field.span ? "md:col-span-2" : ""}`}>
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      {field.label}
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <field.icon className="h-5 w-5 text-gray-400 dark:text-gray-500 group-focus-within:text-green-500 dark:group-focus-within:text-green-400 transition-colors duration-300" />
                      </div>
                      <input
                        type={field.type}
                        name={field.name}
                        value={formData[field.name]}
                        onChange={handleChange}
                        className="w-full pl-12 pr-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl focus:outline-none focus:ring-2 focus:ring-green-500 dark:focus:ring-green-400 focus:border-transparent bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 transition-all duration-300 hover:border-green-300 dark:hover:border-green-600 group-hover:shadow-md"
                        required
                        placeholder={`Enter ${field.label.toLowerCase()}`}
                      />
                    </div>
                  </div>
                ))}

                <div className="md:col-span-2 pt-4">
                  <button
                    type="submit"
                    disabled={registerMutation.isPending}
                    className="group relative w-full sm:w-auto px-8 py-4 bg-gradient-to-r from-green-600 via-emerald-600 to-teal-600 hover:from-green-700 hover:via-emerald-700 hover:to-teal-700 text-white font-semibold rounded-xl shadow-lg hover:shadow-2xl transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    <div className="flex items-center justify-center space-x-3">
                      {registerMutation.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-5 w-5 border-2 border-white border-t-transparent"></div>
                          <span>Registering...</span>
                        </>
                      ) : (
                        <>
                          <Star className="h-5 w-5 group-hover:rotate-12 transition-transform duration-300" />
                          <span>Register Customer</span>
                        </>
                      )}
                    </div>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>

        {/* Enhanced Price Update Form */}
        <div className="animate-fade-in-up delay-200" id="update-cylinder-pricing">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Price Form Header */}
            <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 p-6">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                  <Pencil className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Update Cylinder Pricing</h2>
                  <p className="text-orange-100">Manage customer-specific cylinder prices</p>
                </div>
              </div>
            </div>

            <div className="p-8">
              {/* Price Status Messages */}
              {updatePriceMutation.isError && (
                <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 p-4 rounded-lg mb-6">
                  <p className="text-sm font-medium">Error updating price. Please try again.</p>
                </div>
              )}

              {updatePriceMutation.isSuccess && (
                <div className="bg-green-50 dark:bg-green-900/20 border-l-4 border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 p-4 rounded-lg mb-6">
                  <p className="text-sm font-medium">Cylinder price updated successfully!</p>
                </div>
              )}

              <form onSubmit={handlePriceSubmit} className="space-y-6">
                {/* Horizontal Input Line */}
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-end">
                  {/* Customer Selection */}
                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Customer
                    </label>
                    <select
                      name="consumerId"
                      value={priceData.consumerId}
                      onChange={handlePriceChange}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500 dark:focus:ring-orange-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300 hover:border-orange-300 dark:hover:border-orange-600"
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
                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Cylinder Type (kg)
                    </label>
                    <select
                      value={newPriceEntry.type}
                      onChange={(e) => setNewPriceEntry((prev) => ({ ...prev, type: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500 dark:focus:ring-orange-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300"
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
                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Price</label>
                    <div className="relative">
                      <input
                        type="number"
                        value={newPriceEntry.price}
                        onChange={(e) => setNewPriceEntry((prev) => ({ ...prev, price: e.target.value }))}
                        className="w-full px-4 py-3 pr-12 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500 dark:focus:ring-orange-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300"
                        placeholder="Enter price"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
                        <IndianRupee className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                      </div>
                    </div>
                  </div>

                  {/* Add Button */}
                  <div>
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
                      className="w-full px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-xl font-medium shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
                    >
                      Add
                    </button>
                  </div>
                </div>

                {/* Price Entries Display */}
                {Object.keys(priceData.prices || {}).length > 0 && (
                  <div className="mt-8">
                    <h3 className="text-lg font-semibold text-gray-700 dark:text-gray-300 mb-4 flex items-center">
                      <TrendingUp className="h-5 w-5 mr-2 text-orange-500" />
                      Selected Prices
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {Object.entries(priceData.prices).map(([type, price]) => (
                        <div
                          key={type}
                          className="group flex justify-between items-center px-6 py-4 border border-gray-200 dark:border-gray-600 bg-gradient-to-r from-orange-50 to-amber-50 dark:from-gray-700 dark:to-gray-600 rounded-xl shadow-sm hover:shadow-md transition-all duration-300 transform hover:scale-105"
                        >
                          <div className="text-sm font-semibold text-gray-800 dark:text-gray-200">{type} Kg</div>
                          <div className="flex items-center gap-4 text-sm">
                            <span className="text-orange-600 dark:text-orange-400 font-bold">₹{price}</span>
                            <button
                              type="button"
                              onClick={() =>
                                setPriceData((prev) => {
                                  const updated = { ...prev.prices }
                                  delete updated[type]
                                  return { ...prev, prices: updated }
                                })
                              }
                              className="text-red-600 dark:text-red-400 hover:text-red-800 dark:hover:text-red-300 text-xs font-medium hover:underline transition-colors duration-300"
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
                <div className="flex justify-center pt-6">
                  <button
                    type="submit"
                    disabled={updatePriceMutation.isPending}
                    className="px-8 py-4 bg-gradient-to-r from-orange-600 via-amber-600 to-yellow-600 hover:from-orange-700 hover:via-amber-700 hover:to-yellow-700 text-white rounded-xl shadow-lg hover:shadow-2xl font-semibold transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {updatePriceMutation.isPending ? "Updating..." : "Update Prices"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>


        <div className="animate-fade-in-up delay-200" id="update-max-credit">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Price Form Header */}
            <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 p-6">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-white/20 rounded-xl backdrop-blur-sm">
                  <Pencil className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-xl font-bold text-white">Update Max Credit</h2>
                  <p className="text-orange-100">Manage customer-specific max credit</p>
                </div>
              </div>
            </div>

            <div className="p-8">
              {/* Price Status Messages */}
              {updateMaxCreditMutation.isError && (
                <div className="bg-red-50 dark:bg-red-900/20 border-l-4 border-red-400 dark:border-red-600 text-red-700 dark:text-red-300 p-4 rounded-lg mb-6">
                  <p className="text-sm font-medium">Error updating credit. Please try again.</p>
                </div>
              )}

              {updateMaxCreditMutation.isSuccess && (
                <div className="bg-green-50 dark:bg-green-900/20 border-l-4 border-green-400 dark:border-green-600 text-green-700 dark:text-green-300 p-4 rounded-lg mb-6">
                  <p className="text-sm font-medium">Max Credit updated successfully!</p>
                </div>
              )}

              <form onSubmit={handleCreditSubmit} className="space-y-6">
                {/* Horizontal Input Line */}
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 items-end">
                  {/* Customer Selection */}
                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">
                      Customer
                    </label>
                    <select
                      name="consumerId"
                      value={creditData.consumerId}
                      onChange={(e) => setCreditData((prev) => ({ ...prev, consumerId: e.target.value }))}
                      className="w-full px-4 py-3 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500 dark:focus:ring-orange-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300 hover:border-orange-300 dark:hover:border-orange-600"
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

                  {/* Credit Input */}
                  <div className="group">
                    <label className="block text-sm font-semibold text-gray-700 dark:text-gray-300 mb-2">Price</label>
                    <div className="relative">
                      <input
                        type="number"
                        value={creditData.maxCredit}
                        onChange={(e) => setCreditData((prev) => ({ ...prev, maxCredit: e.target.value }))}
                        className="w-full px-4 py-3 pr-12 border border-gray-300 dark:border-gray-600 rounded-xl shadow-sm focus:outline-none focus:ring-2 focus:ring-orange-500 dark:focus:ring-orange-400 text-sm text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-700 transition-all duration-300"
                        placeholder="Enter Credit"
                      />
                      <div className="absolute inset-y-0 right-0 flex items-center pr-4 pointer-events-none">
                        <CoinsIcon className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                      </div>
                    </div>
                  </div>
                {/* Update Button */}
                  <button
                    type="submit"
                    disabled={updatePriceMutation.isPending}
                    className="px-8 py-4 bg-gradient-to-r from-orange-600 via-amber-600 to-yellow-600 hover:from-orange-700 hover:via-amber-700 hover:to-yellow-700 text-white rounded-xl shadow-lg hover:shadow-2xl font-semibold transform hover:scale-105 transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {updateMaxCreditMutation.isPending ? "Updating..." : "Update Credit"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>



        {/* Customer List with Pagination */}
        <div className="animate-fade-in-up delay-300">
          <div className="bg-white dark:bg-gray-800 rounded-3xl shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            {/* Header */}
            <div className="bg-gradient-to-r from-gray-50 to-gray-100 dark:from-gray-700 dark:to-gray-800 px-8 py-6 border-b border-gray-200 dark:border-gray-700">
              <div className="flex items-center space-x-3">
                <div className="p-3 bg-gradient-to-br from-purple-500 to-pink-600 rounded-xl shadow-lg">
                  <Users className="h-6 w-6 text-white" />
                </div>
                <div>
                  <h2 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
                    Customer List
                  </h2>
                  <p className="text-gray-600 dark:text-gray-400">
                    Manage customer information and pricing
                  </p>
                </div>
              </div>
            </div>

            {error && (
              <div className="p-4 bg-red-50 dark:bg-red-900/20 border-l-4 border-red-500 m-6">
                <p className="text-red-700 dark:text-red-400">
                  Error loading customers. Please try again.
                </p>
              </div>
            )}

            {users.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-20 h-20 bg-gray-100 dark:bg-gray-700 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Users className="h-10 w-10 text-gray-400 dark:text-gray-500" />
                </div>
                <p className="text-gray-500 dark:text-gray-400 text-lg">No customers found.</p>
                <p className="text-gray-400 dark:text-gray-500 text-sm mt-2">
                  Start by registering your first customer above.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="min-w-full">
                    <thead className="bg-gray-50 dark:bg-gray-700/50">
                      <tr>
                        {["Customer", "Contact", "Address", "Credit", "Status"].map((header) => (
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
                      {users.map((customer, index) => (
                        <tr
                          key={customer._id}
                          onClick={() => handleCustomerClick(customer._id)}
                          className="group hover:bg-gradient-to-r hover:from-gray-50 hover:to-gray-100 dark:hover:from-gray-700/50 dark:hover:to-gray-600/50 transition-all duration-300 cursor-pointer"
                          style={{ animationDelay: `${index * 50}ms` }}
                        >
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-3">
                              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-xl flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform duration-300">
                                <User className="h-5 w-5 text-white" />
                              </div>
                              <div>
                                <div className="font-semibold text-gray-900 dark:text-gray-100">
                                  {customer.name}
                                </div>
                                <div className="text-sm text-gray-500 dark:text-gray-400">
                                  Customer
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="space-y-1">
                              <div className="flex items-center space-x-2">
                                <Mail className="h-4 w-4 text-gray-400" />
                                <span className="text-sm text-gray-600 dark:text-gray-300">
                                  {customer.email}
                                </span>
                              </div>
                              <div className="flex items-center space-x-2">
                                <Phone className="h-4 w-4 text-gray-400" />
                                <span className="text-sm text-gray-600 dark:text-gray-300">
                                  {customer.phone}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-2">
                              <MapPin className="h-4 w-4 text-gray-400" />
                              <span className="text-sm text-gray-600 dark:text-gray-300 max-w-xs truncate">
                                {customer.address}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <div className="flex items-center space-x-2">
                              <CoinsIcon className="h-4 w-4 text-green-500" />
                              <span className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                                ₹{customer.credit?.current || 0} / ₹{customer.credit?.max || 0}
                              </span>
                            </div>
                          </td>
                          <td className="px-6 py-6">
                            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-gradient-to-r from-green-400 to-emerald-500 text-white shadow-lg">
                              <div className="w-2 h-2 bg-white rounded-full mr-2 animate-pulse"></div>
                              Active
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="bg-gray-50 dark:bg-gray-700/50 px-6 py-4 border-t border-gray-200 dark:border-gray-700">
                  <div className="flex justify-between items-center">
                    <button
                      onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                      disabled={page === 1}
                      className="group flex items-center space-x-2 px-4 py-2 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-600 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 hover:scale-105 disabled:hover:scale-100"
                    >
                      <ArrowLeft className="h-4 w-4 group-hover:-translate-x-1 transition-transform duration-300" />
                      <span>Previous</span>
                    </button>

                    <div className="flex items-center space-x-2">
                      <span className="text-sm text-gray-600 dark:text-gray-400">
                        Page <span className="font-semibold text-gray-900 dark:text-gray-100">{page}</span> of{" "}
                        <span className="font-semibold text-gray-900 dark:text-gray-100">{totalPages}</span>
                      </span>
                    </div>

                    <button
                      onClick={() => setPage((prev) => Math.min(prev + 1, totalPages))}
                      disabled={page === totalPages}
                      className="group flex items-center space-x-2 px-4 py-2 bg-blue-600 dark:bg-blue-500 text-white rounded-xl hover:bg-blue-700 dark:hover:bg-blue-600 focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 hover:scale-105 disabled:hover:scale-100"
                    >
                      <span>Next</span>
                      <ArrowRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-300" />
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Customers;