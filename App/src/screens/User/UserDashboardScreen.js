"use client"

import { useState } from "react"
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Image,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { useQuery,useQueryClient } from "@tanstack/react-query"
import { Ionicons } from "@expo/vector-icons"
import { queryKeys } from "../../api/services"
import api from "../../api/api"
import { useLanguage } from "../../context/LanguageContext"

// Simple bar chart component
const SimpleBarChart = ({ data, title }) => {
  const maxValue = Math.max(...data.values)

  return (
    <View style={styles.chartContainer}>
      <Text style={styles.chartTitle}>{title}</Text>
      <View style={styles.chartBars}>
        {data.values.map((value, index) => (
          <View key={index} style={styles.barContainer}>
            <View
              style={[
                styles.bar,
                {
                  height: value === 0 ? 20 : (value / maxValue) * 150,
                  backgroundColor: value === 0 ? "#e5e7eb" : "#3b82f6",
                },
              ]}
            />
            <Text style={styles.barLabel}>{data.labels[index]}</Text>
            <Text style={styles.barValue}>{value}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

const UserDashboardScreen = ({ navigation }) => {
  const [refreshing, setRefreshing] = useState(false)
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


  // Sample data for charts (replace with actual data from API)
  const weeklyData = {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    values: [2, 0, 1, 0, 3, 0, 1],
  }

  const monthlyData = {
    labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    values: [5, 8, 6, 9, 4, 7],
  }

  const onRefresh = async () => {
    setRefreshing(true)
    await refetch()
    setRefreshing(false)
  }

  

  if (isLoading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>{translations.loading}</Text>
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        {/* Welcome Section */}
        <View style={styles.welcomeSection}>
          <Image source={require("../../../assets/logo.png")} style={styles.smallLogo} />
          <View>
            <Text style={styles.welcomeText}>{translations.welcome}</Text>
            <Text style={styles.dateText}>{new Date().toLocaleDateString()}</Text>
          </View>
        </View>

        {/* Stats Cards */}
        <View style={styles.statsContainer}>
          <View style={styles.statCard}>
            <View style={styles.statIconContainer}>
              <Ionicons name="cube-outline" size={24} color="#3b82f6" />
            </View>
            <View>
              <Text style={styles.statValue}>
                {data?.totalCylindersOrdered ? 
                  Object.values(data.totalCylindersOrdered).reduce((sum, val) => sum + val, 0) : 0}
              </Text>
              <Text style={styles.statLabel}>{translations.totalCylinders}</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statIconContainer}>
              <Ionicons name="cart-outline" size={24} color="#3b82f6" />
            </View>
            <View>
              <Text style={styles.statValue}>{data?.totalOrders || 0}</Text>
              <Text style={styles.statLabel}>{translations.totalOrders}</Text>
            </View>
          </View>

        </View>
          <View style={[styles.statCard, {marginBottom: 10}]}>
            <View style={styles.statIconContainer}>
              <Ionicons name="cash-outline" size={24} color="#3b82f6" />
            </View>
            <View>
              <Text style={styles.statValue}>{data?.credit?.current || 0}/{data?.credit?.max || 0}</Text>
              <Text style={styles.statLabel}>Credits</Text>
            </View>
          </View>

        {/* Cylinder Types */}
        {data?.totalCylindersOrdered && Object.keys(data.totalCylindersOrdered).length > 0 && (
          <View style={styles.cylinderTypesContainer}>
            <Text style={styles.sectionTitle}>{translations.cylinderTypes}</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cylinderTypesScroll}>
              {Object.entries(data.totalCylindersOrdered).map(([type, count]) => (
                <View key={type} style={styles.cylinderTypeCard}>
                  <View style={styles.cylinderTypeIconContainer}>
                    <Text style={styles.cylinderTypeSize}>{type}Kg</Text>
                  </View>
                  <Text style={styles.cylinderTypeCount}>{count}</Text>
                  <Text style={styles.cylinderTypeLabel}>{translations.kg}</Text>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Weekly Usage Chart */}
        <SimpleBarChart data={weeklyData} title={translations.weeklyUsage} />

        {/* Monthly Usage Chart */}
        <SimpleBarChart data={monthlyData} title={translations.monthlyUsage} />

        {/* Recent Orders */}
        <View style={styles.recentOrdersContainer}>
          <Text style={styles.sectionTitle}>{translations.recentOrders}</Text>

          {data?.recentOrders?.length > 0 ? (
            data.recentOrders.map((order) => (
              <TouchableOpacity
                key={order._id}
                style={styles.orderCard}
                onPress={() => navigation.navigate("Orders")}
              >
                <View style={styles.orderHeader}>
                  <Text style={styles.orderIdText}>
                    {translations.orderId}: {order._id.slice(-6)}
                  </Text>
                  <Text style={styles.orderDateText}>{new Date(order.createdAt).toLocaleDateString()}</Text>
                </View>
                <View style={styles.orderDetails}>
                  <View style={styles.orderStatusBadge}>
                    <Text style={styles.orderStatusText}>{order.status || translations.pending}</Text>
                  </View>
                  <View>
                    {order.originQuantity && Object.entries(order.originQuantity).map(([type, qty]) => (
                      qty > 0 ? (
                        <Text key={type} style={styles.orderQuantityText}>
                          {type}kg: {qty}
                        </Text>
                      ) : null
                    ))}
                  </View>
                </View>
              </TouchableOpacity>
            ))
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="cart-outline" size={50} color="#d1d5db" />
              <Text style={styles.emptyText}>{translations.noOrders}</Text>
              <TouchableOpacity style={styles.newOrderButton} onPress={() => navigation.navigate("Orders")}>
                <Text style={styles.newOrderButtonText}>{translations.placeOrder}</Text>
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
    backgroundColor: "#f5f5f5",
  },
  scrollContent: {
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
  },
  welcomeSection: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  smallLogo: {
    width: 40,
    height: 40,
    marginRight: 10,
  },
  welcomeText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  dateText: {
    fontSize: 14,
    color: "#666",
  },
  statsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  statCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 10,
    padding: 15,
    width: "48%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  statIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#e6f0ff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  statValue: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  statLabel: {
    fontSize: 14,
    color: "#666",
  },
  chartContainer: {
    backgroundColor: "white",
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
    marginBottom: 15,
    color: "#333",
  },
  chartBars: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    height: 180,
  },
  barContainer: {
    alignItems: "center",
    flex: 1,
  },
  bar: {
    width: 20,
    borderRadius: 5,
    marginBottom: 5,
  },
  barLabel: {
    fontSize: 12,
    color: "#666",
  },
  barValue: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#333",
  },
  recentOrdersContainer: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    marginBottom: 15,
    color: "#333",
  },
  orderCard: {
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    padding: 12,
    marginBottom: 10,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  orderIdText: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#333",
  },
  orderDateText: {
    fontSize: 12,
    color: "#666",
  },
  orderStatusBadge: {
    backgroundColor: "#e6f0ff",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  orderStatusText: {
    fontSize: 12,
    color: "#3b82f6",
    fontWeight: "500",
  },
  orderQuantityText: {
    fontSize: 14,
    color: "#333",
  },
  emptyContainer: {
    alignItems: "center",
    padding: 20,
  },
  emptyText: {
    fontSize: 16,
    color: "#666",
    marginVertical: 10,
  },
  newOrderButton: {
    backgroundColor: "#3b82f6",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
    marginTop: 10,
  },
  newOrderButtonText: {
    color: "white",
    fontWeight: "bold",
  },
  cylinderTypesContainer: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 15,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cylinderTypesScroll: {
    marginTop: 10,
  },
  cylinderTypeCard: {
    alignItems: "center",
    marginRight: 15,
    width: 70,
  },
  cylinderTypeIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#e6f0ff",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 5,
  },
  cylinderTypeSize: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#3b82f6",
  },
  cylinderTypeCount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  cylinderTypeLabel: {
    fontSize: 12,
    color: "#666",
  },
  orderDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
})

export default UserDashboardScreen
