"use client"

import { useEffect, useState } from "react"
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
  Dimensions,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { Ionicons } from "@expo/vector-icons"
import { Picker } from "@react-native-picker/picker"
import { queryKeys } from "../../api/services"
import api from "../../api/api"
import { useLanguage } from "../../context/LanguageContext"
import { Svg, Path, Circle } from 'react-native-svg'
import Toast from "react-native-toast-message"

const { width } = Dimensions.get("window")

// Enhanced bar chart component with cylinder theme
const BarChart = ({ data, title, selectedYear, onYearChange, availableYears }) => {
  const maxValue = Math.max(...data.values, 1)
  const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

  return (
    <View style={styles.chartContainer}>
      <View style={styles.chartHeader}>
        <Text style={styles.chartTitle}>{title}</Text>
        {availableYears && availableYears.length > 1 && (
          <View style={styles.yearPickerContainer}>
            <Picker selectedValue={selectedYear} onValueChange={onYearChange} style={styles.yearPicker} mode="dropdown">
              {availableYears.map((year) => (
                <Picker.Item key={year} label={year.toString()} value={year} />
              ))}
            </Picker>
          </View>
        )}
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chartScrollView}>
        <View style={styles.chartBars}>
          {data.values.map((value, index) => (
            <View key={index} style={styles.barContainer}>
              <Text style={styles.barValue}>{value}</Text>
              <View
                style={[
                  styles.bar,
                  {
                    height: value === 0 ? 6 : Math.max((value / maxValue) * 120, 6),
                    backgroundColor: value === 0 ? "#E8E8E8" : "#FF6B35",
                  },
                ]}
              />
              <Text style={styles.barLabel}>{monthNames[index]}</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  )
}

// Line chart component for cylinder usage
const LineChart = ({ data, title, viewType, onViewTypeChange }) => {
  const maxValue = Math.max(...Object.values(data), 1)
  const chartWidth = Math.max(width - 60, Object.keys(data).length * 60)

  const points = Object.entries(data).map(([key, value], index) => {
    const x = (index / (Object.keys(data).length - 1)) * (chartWidth - 40) + 20
    const y = 120 - (value / maxValue) * 100
    return { x, y, value, label: key }
  })

  const pathData = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ")

  const formatLabel = (label) => {
    if (viewType === "daily") {
      return label
    } else if (viewType === "weekly") {
      return label.split("-W")[1] ? `W${label.split("-W")[1]}` : label
    } else {
      const [year, month] = label.split("-")
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
      return `${monthNames[Number.parseInt(month) - 1]} ${year.slice(-2)}`
    }
  }

  return (
    <View style={styles.chartContainer}>
      <View style={styles.chartHeader}>
        <Text style={styles.chartTitle}>{title}</Text>
        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[styles.toggleButton, viewType === "weekly" && styles.toggleButtonActive]}
            onPress={() => onViewTypeChange("weekly")}
          >
            <Text style={[styles.toggleButtonText, viewType === "weekly" && styles.toggleButtonTextActive]}>
              Weekly
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleButton, viewType === "monthly" && styles.toggleButtonActive]}
            onPress={() => onViewTypeChange("monthly")}
          >
            <Text style={[styles.toggleButtonText, viewType === "monthly" && styles.toggleButtonTextActive]}>
              Monthly
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleButton, viewType === "daily" && styles.toggleButtonActive]}
            onPress={() => onViewTypeChange("daily")}
          >
            <Text style={[styles.toggleButtonText, viewType === "daily" && styles.toggleButtonTextActive]}>
              Daily
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chartScrollView}>
        <View style={[styles.lineChartContainer, { width: chartWidth }]}>
          {/* Grid lines */}
          <View style={styles.gridContainer}>
            {[0, 25, 50, 75, 100].map((percentage) => (
              <View key={percentage} style={[styles.gridLine, { bottom: (percentage / 100) * 100 + 20 }]} />
            ))}
          </View>

          {/* Line path */}
          {points.length > 1 && (
            <Svg width={chartWidth} height={140} style={styles.svgContainer}>
            <Path
              d={pathData}
              stroke="#FF6B35"
              strokeWidth={3}
              fill="none"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {points.map((point, index) => (
              <Circle
                key={index}
                cx={point.x}
                cy={point.y}
                r={5}
                fill="#FF6B35"
                stroke="#fff"
                strokeWidth={3}
              />
            ))}
          </Svg>
          )}

          {/* Labels and values */}
          <View style={styles.lineChartLabels}>
            {points.map((point, index) => (
              <View key={index} style={[styles.lineChartLabelContainer, { left: point.x - 25 }]}>
                <Text style={styles.lineChartValue}>{point.value}</Text>
                <Text style={styles.lineChartLabel}>{formatLabel(point.label)}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  )
}

const UserDashboardScreen = ({ navigation }) => {
  const [refreshing, setRefreshing] = useState(false)
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear())
  const [usageViewType, setUsageViewType] = useState("monthly")
  const { translations } = useLanguage()

  const queryClient = useQueryClient()

  // Fetch dashboard data
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: [queryKeys.dashboard],
    queryFn: async () => {
      const response = await api.get("/users/dashboard")
      return response.data
    },
  })

  const onRefresh = async () => {
    setRefreshing(true)
    await refetch()
    setRefreshing(false)
  }

  useEffect(() => {
    if(!isLoading && error) {
      Toast.show({
        type: "error",
        text1: "Dashboard Error",
        text2: error?.message || "Failed to load dashboard data",
      })
    }
    
  }, [isLoading])

  // Process orders per month data
  const getOrdersPerMonthData = () => {
    if (!data?.ordersPerMonthByYear) return { values: Array(12).fill(0), labels: [] }

    const yearData = data.ordersPerMonthByYear[selectedYear] || Array(12).fill(0)
    return {
      values: yearData,
      labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
    }
  }

  // Get available years for filtering
  const getAvailableYears = () => {
    if (!data?.ordersPerMonthByYear) return [new Date().getFullYear()]
    return Object.keys(data.ordersPerMonthByYear)
      .map((year) => Number.parseInt(year))
      .sort((a, b) => b - a)
  }

  // Get cylinder usage data based on view type
  const getCylinderUsageData = () => {
    if (usageViewType === "daily") {
      return data?.usageDailyLastWeek || {}
    } else if (usageViewType === "weekly") {
      return data?.usageWeekly || {}
    } else {
      return data?.usageMonthly || {}
    }
  }

  if (isLoading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B35" />
        <Text style={styles.loadingText}>{translations.loading}</Text>
      </View>
    )
  }

  const ordersPerMonthData = getOrdersPerMonthData()
  const availableYears = getAvailableYears()
  const cylinderUsageData = getCylinderUsageData()

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Welcome Section */}
        <View style={styles.welcomeSection}>
          <View style={styles.logoContainer}>
            <Ionicons name="flame" size={32} color="#FF6B35" />
          </View>
          <View style={styles.welcomeTextContainer}>
            <Text style={styles.welcomeText}>{data?.agency}{translations.welcome}</Text>
            <Text style={styles.dateText}>{new Date().toLocaleDateString()}</Text>
          </View>
          <TouchableOpacity style={styles.notificationButton}>
            <Ionicons name="notifications" size={24} color="#FF6B35" />
          </TouchableOpacity>
        </View>

        {/* Quick Action Buttons */}
        <View style={styles.quickActionsContainer}>
          <TouchableOpacity 
            style={styles.quickActionButton}
            onPress={() => navigation.navigate("Orders")}
          >
            <View style={styles.quickActionIcon}>
              <Ionicons name="add-circle" size={28} color="#FFFFFF" />
            </View>
            <Text style={styles.quickActionText}>Order Now</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.quickActionButton, styles.quickActionButtonSecondary]}
            onPress={() => navigation.navigate("Orders")}
          >
            <View style={[styles.quickActionIcon, styles.quickActionIconSecondary]}>
              <Ionicons name="time" size={28} color="#FF6B35" />
            </View>
            <Text style={[styles.quickActionText, styles.quickActionTextSecondary]}>Order History</Text>
          </TouchableOpacity>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <View style={styles.statIconContainer}>
              <Ionicons name="cube" size={28} color="#FFFFFF" />
            </View>
            <View style={styles.statContent}>
              <Text style={styles.statValue}>
                {data?.totalCylindersOrdered
                  ? Object.values(data.totalCylindersOrdered).reduce((sum, val) => sum + val, 0)
                  : 0}
              </Text>
              <Text style={styles.statLabel}>Total Cylinders</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIconContainer, { backgroundColor: "#F39C12" }]}>
              <Ionicons name="receipt" size={28} color="#FFFFFF" />
            </View>
            <View style={styles.statContent}>
              <Text style={styles.statValue}>{data?.totalOrders || 0}</Text>
              <Text style={styles.statLabel}>Total Orders</Text>
            </View>
          </View>
        </View>

        {/* Credit Card */}
        <View style={styles.creditCard}>
          <View style={styles.creditHeader}>
            <Ionicons name="wallet" size={24} color="#FFFFFF" />
            <Text style={styles.creditTitle}>Available Credit</Text>
          </View>
          <View style={styles.creditContent}>
            <Text style={styles.creditAmount}>
              <Ionicons name="flash" size={24} color="#FF6B35" />{data?.credit?.current || 0}
            </Text>
            <Text style={styles.creditLimit}>
              of <Ionicons name="flash" size={24} color="#FF6B35" />{data?.credit?.max || 0} limit
            </Text>
          </View>
          <View style={styles.creditProgress}>
            <View 
              style={[
                styles.creditProgressBar, 
                { 
                  width: `${((data?.credit?.current || 0) / (data?.credit?.max || 1)) * 100}%` 
                }
              ]} 
            />
          </View>
        </View>

        {/* Orders Per Month Bar Chart */}
        <BarChart
          data={ordersPerMonthData}
          title="📊 Monthly Orders"
          selectedYear={selectedYear}
          onYearChange={setSelectedYear}
          availableYears={availableYears}
        />

        {/* Cylinder Usage Line Chart */}
        <LineChart
          data={cylinderUsageData}
          title="📈 Cylinder Usage Trends"
          viewType={usageViewType}
          onViewTypeChange={setUsageViewType}
        />

        {/* Cylinder Types */}
        {data?.totalCylindersOrdered && Object.keys(data.totalCylindersOrdered).length > 0 && (
          <View style={styles.cylinderTypesContainer}>
            <Text style={styles.sectionTitle}>🔥 Your Cylinder Types</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cylinderTypesScroll}>
              {Object.entries(data.totalCylindersOrdered).map(([type, count]) => (
                <View key={type} style={styles.cylinderTypeCard}>
                  <View style={styles.cylinderTypeIconContainer}>
                    <Ionicons name="flame" size={24} color="#FFFFFF" />
                    <Text style={styles.cylinderTypeSize}>{type}kg</Text>
                  </View>
                  <Text style={styles.cylinderTypeCount}>{count}</Text>
                  <Text style={styles.cylinderTypeLabel}>Cylinders</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Recent Orders */}
        <View style={styles.recentOrdersContainer}>
          <Text style={styles.sectionTitle}>📋 Recent Orders</Text>

          {data?.recentOrders?.length > 0 ? (
            data.recentOrders.map((order) => (
              <TouchableOpacity key={order._id} style={styles.orderCard} onPress={() => navigation.navigate("Orders")}>
                <View style={styles.orderHeader}>
                  <View style={styles.orderIdContainer}>
                    <Ionicons name="receipt-outline" size={16} color="#FF6B35" />
                    <Text style={styles.orderIdText}>
                      #{order._id.slice(-6)}
                    </Text>
                  </View>
                  <Text style={styles.orderDateText}>{new Date(order.createdAt).toLocaleDateString()}</Text>
                </View>
                <View style={styles.orderDetails}>
                  <View style={[styles.orderStatusBadge, { 
                    backgroundColor: order.status === "delivered" ? "#27AE60" : 
                                   order.status === "cancelled" ? "#E74C3C" : "#F39C12" 
                  }]}>
                    <Text style={styles.orderStatusText}>
                      {order.status === "delivered" ? "✅ Delivered" :
                       order.status === "cancelled" ? "❌ Cancelled" : "⏳ Pending"}
                    </Text>
                  </View>
                  <View style={styles.orderQuantityContainer}>
                    {order.quantity &&
                      Object.entries(order.quantity).map(([type, qty]) =>
                        qty > 0 ? (
                          <Text key={type} style={styles.orderQuantityText}>
                            {qty}x {type}kg
                          </Text>
                        ) : null,
                      )}
                  </View>
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="cube-outline" size={60} color="#BDC3C7" />
              <Text style={styles.emptyText}>No orders yet</Text>
              <Text style={styles.emptySubtext}>Place your first cylinder order!</Text>
              <TouchableOpacity style={styles.newOrderButton} onPress={() => navigation.navigate("Orders")}>
                <Ionicons name="add" size={20} color="#FFFFFF" />
                <Text style={styles.newOrderButtonText}>Order Cylinders</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  scrollContent: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
  },
  loadingText: {
    marginTop: 15,
    fontSize: 18,
    color: "#7F8C8D",
    fontWeight: "500",
  },
  welcomeSection: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  logoContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: "#FFF5F0",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  welcomeTextContainer: {
    flex: 1,
  },
  welcomeText: {
    fontSize: 22,
    fontWeight: "bold",
    color: "#2C3E50",
    marginBottom: 4,
  },
  dateText: {
    fontSize: 16,
    color: "#7F8C8D",
  },
  notificationButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#FFF5F0",
    justifyContent: "center",
    alignItems: "center",
  },
  quickActionsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  quickActionButton: {
    flex: 1,
    backgroundColor: "#FF6B35",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
    marginHorizontal: 5,
    shadowColor: "#FF6B35",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  quickActionButtonSecondary: {
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: "#FF6B35",
  },
  quickActionIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
  },
  quickActionIconSecondary: {
    backgroundColor: "#FFF5F0",
  },
  quickActionText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  quickActionTextSecondary: {
    color: "#FF6B35",
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    width: "48%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#FF6B35",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  statContent: {
    flex: 1,
  },
  statValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#2C3E50",
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 14,
    color: "#7F8C8D",
    fontWeight: "500",
  },
  creditCard: {
    backgroundColor: "#34495E",
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 5,
  },
  creditHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  creditTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginLeft: 10,
  },
  creditContent: {
    marginBottom: 16,
  },
  creditAmount: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  creditLimit: {
    fontSize: 16,
    color: "#BDC3C7",
  },
  creditProgress: {
    height: 8,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 4,
    overflow: "hidden",
  },
  creditProgressBar: {
    height: "100%",
    backgroundColor: "#27AE60",
    borderRadius: 4,
  },
  chartContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2C3E50",
  },
  yearPickerContainer: {
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E9ECEF",
    minWidth: 90,
  },
  yearPicker: {
    height: 40,
    color: "#2C3E50",
  },
  toggleContainer: {
    flexDirection: "row",
    backgroundColor: "#F8F9FA",
    borderRadius: 12,
    padding: 4,
  },
  toggleButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
  },
  toggleButtonActive: {
    backgroundColor: "#FF6B35",
  },
  toggleButtonText: {
    fontSize: 14,
    color: "#7F8C8D",
    fontWeight: "600",
  },
  toggleButtonTextActive: {
    color: "#FFFFFF",
  },
  chartScrollView: {
    marginHorizontal: -5,
  },
  chartBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 160,
    paddingHorizontal: 5,
  },
  barContainer: {
    alignItems: "center",
    marginHorizontal: 10,
    minWidth: 35,
  },
  bar: {
    width: 28,
    borderRadius: 6,
    marginVertical: 8,
    minHeight: 6,
  },
  barLabel: {
    fontSize: 12,
    color: "#7F8C8D",
    marginTop: 8,
    fontWeight: "500",
  },
  barValue: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#2C3E50",
    marginBottom: 8,
  },
  lineChartContainer: {
    height: 160,
    position: "relative",
    paddingHorizontal: 10,
  },
  gridContainer: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  gridLine: {
    position: "absolute",
    left: 20,
    right: 20,
    height: 1,
    backgroundColor: "#F0F0F0",
  },
  svgContainer: {
    position: "absolute",
    top: 0,
    left: 0,
  },
  lineChartLabels: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 40,
  },
  lineChartLabelContainer: {
    position: "absolute",
    width: 50,
    alignItems: "center",
  },
  lineChartValue: {
    fontSize: 11,
    fontWeight: "bold",
    color: "#2C3E50",
    marginBottom: 4,
  },
  lineChartLabel: {
    fontSize: 11,
    color: "#7F8C8D",
  },
  cylinderTypesContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cylinderTypesScroll: {
    marginTop: 15,
  },
  cylinderTypeCard: {
    alignItems: "center",
    marginRight: 20,
    width: 90,
  },
  cylinderTypeIconContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: "#FF6B35",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 10,
    shadowColor: "#FF6B35",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  cylinderTypeSize: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginTop: 2,
  },
  cylinderTypeCount: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#2C3E50",
    marginBottom: 4,
  },
  cylinderTypeLabel: {
    fontSize: 12,
    color: "#7F8C8D",
    fontWeight: "500",
  },
  recentOrdersContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 15,
    color: "#2C3E50",
  },
  orderCard: {
    borderWidth: 2,
    borderColor: "#F8F9FA",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    backgroundColor: "#FAFBFC",
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  orderIdContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  orderIdText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#2C3E50",
    marginLeft: 6,
  },
  orderDateText: {
    fontSize: 14,
    color: "#7F8C8D",
  },
  orderDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderStatusBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  orderStatusText: {
    fontSize: 12,
    color: "#FFFFFF",
    fontWeight: "bold",
  },
  orderQuantityContainer: {
    alignItems: "flex-end",
  },
  orderQuantityText: {
    fontSize: 14,
    color: "#2C3E50",
    fontWeight: "600",
    marginBottom: 2,
  },
  emptyContainer: {
    alignItems: "center",
    padding: 40,
  },
  emptyText: {
    fontSize: 20,
    color: "#7F8C8D",
    fontWeight: "600",
    marginTop: 15,
    marginBottom: 5,
  },
  emptySubtext: {
    fontSize: 16,
    color: "#BDC3C7",
    marginBottom: 25,
  },
  newOrderButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FF6B35",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 25,
    shadowColor: "#FF6B35",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  newOrderButtonText: {
    color: "#FFFFFF",
    fontWeight: "bold",
    fontSize: 16,
    marginLeft: 8,
  },
})

export default UserDashboardScreen
