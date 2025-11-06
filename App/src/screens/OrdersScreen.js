import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { getAssignedOrders, queryKeys } from "../api/services";
import { useQuery } from "@tanstack/react-query";
import { AnimatedCard, PulseAnimation } from "../components/AnimatedCard";
import { useNotification } from "../components/NotificationManager";
import Toast from "react-native-toast-message";

const { width, height } = Dimensions.get("window");

const OrdersScreen = ({ navigation }) => {
  const notification = useNotification();

  const {
    data: orders = [],
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: [queryKeys.orders],
    queryFn: getAssignedOrders,
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Orders Error",
        text2: error?.message || "Failed to load orders",
      })
    },
  });

  const navigateToOrderDetails = (orderId) => {
    navigation.navigate("SingleOrder", { orderId });
    notification.info("Order Details", "Opening order details");
  };

  const getStatusColor = (status) => {
    switch (status) {
      case "assigned":
        return "#f59e0b";
      case "in-transit":
        return "#3b82f6";
      case "pickedUp":
        return "#8b5cf6";
      case "delivered":
        return "#22c55e";
      default:
        return "#6b7280";
    }
  };

  const renderOrderItem = ({ item, index }) => (
    <AnimatedCard delay={index * 80} style={styles.orderCard}>
      <TouchableOpacity
        onPress={() => navigateToOrderDetails(item._id)}
        activeOpacity={0.8}
      >
        <View style={styles.orderHeader}>
          <View style={styles.orderIdContainer}>
            <Text style={styles.orderId}>Order #{item._id.slice(-6)}</Text>
            <View
              style={[
                styles.statusBadge,
                { backgroundColor: getStatusColor(item.status) + "20" },
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  { color: getStatusColor(item.status) },
                ]}
              >
                {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
              </Text>
            </View>
          </View>
          <Text style={styles.orderDate}>
            {new Date(item.createdAt).toLocaleDateString()}
          </Text>
        </View>

        <View style={styles.customerInfo}>
          <View style={styles.infoRow}>
            <View style={styles.iconWrapper}>
              <Ionicons name="person-outline" size={14} color="#6366f1" />
            </View>
            <Text style={styles.infoText}>
              {item.consumer?.name || "Unknown Customer"}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <View style={styles.iconWrapper}>
              <Ionicons name="location-outline" size={14} color="#6366f1" />
            </View>
            <Text style={styles.infoText} numberOfLines={1}>
              {item.consumer.address || "No address provided"}
            </Text>
          </View>
        </View>

        <View style={styles.orderFooter}>
          <View style={styles.cylinderInfo}>
            <View style={styles.cylinderIconWrapper}>
              <Ionicons name="cube-outline" size={16} color="#6366f1" />
            </View>
            <Text style={styles.cylinderText}>
              {`Total: ${Object.values(item.quantity).reduce(
                (acc, val) => acc + val,
                0
              )} cylinder(s)`}
            </Text>
          </View>
          <View style={styles.viewDetails}>
            <Text style={styles.viewDetailsText}>View Details</Text>
            <Ionicons name="chevron-forward" size={14} color="#6366f1" />
          </View>
        </View>
      </TouchableOpacity>
    </AnimatedCard>
  );

  if (isLoading && !isRefetching) {
    return (
      <View style={styles.container}>
        <View style={styles.backgroundContainer}>
          <View style={[styles.floatingShape, styles.shape1]} />
          <View style={[styles.floatingShape, styles.shape2]} />
          <View style={[styles.floatingShape, styles.shape3]} />
        </View>
        <View style={styles.loadingContainer}>
          <PulseAnimation>
            <View style={styles.loadingCard}>
              <ActivityIndicator size="large" color="#6366f1" />
              <Text style={styles.loadingText}>Loading orders...</Text>
            </View>
          </PulseAnimation>
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["right", "left"]}>
      <View style={styles.backgroundContainer}>
        <View style={[styles.floatingShape, styles.shape1]} />
        <View style={[styles.floatingShape, styles.shape2]} />
        <View style={[styles.floatingShape, styles.shape3]} />
        <View style={[styles.floatingShape, styles.shape4]} />
      </View>

      <AnimatedCard delay={0} style={styles.header}>
        <View style={styles.headerContent}>
          <View style={styles.headerLine} />
          <Text style={styles.headerTitle}>Assigned Orders</Text>
          <Text style={styles.headerSubtitle}>Manage your delivery tasks</Text>
        </View>
      </AnimatedCard>

      {isError ? (
        <AnimatedCard delay={200} style={styles.errorContainer}>
          <View style={styles.errorCard}>
            <View style={styles.errorIconWrapper}>
              <Ionicons name="alert-circle-outline" size={28} color="#ef4444" />
            </View>
            <Text style={styles.errorTitle}>Something went wrong</Text>
            <Text style={styles.errorText}>
              {error?.message || "Failed to load orders. Pull down to refresh."}
            </Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => {
                refetch();
                notification.info("Retrying", "Refreshing orders...");
              }}
            >
              <Text style={styles.retryButtonText}>Try Again</Text>
            </TouchableOpacity>
          </View>
        </AnimatedCard>
      ) : orders.length === 0 ? (
        <AnimatedCard delay={200} style={styles.emptyContainer}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrapper}>
              <Ionicons name="list" size={48} color="#6366f1" />
            </View>
            <Text style={styles.emptyTitle}>No Orders Yet</Text>
            <Text style={styles.emptyText}>
              Your assigned orders will appear here
            </Text>
            <Text style={styles.emptySubText}>
              Pull down to refresh and check for new orders
            </Text>
          </View>
        </AnimatedCard>
      ) : (
        <FlatList
          data={orders}
          renderItem={renderOrderItem}
          keyExtractor={(item) => item._id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
                notification.info("Refreshing", "Updating orders...");
              }}
              colors={["#6366f1"]}
              tintColor="#6366f1"
              progressBackgroundColor="#fff"
            />
          }
        />
      )}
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
    opacity: 0.1,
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
  header: {
    paddingTop: 16,
    paddingBottom: 20,
    paddingHorizontal: 16,
    alignItems: "center",
  },
  headerContent: {
    alignItems: "center",
  },
  headerLine: {
    width: 48,
    height: 3,
    backgroundColor: "#6366f1",
    borderRadius: 2,
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#94a3b8",
    fontWeight: "500",
    letterSpacing: 0.3,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  orderCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    backdropFilter: "blur(20px)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 6,
    },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  orderHeader: {
    marginBottom: 12,
  },
  orderIdContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  orderId: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1e293b",
    letterSpacing: 0.3,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(99, 102, 241, 0.2)",
  },
  statusText: {
    fontSize: 10,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  orderDate: {
    fontSize: 12,
    color: "#64748b",
    fontWeight: "500",
  },
  customerInfo: {
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 6,
  },
  iconWrapper: {
    width: 28,
    height: 28,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  infoText: {
    fontSize: 13,
    color: "#475569",
    fontWeight: "500",
    flex: 1,
  },
  orderFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  cylinderInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  cylinderIconWrapper: {
    width: 32,
    height: 32,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  cylinderText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1e293b",
  },
  viewDetails: {
    flexDirection: "row",
    alignItems: "center",
  },
  viewDetailsText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6366f1",
    marginRight: 3,
    letterSpacing: 0.2,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  loadingCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16,
    padding: 32,
    alignItems: "center",
    backdropFilter: "blur(20px)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  loadingText: {
    fontSize: 14,
    color: "#475569",
    fontWeight: "600",
    marginTop: 12,
    letterSpacing: 0.3,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  errorCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16,
    padding: 28,
    alignItems: "center",
    backdropFilter: "blur(20px)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    width: "100%",
    maxWidth: 280,
  },
  errorIconWrapper: {
    width: 56,
    height: 56,
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 6,
    textAlign: "center",
  },
  errorText: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: "#6366f1",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.3,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 16,
  },
  emptyCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16,
    padding: 32,
    alignItems: "center",
    backdropFilter: "blur(20px)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
    width: "100%",
    maxWidth: 300,
  },
  emptyIconWrapper: {
    width: 64,
    height: 64,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 6,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 6,
    fontWeight: "500",
  },
  emptySubText: {
    fontSize: 12,
    color: "#94a3b8",
    textAlign: "center",
    lineHeight: 18,
  },
});

export default OrdersScreen;
