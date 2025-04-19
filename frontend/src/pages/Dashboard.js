import { useQuery, useQueryClient } from "@tanstack/react-query"
import { getDashboardData } from "../api"
import { Package2, ShoppingCart, Clock, CheckCircle } from "lucide-react"

const Dashboard = () => {
  const queryClient = useQueryClient()
  const { data, isLoading, error } = useQuery({
    queryKey: ["dashboardData"],
    queryFn: getDashboardData,
  })


  const user = queryClient.getQueryData(["authAdmin"])
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
        <p>Error loading dashboard data. Please try again.</p>
      </div>
    )
  }


  const filledCylinders = Object.keys(user?.inventory?.filled).map((key) => user?.inventory?.filled[key]).reduce((a, b) => a + b, 0);
  const emptyCylinders = Object.keys(user?.inventory?.empty).map((key) => user?.inventory?.empty[key]).reduce((a, b) => a + b, 0);


  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        {/* Inventory Card */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-blue-100 text-blue-600">
              <Package2 size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500 font-medium">Inventory</p>
              <div className="flex space-x-4 mt-1">
                <div>
                  <p className="text-xl font-bold">{filledCylinders ||0}</p>
                  <p className="text-xs text-gray-500">Filled</p>
                </div>
                <div>
                  <p className="text-xl font-bold">{emptyCylinders || 0}</p>
                  <p className="text-xs text-gray-500">Empty</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Total Orders Card */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-green-100 text-green-600">
              <ShoppingCart size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500 font-medium">Total Orders</p>
              <p className="text-xl font-bold">{data?.totalOrders || 0}</p>
            </div>
          </div>
        </div>

        {/* Pending Orders Card */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-yellow-100 text-yellow-600">
              <Clock size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500 font-medium">Pending Orders</p>
              <p className="text-xl font-bold">{data?.pendingOrders || 0}</p>
            </div>
          </div>
        </div>

        {/* Completed Orders Card */}
        <div className="bg-white rounded-lg shadow p-6">
          <div className="flex items-center">
            <div className="p-3 rounded-full bg-purple-100 text-purple-600">
              <CheckCircle size={24} />
            </div>
            <div className="ml-4">
              <p className="text-sm text-gray-500 font-medium">Completed Orders</p>
              <p className="text-xl font-bold">{data?.completedOrders || 0}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity Section */}
      <div className="bg-white rounded-lg shadow p-6">
        <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
        <div className="border-t">
          <p className="py-4 text-gray-500 text-center">Connect to the API to display recent activities</p>
        </div>
      </div>
    </div>
  )
}

export default Dashboard

