"use client"

import { useState, useMemo } from "react"
import { useParams } from "react-router-dom"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { axiosInstance } from "../lib/axios"
import { ArrowLeft, Calendar, MapPin, Phone, Mail, ChevronDown, Package, FileText, BarChart2, Coins, PlusIcon, PlusCircleIcon, Loader2 } from "lucide-react"
import { Link } from "react-router-dom"
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line,
} from "recharts"
import { updateResetCredit } from "../api"

export default function CustomerDetail() {
  const { id } = useParams()
  const [selectedMonth, setSelectedMonth] = useState("all")

  const [newCredit, setNewCredit] = useState(0)

  const queryClient = useQueryClient()

  const { data: customer, isLoading } = useQuery({
    queryKey: ["customer", id],
    queryFn: async () => {
      const res = await axiosInstance.get(`/analytics/consumer/${id}`)
      return res.data
    },
  })


  const resetCreditMutation = useMutation({
     mutationFn: updateResetCredit,
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: ["customer", id] })
          setNewCredit(0)
        },
  })

  const isFetching = isLoading || !customer

  const loadingContent = (
    <div className="flex items-center justify-center h-screen">
      <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
    </div>
  )



  // Get cylinder sizes from inventory
  const cylinderSizes = customer?.inventory?.filled
  ? Object.keys(customer.inventory.filled).sort((a, b) => Number(a) - Number(b))
  : []


  // Get month name from date string
  const getMonthName = (dateString) => {
    const date = new Date(dateString)
    return date.toLocaleString("default", { month: "short", year: "2-digit" })
  }

  // Memoize allOrders to avoid unnecessary recalculations
  const allOrders = useMemo(() => {
    return [...(customer?.previousOrders || []), ...(customer?.currentOrders || [])]
  }, [customer?.previousOrders, customer?.currentOrders])

  // Process data for monthly order counts
  const ordersByMonth = useMemo(() => {
    const monthMap = {}

    allOrders.forEach((order) => {
      const monthYear = getMonthName(order.createdAt)
      if (!monthMap[monthYear]) {
        monthMap[monthYear] = 0
      }
      monthMap[monthYear]++
    })

    return Object.entries(monthMap).map(([month, count]) => ({
      month,
      orders: count,
    }))
  }, [allOrders])

  // Memoize transactions to avoid unnecessary recalculations
  const transactions = useMemo(() => {
    return customer?.transactions || []
  }, [customer?.transactions])

  // Process data for transaction types by month
  const transactionsByMonth = useMemo(() => {
    const monthMap = {}

    transactions.forEach((tx) => {
      const monthYear = getMonthName(tx.createdAt)
      if (!monthMap[monthYear]) {
        monthMap[monthYear] = { drop: 0, pickup: 0 }
      }

      const totalCylinders = Object.values(tx.cylinders || {}).reduce((sum, qty) => sum + Number(qty), 0)
      monthMap[monthYear][tx.type] += totalCylinders
    })

    return Object.entries(monthMap).map(([month, data]) => ({
      month,
      drop: data.drop,
      pickup: data.pickup,
    }))
  }, [transactions])

  // Process data for cylinder types by month (for doughnut chart)
  const cylindersByMonthData = useMemo(() => {
  const months = new Set();
  const monthData = {};

  // Collect all "drop" transactions and group by month
  transactions
    .filter((tx) => tx.type === 'drop') // Filter by type "drop"
    .forEach((tx) => {
      const monthYear = getMonthName(tx.createdAt);
      months.add(monthYear);

      if (!monthData[monthYear]) {
        monthData[monthYear] = {};
      }

      // Add cylinder quantities by size for "drop" type
      Object.entries(tx.cylinders || {}).forEach(([size, qty]) => {
        if (!monthData[monthYear][size]) {
          monthData[monthYear][size] = 0;
        }
        monthData[monthYear][size] += Number(qty);
      });
    });

  return monthData;
}, [transactions]);

