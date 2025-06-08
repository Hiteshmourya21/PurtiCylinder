"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getUsers, registerUser, updateCylinderPrice } from "../api";
import { Phone, Mail, User, IndianRupee, Plus, Pencil, Lock, MapPin } from "lucide-react";
import { useNavigate } from "react-router-dom";

const Customers = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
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
    price: "",
  });

  // Fetch all users
  const {
    data: users,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["users"],
    queryFn: getUsers,
    select: (data) => data.filter((user) => user.role === "consumer"),
  });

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
        price: "",
      });
    },
  });

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handlePriceChange = (e) => {
    const { name, value } = e.target;
    setPriceData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    registerMutation.mutate(formData);
  };

  const handlePriceSubmit = (e) => {
    e.preventDefault();
    updatePriceMutation.mutate(priceData);
  };

  const handleCustomerClick = (id) => {
    navigate(`/customers/${id}`);
  };

  return (
    <div className="bg-[#F7F8FA] min-h-screen p-6">
      <h1 className="text-3xl font-semibold mb-8 text-[#24272A]">Customers</h1>

      {/* Registration Form */}
      <div className="bg-white rounded-xl shadow-md p-8 mb-8">
        <div className="flex items-center mb-6">
          <div className="w-10 h-10 rounded-full bg-[#E0F2F7] text-[#1E3A8A] flex items-center justify-center mr-4">
            <Plus className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-semibold text-[#24272A]">Register New Customer</h2>
        </div>

        {registerMutation.isError && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-md mb-4">
            <p className="text-sm">Error registering customer. Please try again.</p>
          </div>
        )}

        {registerMutation.isSuccess && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-md mb-4">
            <p className="text-sm">Customer registered successfully!</p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="relative">
            <label className="block text-sm font-medium text-[#4B5563] mb-2">Name</label>
            <User className="absolute left-3 top-9 h-5 w-5 text-[#6B7280]" />
            <input
              type="text"
              name="name"
              value={formData.name}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
              required
            />
          </div>
          <div className="relative">
            <label className="block text-sm font-medium text-[#4B5563] mb-2">Email</label>
            <Mail className="absolute left-3 top-9 h-5 w-5 text-[#6B7280]" />
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
              required
            />
          </div>
          <div className="relative">
            <label className="block text-sm font-medium text-[#4B5563] mb-2">Password</label>
            <Lock className="absolute left-3 top-9 h-5 w-5 text-[#6B7280]" />
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
              required
            />
          </div>
          <div className="relative">
            <label className="block text-sm font-medium text-[#4B5563] mb-2">Phone</label>
            <Phone className="absolute left-3 top-9 h-5 w-5 text-[#6B7280]" />
            <input
              type="text"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
              required
            />
          </div>
          <div className="md:col-span-2 relative">
            <label className="block text-sm font-medium text-[#4B5563] mb-2">Address</label>
            <MapPin className="absolute left-3 top-9 h-5 w-5 text-[#6B7280]" />
            <input
              type="text"
              name="address"
              value={formData.address}
              onChange={handleChange}
              className="w-full pl-10 px-4 py-2 border border-[#D1D5DB] rounded-md focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
              required
            />
          </div>
          <div className="md:col-span-2 mt-6">
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 bg-[#1E3A8A] text-white rounded-md hover:bg-[#2C5282] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A] focus:ring-opacity-50 disabled:bg-gray-400 text-sm font-medium"
              disabled={registerMutation.isPending}
            >
              {registerMutation.isPending ? "Registering..." : "Register Customer"}
            </button>
          </div>
        </form>
      </div>
      {/* Update Cylinder Price Form */}
      <div className="bg-white rounded-xl shadow-md p-8 mb-8">
        <div className="flex items-center mb-6">
          <div className="w-10 h-10 rounded-full bg-[#E0F2F7] text-[#1E3A8A] flex items-center justify-center mr-4">
            <Pencil className="w-5 h-5" />
          </div>
          <h2 className="text-xl font-semibold text-[#24272A]">Update Cylinder Price</h2>
        </div>

        {updatePriceMutation.isError && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-md mb-4">
            <p className="text-sm">Error updating price. Please try again.</p>
          </div>
        )}

        {updatePriceMutation.isSuccess && (
          <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded-md mb-4">
            <p className="text-sm">Cylinder price updated successfully!</p>
          </div>
        )}

        <form onSubmit={handlePriceSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-sm font-medium text-[#4B5563] mb-2">Customer</label>
            <div className="relative">
              <select
                name="consumerId"
                value={priceData.consumerId}
                onChange={handlePriceChange}
                className="w-full px-4 py-2 border border-[#D1D5DB] rounded-md shadow-sm focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
                required
              >
                <option value="">Select Customer</option>
                {users?.map((user) => (
                  <option key={user._id} value={user._id}>
                    {user.name}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
                <svg className="fill-current h-4 w-4" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-[#4B5563] mb-2">Cylinder Price</label>
            <div className="relative">
              <input
                type="number"
                name="price"
                value={priceData.price}
                onChange={handlePriceChange}
                className="w-full px-4 py-2 border border-[#D1D5DB] rounded-md shadow-sm focus:outline-none focus:border-[#6366F1] text-sm text-[#4B5563]"
                required
              />
              <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-[#4B5563]">
                <IndianRupee className="h-4 w-4" />
              </div>
            </div>
          </div>
          <div className="md:col-span-2 mt-6">
            <button
              type="submit"
              className="w-full sm:w-auto px-6 py-3 bg-green-600 text-white rounded-md hover:bg-green-700 focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-opacity-50 disabled:bg-gray-400 text-sm font-medium"
              disabled={updatePriceMutation.isPending}
            >
              {updatePriceMutation.isPending ? "Updating..." : "Update Price"}
            </button>
          </div>
        </form>
      </div>

      {/* Customers List */}
      <div className="bg-white rounded-xl shadow-md overflow-hidden">

        <div className="px-8 py-4 border-b border-[#D1D5DB]">
          <h2 className="text-xl font-semibold text-[#24272A]">All Customers</h2>
        </div>

        {isLoading ? (
          <div className="flex justify-center items-center h-48">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-[#1E3A8A]"></div>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-red-500">Error loading customers. Please try again.</div>
        ) : users?.length === 0 ? (
          <div className="p-6 text-center text-gray-500">No customers found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-[#D1D5DB]">
              <thead className="bg-[#F9FAFB]">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Email
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Phone
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Cylinder Price
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-[#6B7280] uppercase tracking-wider">
                    Status
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-[#D1D5DB]">
                {users?.map((customer) => (
                  <tr
                    key={customer._id}
                    onClick={() => handleCustomerClick(customer._id)}
                    className="cursor-pointer hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                      <div className="flex items-center">
                        <div className="flex-shrink-0 h-8 w-8 bg-[#E0F2F7] rounded-full flex items-center justify-center">
                          <User className="h-4 w-4 text-[#1E3A8A]" />
                        </div>
                        <div className="ml-4">
                          <div className="font-medium text-[#24272A]">{customer.name}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                      <div className="flex items-center">
                        <Mail className="h-4 w-4 text-[#6B7280] mr-2" />
                        {customer.email}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                      <div className="flex items-center">
                        <Phone className="h-4 w-4 text-[#6B7280] mr-2" />
                        {customer.phone}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-[#4B5563]">
                      <div className="flex items-center">
                        <IndianRupee className="h-4 w-4 text-[#6B7280] mr-2" />
                        {customer.cylinderPrice || "Not set"}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className="px-3 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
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

  );
};


export default Customers