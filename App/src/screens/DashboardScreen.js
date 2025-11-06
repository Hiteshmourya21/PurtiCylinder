"use client";

import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Dimensions,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { LineChart } from "react-native-chart-kit";
import { useAuth } from "../context/AuthContext";
import { getCustomerData, getDashboardData, queryKeys } from "../api/services";
import { useQuery } from "@tanstack/react-query";
import { rgba } from "polished";
import { AnimatedCard, PulseAnimation } from "../components/AnimatedCard";
import { useNotification } from "../components/NotificationManager";
import { useEffect } from "react";

import Toast from "react-native-toast-message";

const { width, height } = Dimensions.get("window");

const DashboardScreen = ({ navigation }) => {
  const { user } = useAuth();
  const notification = useNotification();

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
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Dashboard Error",
        text2: error?.message || "Failed to load dashboard data",
      })
    },
  });

  const { data: customerData = [], isLoading: customerLoading } = useQuery({
  queryKey: [queryKeys.customer], // ✅ fixed key name
  queryFn: getCustomerData,
  onError: (error) => {
    Toast.show({
      type: "error",
      text1: "Customer Error",
      text2: error?.message || "Failed to load customer data",
    })
  },
});


  useEffect(() => {
    if (dashboardData && !isLoading) {
      Toast.show({
        type: "success",
        text1: "Dashboard Loaded",
        text2: "Dashboard data loaded successfully",
      })
    }
  }, [dashboardData, isLoading]);

  const formatDate = () => {
    const options = {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    };
    return new Date().toLocaleDateString(undefined, options);
  };

  if (isLoading || customerLoading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.backgroundContainer}>
          <View style={[styles.floatingShape, styles.shape1]} />
          <View style={[styles.floatingShape, styles.shape2]} />
        </View>
        <PulseAnimation>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#6366f1" />
            <Text style={styles.loadingText}>Loading dashboard...</Text>
          </View>
        </PulseAnimation>
      </View>
    );
  }

  const handleCustomerPress = (customerId) => {
    navigation.navigate("CustomerDetail", { customerId });
  };

  const defaultChartData = {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    data: [5, 8, 6, 9, 7, 10, 4],
  };

  const chartData = {
    labels: dashboardData?.weeklyDeliveries?.labels || defaultChartData.labels,
    datasets: [
      {
        data: dashboardData?.weeklyDeliveries?.data || defaultChartData.data,
        color: (opacity = 1) => rgba(99, 102, 241, opacity),
        strokeWidth: 3,
      },
    ],
    legend: ["Deliveries"],
  };

  return (
    <SafeAreaView style={styles.container} edges={["right", "left"]}>
      <View style={styles.backgroundContainer}>
        <View style={[styles.floatingShape, styles.shape1]} />
        <View style={[styles.floatingShape, styles.shape2]} />
        <View style={[styles.floatingShape, styles.shape3]} />
        <View style={[styles.floatingShape, styles.shape4]} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              refetch();
              notification.info("Refreshing", "Updating dashboard data...");
            }}
            colors={["#6366f1"]}
            tintColor="#6366f1"
            progressBackgroundColor="#fff"
          />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header Section */}
        <AnimatedCard delay={0} style={styles.header}>
          <View style={styles.headerContent}>
            <Text style={styles.welcomeText}>Welcome back,</Text>
            <Text style={styles.userName}>
              {user?.name || "Delivery Agent"}
            </Text>
            <Text style={styles.date}>{formatDate()}</Text>
          </View>
          <View style={styles.avatarContainer}>
            <PulseAnimation>
              <Text style={styles.avatarText}>
                {user?.name ? user.name.charAt(0).toUpperCase() : "D"}
              </Text>
            </PulseAnimation>
          </View>
        </AnimatedCard>

        {isError ? (
          <AnimatedCard delay={200} style={styles.errorContainer}>
            <View style={styles.errorIconContainer}>
              <Ionicons name="alert-circle-outline" size={20} color="#ef4444" />
            </View>
            <Text style={styles.errorText}>
              {error?.message ||
                "Failed to load dashboard data. Pull down to refresh."}
            </Text>
          </AnimatedCard>
        ) : (
          <>
            {/* Stats Cards */}
            <View style={styles.statsContainer}>
              <AnimatedCard delay={100} style={styles.statCard}>
                <View
                  style={[
                    styles.iconContainer,
                    { backgroundColor: "rgba(99, 102, 241, 0.1)" },
                  ]}
                >
                  <Ionicons name="list" size={18} color="#6366f1" />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>
                    {dashboardData?.todayAssigned || 0}
                  </Text>
                  <Text style={styles.statLabel}>Today's Orders</Text>
                </View>
              </AnimatedCard>

              <AnimatedCard delay={150} style={styles.statCard}>
                <View
                  style={[
                    styles.iconContainer,
                    { backgroundColor: "rgba(16, 185, 129, 0.1)" },
                  ]}
                >
                  <Ionicons name="cube" size={18} color="#10b981" />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>
                    {dashboardData?.todayCylinders || 0}
                  </Text>
                  <Text style={styles.statLabel}>Cylinders Today</Text>
                </View>
              </AnimatedCard>

              <AnimatedCard delay={200} style={styles.statCard}>
                <View
                  style={[
                    styles.iconContainer,
                    { backgroundColor: "rgba(34, 197, 94, 0.1)" },
                  ]}
                >
                  <Ionicons name="checkmark-circle" size={18} color="#22c55e" />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>
                    {dashboardData?.todayCompleted || 0}
                  </Text>
                  <Text style={styles.statLabel}>Completed</Text>
                </View>
              </AnimatedCard>

              <AnimatedCard delay={250} style={styles.statCard}>
                <View
                  style={[
                    styles.iconContainer,
                    { backgroundColor: "rgba(245, 158, 11, 0.1)" },
                  ]}
                >
                  <Ionicons name="cart" size={18} color="#f59e0b" />
                </View>
                <View style={styles.statContent}>
                  <Text style={styles.statValue}>
                    {dashboardData?.totalOrders || 0}
                  </Text>
                  <Text style={styles.statLabel}>Total Orders</Text>
                </View>
              </AnimatedCard>
            </View>

            {/* Chart Container */}
            <AnimatedCard delay={300} style={styles.chartContainer}>
              <View style={styles.chartHeader}>
                <Text style={styles.chartTitle}>Weekly Delivery Trend</Text>
                <View style={styles.chartIcon}>
                  <Ionicons name="trending-up" size={16} color="#6366f1" />
                </View>
              </View>

              {dashboardData?.weeklyDeliveries?.data?.length ? (
                <LineChart
                  data={chartData}
                  width={width - 72}
                  height={180}
                  chartConfig={{
                    backgroundColor: "transparent",
                    backgroundGradientFrom: "rgba(99, 102, 241, 0.05)",
                    backgroundGradientTo: "rgba(99, 102, 241, 0.1)",
                    decimalPlaces: 0,
                    color: (opacity = 1) => rgba(99, 102, 241, opacity),
                    labelColor: (opacity = 1) =>
                      rgba(30, 41, 59, opacity * 0.8),
                    style: {
                      borderRadius: 12,
                    },
                    propsForDots: {
                      r: "6",
                      strokeWidth: "2",
                      stroke: "#6366f1",
                      fill: "#fff",
                    },
                    propsForBackgroundLines: {
                      strokeDasharray: "3,3",
                      stroke: "rgba(99, 102, 241, 0.2)",
                    },
                  }}
                  bezier
                  style={styles.chart}
                  withHorizontalLabels={true}
                  withVerticalLabels={true}
                  withInnerLines={true}
                  withOuterLines={false}
                />
              ) : (
                <View style={styles.noDataContainer}>
                  <Ionicons
                    name="bar-chart-outline"
                    size={32}
                    color="#cbd5e1"
                  />
                  <Text style={styles.noDataText}>No chart data available</Text>
                </View>
              )}
            </AnimatedCard>

            {/* Quick Actions */}
            <AnimatedCard delay={400} style={styles.quickActionsContainer}>
              <Text style={styles.sectionTitle}>Quick Actions</Text>
              <View style={styles.quickActions}>
                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => {
                    navigation.navigate("Orders");
                    notification.info("Navigation", "Opening orders screen");
                  }}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.actionIcon,
                      { backgroundColor: "rgba(99, 102, 241, 0.1)" },
                    ]}
                  >
                    <Ionicons name="list" size={18} color="#6366f1" />
                  </View>
                  <Text style={styles.actionText}>View Orders</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => {
                    navigation.navigate("Profile");
                    notification.info("Navigation", "Opening profile screen");
                  }}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.actionIcon,
                      { backgroundColor: "rgba(139, 92, 246, 0.1)" },
                    ]}
                  >
                    <Ionicons name="cube" size={18} color="#8b5cf6" />
                  </View>
                  <Text style={styles.actionText}>Update Inventory</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.actionButton}
                  onPress={() => {
                    navigation.navigate("History");
                    notification.info("Navigation", "Opening history screen");
                  }}
                  activeOpacity={0.8}
                >
                  <View
                    style={[
                      styles.actionIcon,
                      { backgroundColor: "rgba(16, 185, 129, 0.1)" },
                    ]}
                  >
                    <Ionicons name="time" size={18} color="#10b981" />
                  </View>
                  <Text style={styles.actionText}>View History</Text>
                </TouchableOpacity>
              </View>
            </AnimatedCard>
          </>
        )}

        {/* Customers Section */}
        <AnimatedCard delay={500} style={styles.customersContainer}>
          <View style={styles.customersHeader}>
            <Text style={styles.sectionTitle}>All Customers</Text>
            <View style={styles.customersBadge}>
              <Text style={styles.customersBadgeText}>
                {customerData.length}
              </Text>
            </View>
          </View>

          {customerData.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="people-outline" size={32} color="#cbd5e1" />
              <Text style={styles.emptyText}>No customers found</Text>
            </View>
          ) : (
            <View style={styles.tableContainer}>
              <View style={styles.tableHeader}>
                <Text
                  style={[
                    styles.tableCell,
                    styles.tableHeaderCell,
                    styles.nameCell,
                  ]}
                >
                  Name
                </Text>
                <Text
                  style={[
                    styles.tableCell,
                    styles.tableHeaderCell,
                    styles.emailCell,
                  ]}
                >
                  Email
                </Text>
                <Text
                  style={[
                    styles.tableCell,
                    styles.tableHeaderCell,
                    styles.phoneCell,
                  ]}
                >
                  Phone
                </Text>
              </View>

              <FlatList
                data={customerData}
                keyExtractor={(item) => item._id}
                renderItem={({ item, index }) => (
                  <AnimatedCard delay={600 + index * 30}>
                    <TouchableOpacity
                      style={styles.tableRow}
                      onPress={() => {
                        handleCustomerPress(item._id);
                        notification.info(
                          "Customer",
                          `Opening ${item.name}'s details`
                        );
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.tableCell, styles.nameCell]}>
                        {item.name}
                      </Text>
                      <Text
                        style={[styles.tableCell, styles.emailCell]}
                        numberOfLines={1}
                      >
                        {item.email}
                      </Text>
                      <Text style={[styles.tableCell, styles.phoneCell]}>
                        {item.phone}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color="#6366f1"
                        style={styles.rowArrow}
                      />
                    </TouchableOpacity>
                  </AnimatedCard>
                )}
                scrollEnabled={false}
              />
            </View>
          )}
        </AnimatedCard>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0f172a",
  },
  backgroundContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
  },
  floatingShape: {
    position: "absolute",
    borderRadius: 100,
    opacity: 0.05,
  },
  shape1: {
    width: 200,
    height: 200,
    backgroundColor: "#6366f1",
    top: -50,
    right: -50,
  },
  shape2: {
    width: 150,
    height: 150,
    backgroundColor: "#8b5cf6",
    bottom: 100,
    left: -30,
  },
  shape3: {
    width: 100,
    height: 100,
    backgroundColor: "#06b6d4",
    top: height * 0.3,
    right: 50,
  },
  shape4: {
    width: 80,
    height: 80,
    backgroundColor: "#10b981",
    bottom: height * 0.4,
    right: -20,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0f172a",
  },
  loadingCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 24,
    paddingTop: 16,
  },
  headerContent: {
    flex: 1,
  },
  welcomeText: {
    fontSize: 14,
    color: "#94a3b8",
    fontWeight: "500",
  },
  userName: {
    fontSize: 22,
    fontWeight: "800",
    color: "#fff",
    marginVertical: 2,
    fontFamily: Platform.select({
      ios: "Avenir-Black",
      android: "sans-serif-medium",
    }),
    letterSpacing: -0.5,
  },
  date: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: "500",
  },
  avatarContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#6366f1",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#6366f1",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 6,
  },
  avatarText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
  },
  errorContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    borderColor: "rgba(239, 68, 68, 0.3)",
    borderWidth: 1,
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  errorIconContainer: {
    marginRight: 10,
  },
  errorText: {
    color: "#ef4444",
    flex: 1,
    fontSize: 13,
    fontWeight: "500",
  },
  statsContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  statCard: {
    width: "48%",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    flexDirection: "row",
    alignItems: "center",
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  statContent: {
    flex: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#1e293b",
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    color: "#64748b",
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  chartContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 16,
    marginBottom: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1e293b",
    letterSpacing: 0.3,
  },
  chartIcon: {
    width: 28,
    height: 28,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  chart: {
    marginVertical: 6,
    borderRadius: 12,
  },
  noDataContainer: {
    alignItems: "center",
    paddingVertical: 32,
  },
  noDataText: {
    color: "#94a3b8",
    fontSize: 14,
    fontWeight: "500",
    marginTop: 8,
  },
  quickActionsContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 16,
    color: "#fff",
    letterSpacing: 0.3,
  },
  quickActions: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  actionButton: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16,
    padding: 16,
    alignItems: "center",
    width: "31%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  actionText: {
    fontSize: 10,
    color: "#1e293b",
    textAlign: "center",
    fontWeight: "600",
    letterSpacing: 0.2,
  },
  customersContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  customersHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  customersBadge: {
    backgroundColor: "#6366f1",
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  customersBadgeText: {
    color: "#fff",
    fontSize: 10,
    fontWeight: "700",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 32,
  },
  emptyText: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: 14,
    fontWeight: "500",
    marginTop: 8,
  },
  tableContainer: {
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#f8fafc",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  tableHeaderCell: {
    fontWeight: "700",
    color: "#374151",
    fontSize: 12,
    letterSpacing: 0.3,
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderColor: "#f1f5f9",
    paddingVertical: 12,
    paddingHorizontal: 12,
    backgroundColor: "#fff",
    alignItems: "center",
  },
  tableCell: {
    fontSize: 12,
    color: "#1e293b",
  },
  nameCell: {
    flex: 2,
    fontWeight: "600",
  },
  emailCell: {
    flex: 3,
    color: "#64748b",
    fontWeight: "500",
  },
  phoneCell: {
    flex: 2,
    color: "#64748b",
    fontWeight: "500",
  },
  rowArrow: {
    marginLeft: 6,
  },
});

export default DashboardScreen;
