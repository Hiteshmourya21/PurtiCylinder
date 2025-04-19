"use client"
import { View, Text, StyleSheet, ScrollView, RefreshControl, TouchableOpacity, ActivityIndicator, FlatList } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { LineChart } from "react-native-chart-kit"
import { Dimensions } from "react-native"
import { useAuth } from "../context/AuthContext"
import { getCustomerData, getDashboardData, queryKeys } from "../api/services"

import { useQuery } from "@tanstack/react-query"
import { rgba } from "polished" 

const { width } = Dimensions.get("window")

const DashboardScreen = ({ navigation }) => {
  const { user } = useAuth()

  const {
    data: dashboardData,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: [queryKeys.dashboard],
    queryFn: getDashboardData,
  })

  const {data:customerData=[],isLoading:customerLoading} = useQuery({
    queryKeys: [queryKeys.customer],
    queryFn: getCustomerData
  })

  const formatDate = () => {
    const options = { weekday: "long", year: "numeric", month: "long", day: "numeric" }
    return new Date().toLocaleDateString(undefined, options)
  }

  if (isLoading||customerLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading dashboard...</Text>
      </View>
    )
  }

  const handleCustomerPress = (customerId) => {
    navigation.navigate("CustomerDetail", { customerId });
  };

  // Sample chart data - replace with actual data from API
  const defaultChartData = {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    data: [5, 8, 6, 9, 7, 10, 4],
  }
  
  const chartData = {
    labels: dashboardData?.weeklyDeliveries?.labels || defaultChartData.labels,
    datasets: [
      {
        data: dashboardData?.weeklyDeliveries?.data || defaultChartData.data,
        color: (opacity = 1) => rgba(59, 130, 246, opacity),
        strokeWidth: 2,
      },
    ],
    legend: ["Deliveries"],
  }
  

  return (
    <SafeAreaView style={styles.container} edges={["right", "left"]}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} colors={["#3b82f6"]} />}
      >
        <View style={styles.header}>
          <View>
            <Text style={styles.welcomeText}>Welcome back,</Text>
            <Text style={styles.userName}>{user?.name || "Delivery Agent"}</Text>
            <Text style={styles.date}>{formatDate()}</Text>
          </View>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>{user?.name ? user.name.charAt(0).toUpperCase() : "D"}</Text>
          </View>
        </View>

        {isError ? (
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={24} color="#ef4444" />
            <Text style={styles.errorText}>
              {error?.message || "Failed to load dashboard data. Pull down to refresh."}
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.statsContainer}>
              <View style={styles.statCard}>
                <View style={[styles.iconContainer, { backgroundColor: "#e0f2fe" }]}>
                  <Ionicons name="list" size={24} color="#3b82f6" />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{dashboardData?.todayAssigned || 0}</Text>
                  <Text style={styles.statLabel}>Today's Orders</Text>
                </View>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.iconContainer, { backgroundColor: "#dcfce7" }]}>
                  <Ionicons name="cube" size={24} color="#22c55e" />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{dashboardData?.todayCylinders || 0}</Text>
                  <Text style={styles.statLabel}>Cylinders Today</Text>
                </View>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.iconContainer, { backgroundColor: "#f0fdf4" }]}>
                  <Ionicons name="checkmark-circle" size={24} color="#16a34a" />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{dashboardData?.todayCompleted || 0}</Text>
                  <Text style={styles.statLabel}>Completed</Text>
                </View>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.iconContainer, { backgroundColor: "#fef3c7" }]}>
                  <Ionicons name="cart" size={24} color="#f59e0b" />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>{dashboardData?.totalOrders || 0}</Text>
                  <Text style={styles.statLabel}>Total Orders</Text>
                </View>
              </View>
            </View>

            <View style={styles.chartContainer}>
              <Text style={styles.chartTitle}>Weekly Delivery Trend</Text>
              {dashboardData?.weeklyDeliveries?.data?.length ? (
              <LineChart
                data={chartData}
                width={width - 40}
                height={220}
                chartConfig={{
                  backgroundColor: "#fff",
                  backgroundGradientFrom: "#fff",
                  backgroundGradientTo: "#fff",
                  decimalPlaces: 0,
                  color: (opacity = 1) => rgba(59, 130, 246, opacity),
                  labelColor: (opacity = 1) => rgba(0, 0, 0, opacity),

                  style: {
                    borderRadius: 16,
                  },
                  propsForDots: {
                    r: "6",
                    strokeWidth: "2",
                    stroke: "#3b82f6",
                  },
                }}
                bezier
                style={styles.chart}
              />
            ) : (
              <Text style={{ color: "#999", textAlign: "center" }}>No chart data available.</Text>
            )}

            </View>

            <View style={styles.quickActionsContainer}>
              <Text style={styles.sectionTitle}>Quick Actions</Text>
              <View style={styles.quickActions}>
                <TouchableOpacity style={styles.actionButton} onPress={() => navigation.navigate("Orders")}>
                  <View style={[styles.actionIcon, { backgroundColor: "#e0f2fe" }]}>
                    <Ionicons name="list" size={24} color="#3b82f6" />
                  </View>
                  <Text style={styles.actionText}>View Orders</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionButton} onPress={() => navigation.navigate("Profile")}>
                  <View style={[styles.actionIcon, { backgroundColor: "#f3e8ff" }]}>
                    <Ionicons name="cube" size={24} color="#a855f7" />
                  </View>
                  <Text style={styles.actionText}>Update Inventory</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.actionButton} onPress={() => navigation.navigate("History")}>
                  <View style={[styles.actionIcon, { backgroundColor: "#dcfce7" }]}>
                    <Ionicons name="time" size={24} color="#22c55e" />
                  </View>
                  <Text style={styles.actionText}>View History</Text>
                </TouchableOpacity>
              </View>
            </View>
          </>
        )}

      <View style={styles.customersContainer}>
        <Text style={styles.sectionTitle}>All Customers</Text>
        {customerData.length === 0 ? (
          <Text style={styles.emptyText}>No customers found.</Text>
        ) : (
          <View style={styles.tableContainer}>
            <View style={styles.tableHeader}>
              <Text style={[styles.tableCell, styles.tableHeaderCell, styles.nameCell]}>Name</Text>
              <Text style={[styles.tableCell, styles.tableHeaderCell, styles.emailCell]}>Email</Text>
              <Text style={[styles.tableCell, styles.tableHeaderCell, styles.phoneCell]}>Phone</Text>
            </View>

            <FlatList
              data={customerData}
              keyExtractor={(item) => item._id}
              renderItem={({ item }) => (
                <TouchableOpacity 
                  style={styles.tableRow}
                  onPress={() => handleCustomerPress(item._id)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.tableCell, styles.nameCell]}>{item.name}</Text>
                  <Text style={[styles.tableCell, styles.emailCell]} numberOfLines={1}>{item.email}</Text>
                  <Text style={[styles.tableCell, styles.phoneCell]}>{item.phone}</Text>
                  <Ionicons name="chevron-forward" size={16} color="#ccc" style={styles.rowArrow} />
                </TouchableOpacity>
              )}
            />
          </View>
        )}
      </View>

      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  // Styles remain the same
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  scrollContent: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f5f5f5",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  welcomeText: {
    fontSize: 16,
    color: "#666",
  },
  userName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#333",
  },
  date: {
    fontSize: 14,
    color: "#666",
    marginTop: 4,
  },
  avatarContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#3b82f6",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fee2e2",
    padding: 15,
    borderRadius: 10,
    marginBottom: 20,
  },
  errorText: {
    marginLeft: 10,
    color: "#b91c1c",
    flex: 1,
  },
  statsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statCard: {
    width: "48%",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    marginBottom: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  statContent: {
    flex: 1,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  statLabel: {
    fontSize: 12,
    color: "#666",
  },
  chartContainer: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 10,
    color: "#333",
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  quickActionsContainer: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
    color: "#333",
  },
  quickActions: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  actionButton: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    alignItems: "center",
    width: "31%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  actionIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  actionText: {
    fontSize: 12,
    color: "#333",
    textAlign: "center",
  },
  customersContainer: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  tableContainer: {
    borderRadius: 8,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f3f4f6",
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderBottomWidth: 2,
    borderBottomColor: '#e5e7eb',
  },
  tableHeaderCell: {
    fontWeight: "bold",
    color: "#374151",
    fontSize: 14,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: "#e5e7eb",
    paddingVertical: 12,
    paddingHorizontal: 10,
    backgroundColor: '#fff',
    alignItems: 'center',
  },
  tableCell: {
    fontSize: 14,
    color: "#111827",
  },
  nameCell: {
    flex: 2,
    fontWeight: '500',
  },
  emailCell: {
    flex: 3,
    color: '#6b7280',
  },
  phoneCell: {
    flex: 2,
    color: '#6b7280',
  },
  rowArrow: {
    marginLeft: 5,
  },
  emptyText: {
    textAlign: "center",
    color: "#666",
    paddingVertical: 20,
  },
})

export default DashboardScreen