const cylindersByMonth = useMemo(() => {
  // For the selected month or all months
  const selectedData =
    selectedMonth === 'all'
      ? Object.entries(cylindersByMonthData).reduce((acc, [_, data]) => {
          Object.entries(data).forEach(([size, qty]) => {
            if (!acc[size]) acc[size] = 0;
            acc[size] += qty;
          });
          return acc;
        }, {})
      : cylindersByMonthData[selectedMonth] || {};

  // Convert to array format for the pie chart
  return Object.entries(selectedData).map(([size, value]) => ({
    name: `${size}kg`,
    value,
  }));
}, [cylindersByMonthData, selectedMonth]);


  // Get available months for dropdown
  const availableMonths = useMemo(() => {
    const months = new Set()

    transactions.forEach((tx) => {
      months.add(getMonthName(tx.createdAt))
    })

    return Array.from(months)
  }, [transactions])

  // Colors for the pie chart
  const COLORS = ["#0088FE", "#00C49F", "#FFBB28", "#FF8042", "#8884D8", "#82CA9D"]

  const handleResetCredit = async () => {
    resetCreditMutation.mutate({ userId: customer.basicInfo._id, resetCredit: newCredit })
  }

  if (isFetching) return loadingContent;

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      {/* Back Link and Header */}
      <div className="mb-8">
        <Link to="/customers" className="inline-flex items-center text-blue-600 hover:text-blue-800 font-medium mb-3">
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back to Customers
        </Link>
        <h1 className="text-3xl font-bold text-gray-800">{customer.basicInfo.name}</h1>
      </div>

      {/* Customer Info Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-8">
        {/* Customer Information */}
        <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100 hover:shadow-lg transition-shadow">
          <div className="flex items-center mb-4">
            <div className="bg-blue-100 p-3 rounded-full mr-4">
              <User className="h-6 w-6 text-blue-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-800">Customer Information</h2>
          </div>
          <div className="space-y-4 text-gray-600">
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
              <Phone className="w-5 h-5 text-blue-500" />
              <span className="font-medium">{customer.basicInfo.phone}</span>
            </div>
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
              <Mail className="w-5 h-5 text-blue-500" />
              <span>{customer.basicInfo.email}</span>
            </div>
            <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
              <MapPin className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
              <span>{customer.basicInfo.address}</span>
            </div>
            <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg">
              <Calendar className="w-5 h-5 text-blue-500" />
              <span>
                Last Updated:{" "}
                <span className="font-medium text-gray-900">
                  {new Date(customer.inventory.lastUpdated).toLocaleDateString('en-GB', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric'
                  })}
                </span>
              </span>
            </div>
             <div className="flex items-start gap-3 p-3 bg-gray-50 rounded-lg">
              <Coins className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
              <strong>{customer?.basicInfo?.credit.current}/{customer?.basicInfo?.credit.max}</strong>
              <span className="ml-2">Credits</span>
              <div className="flex flex-col items-center ">
              
              <spam className="font-medium text-gray-900 ">Reset Credit: {newCredit}</spam>
              <input type="range" value={newCredit} onChange={(e) => setNewCredit(e.target.value)} min="0" max={customer?.basicInfo?.credit.current} className="ml-2" />
              {resetCreditMutation.isLoading ?(
                <Loader2 className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
              ):(
             <PlusCircleIcon onClick={handleResetCredit} className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0 cursor-pointer" />
              )}
              </div>
            </div>
          </div>
        </div>

        {/* Current Inventory */}
        <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100 hover:shadow-lg transition-shadow">
          <div className="flex items-center mb-4">
            <div className="bg-green-100 p-3 rounded-full mr-4">
              <Package className="h-6 w-6 text-green-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-800">Current Inventory</h2>
          </div>

          <div className="grid grid-cols-1 gap-4">
            <div className="bg-blue-50 rounded-xl p-4">
              <h3 className="font-semibold text-blue-700 mb-3 pb-2 border-b border-blue-100 flex items-center">Filled Cylinders</h3>
              <ul className="space-y-3">
                {cylinderSizes.map((size) => (
                  <li key={`filled-${size}`} className="flex justify-between items-center">
                    <div className="flex items-center">
                      <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center mr-2">
                        <span className="text-blue-600 text-xs font-medium">{size}</span>
                      </div>
                      <span className="text-gray-700">{size} kg</span>
                    </div>
                    <span className="bg-white px-3 py-1 rounded-md text-blue-800 font-bold shadow-sm">
                      {customer.inventory.filled[size] || 0}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Monthly Orders Chart */}
        <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100 hover:shadow-lg transition-shadow">
          <div className="flex items-center mb-4">
            <div className="bg-purple-100 p-3 rounded-full mr-4">
              <BarChart2 className="h-6 w-6 text-purple-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-800">Monthly Orders</h2>
          </div>

          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={ordersByMonth} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  borderRadius: "8px",
                  fontSize: "13px",
                  boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                }}
              />
              <Bar dataKey="orders" fill="#8884d8" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
        {/* Cylinder Types by Month (Doughnut Chart) */}
        <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100 hover:shadow-lg transition-shadow">
          <div className="flex justify-between items-center mb-6">
            <div className="flex items-center">
              <div className="bg-indigo-100 p-3 rounded-full mr-4">
                <Package className="h-6 w-6 text-indigo-600" />
              </div>
              <h2 className="text-xl font-bold text-gray-800">Cylinder Types</h2>
            </div>

            <div className="relative">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="appearance-none bg-gray-50 border border-gray-300 text-gray-700 py-2 px-4 pr-8 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All Time</option>
                {availableMonths.map((month) => (
                  <option key={month} value={month}>
                    {month}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-gray-700">
                <ChevronDown className="h-4 w-4" />
              </div>
            </div>
          </div>

          {cylindersByMonth.length > 0 ? (
            <div className="flex justify-center">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={cylindersByMonth}
                    cx="50%"
                    cy="50%"
                    labelLine={true}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                  >
                    {cylindersByMonth.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} cylinders`, "Quantity"]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex justify-center items-center h-64 text-gray-500">
              No data available for the selected month
            </div>
          )}
        </div>

        {/* Transaction Types by Month */}
        <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100 hover:shadow-lg transition-shadow">
          <div className="flex items-center mb-6">
            <div className="bg-teal-100 p-3 rounded-full mr-4">
              <FileText className="h-6 w-6 text-teal-600" />
            </div>
            <h2 className="text-xl font-bold text-gray-800">Transaction History</h2>
          </div>

          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={transactionsByMonth} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip
                contentStyle={{
                  borderRadius: "8px",
                  fontSize: "13px",
                  boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.1)",
                }}
              />
              <Legend />
              <Line
                type="monotone"
                dataKey="drop"
                stroke="#4ade80"
                strokeWidth={2}
                activeDot={{ r: 8 }}
                name="Dropped"
              />
              <Line
                type="monotone"
                dataKey="pickup"
                stroke="#3b82f6"
                strokeWidth={2}
                activeDot={{ r: 8 }}
                name="Picked Up"
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Current Orders */}
      <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100 mb-8">
        <div className="flex items-center mb-6">
          <div className="bg-blue-100 p-3 rounded-full mr-4">
            <FileText className="h-6 w-6 text-blue-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">Current Orders</h2>
        </div>

        {customer.currentOrders.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 border border-gray-200 rounded-lg overflow-hidden">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Order ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Payment
                  </th>
                  {cylinderSizes.map((size) => (
                    <th
                      className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                      key={size}
                    >
                      {size}kg
                    </th>
                  ))}
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {customer.currentOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {order._id.substring(0, 8)}...
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(order.createdAt).toLocaleDateString('en-GB', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric'
                        })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span
                        className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full 
                        ${
                          order.status === "pending"
                            ? "bg-yellow-100 text-yellow-800"
                            : order.status === "assigned"
                              ? "bg-blue-100 text-blue-800"
                              : order.status === "delivered"
                                ? "bg-green-100 text-green-800"
                                : "bg-gray-100 text-gray-800"
                        }`}
                      >
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span
                        className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full 
                        ${order.paymentStatus === "paid" ? "bg-green-100 text-green-800" : "bg-red-100 text-red-800"}`}
                      >
                        {order.paymentStatus}
                      </span>
                    </td>
                    {cylinderSizes.map((size) => (
                      <td key={size} className="px-6 py-4 text-black whitespace-nowrap text-sm text-center font-medium ">
                        {order.quantity[size] || 0}
                      </td>
                    ))}
                    <td className="px-6 py-4 whitespace-nowrap text-black text-sm text-center font-bold bg-gray-50 color-black">
                      {Object.values(order.quantity || {}).reduce((sum, qty) => sum + Number(qty), 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bg-gray-50 rounded-lg p-8 text-center text-gray-500">
            <Package className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <p>No current orders</p>
          </div>
        )}
      </div>

      {/* Previous Orders */}
      <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100 mb-8">
        <div className="flex items-center mb-6">
          <div className="bg-green-100 p-3 rounded-full mr-4">
            <FileText className="h-6 w-6 text-green-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">Order History</h2>
        </div>

        {customer.previousOrders.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 border border-gray-200 rounded-lg overflow-hidden">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Order ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Payment
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Amount
                  </th>
                  {cylinderSizes.map((size) => (
                    <th
                      className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                      key={size}
                    >
                      {size}kg
                    </th>
                  ))}
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {customer.previousOrders.map((order) => (
                  <tr key={order._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {order._id.substring(0, 8)}...
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(order.createdAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span className="px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                        {order.paymentStatus}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      ₹{order.amountCollected?.toLocaleString() || "N/A"}
                    </td>
                    {cylinderSizes.map((size) => (
                      <td key={size} className="px-6 py-4 text-black whitespace-nowrap text-sm text-center font-medium">
                        {order.originQuantity[size] || 0} 
                        <span>({(order.originQuantity[size] - order.quantity[size] )|| 0})</span>
                      </td>
                    ))}
                    <td className="px-6 py-4 text-black whitespace-nowrap text-sm text-center font-bold bg-gray-50">
                      {cylinderSizes.reduce((sum, size) => {
                            const originQty = order.originQuantity[size] || 0;
                            const currentQty = order.quantity[size] || 0;
                            return sum + (originQty - currentQty);
                        }, 0)
}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bg-gray-50 rounded-lg p-8 text-center text-gray-500">
            <Package className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <p>No order history</p>
          </div>
        )}
      </div>

      {/* Transactions */}
      <div className="bg-white rounded-xl shadow-md p-6 border border-gray-100">
        <div className="flex items-center mb-6">
          <div className="bg-purple-100 p-3 rounded-full mr-4">
            <FileText className="h-6 w-6 text-purple-600" />
          </div>
          <h2 className="text-xl font-bold text-gray-800">Cylinder Transactions</h2>
        </div>

        {customer.transactions && customer.transactions.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200 border border-gray-200 rounded-lg overflow-hidden">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Transaction ID
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Date
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Type
                  </th>
                  {cylinderSizes.map((size) => (
                    <th
                      className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                      key={size}
                    >
                      {size}kg
                    </th>
                  ))}
                  <th className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Total Cylinders
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {customer.transactions.map((transaction) => (
                  <tr key={transaction._id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                      {transaction._id.substring(0, 8)}...
                    </td>
                   <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {new Date(transaction.createdAt).toLocaleDateString('en-GB', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      })}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <span
                        className={`px-2 py-1 inline-flex text-xs leading-5 font-semibold rounded-full 
                        ${transaction.type === "drop" ? "bg-green-100 text-green-800" : "bg-blue-100 text-blue-800"}`}
                      >
                        {transaction.type === "drop" ? "Dropped" : "Picked Up"}
                      </span>
                    </td>
                    {cylinderSizes.map((size) => (
                      <td key={size} className="px-6 py-4 text-black whitespace-nowrap text-sm text-center font-medium">
                        {transaction.cylinders?.[size] || 0}
                      </td>
                    ))}
                    <td className="px-6 py-4 text-black whitespace-nowrap text-sm text-center font-bold bg-gray-50">
                      {Object.values(transaction.cylinders || {}).reduce((sum, qty) => sum + Number(qty), 0)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bg-gray-50 rounded-lg p-8 text-center text-gray-500">
            <Package className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <p>No transactions</p>
          </div>
        )}
      </div>
    </div>
  )
}

// User icon component
function User(props) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </svg>
  )
}
