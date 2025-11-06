import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Dimensions,
  Platform,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { getOrderHistory, queryKeys } from "../api/services";
import { useQuery } from "@tanstack/react-query";
import { AnimatedCard, PulseAnimation } from "../components/AnimatedCard";
import { useNotification } from "../components/NotificationManager";
import Toast from "react-native-toast-message";
const { width, height } = Dimensions.get("window");

const OrderHistoryScreen = ({ navigation }) => {
  const notification = useNotification();

  const {
    data: orders = [],
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: [queryKeys.orderHistory],
    queryFn: getOrderHistory,
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Order History Error",
        text2: error?.message || "Failed to load order history",
      })
    },
  });

  const navigateToOrderDetails = (orderId) => {
    navigation.navigate("SingleOrder", { orderId });
    notification.info("Order Details", "Opening order details");
  };

  const groupOrdersByDate = () => {
    const grouped = {};

    orders.forEach((order) => {
      const date = new Date(order.createdAt).toLocaleDateString();
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(order);
    });

    return Object.keys(grouped).map((date) => ({
      date,
      data: grouped[date],
    }));
  };

  const renderOrderItem = ({ item, index }) => (
    <AnimatedCard delay={index * 50} style={styles.orderCard}>
      <TouchableOpacity
        onPress={() => navigateToOrderDetails(item._id)}
        activeOpacity={0.8}
      >
        <View style={styles.orderHeader}>
          <View style={styles.orderIdContainer}>
            <Text style={styles.orderId}>Order #{item._id.slice(-6)}</Text>
          </View>
          <View style={styles.paymentBadge}>
            <Text style={styles.paymentBadgeText}>
              {item.paymentMethod ? item.paymentMethod.toUpperCase() : "CASH"}
            </Text>
          </View>
        </View>

        <View style={styles.customerInfo}>
          <View style={styles.infoRow}>
            <View style={styles.iconWrapper}>
              <Ionicons name="person-outline" size={16} color="#6366f1" />
            </View>
            <Text style={styles.infoText}>
              {item.consumer?.name || "Unknown Customer"}
            </Text>
          </View>
          <View style={styles.infoRow}>
            <View style={styles.iconWrapper}>
              <Ionicons name="location-outline" size={16} color="#6366f1" />
            </View>
            <Text style={styles.infoText} numberOfLines={1}>
              {item.address || "No address provided"}
            </Text>
          </View>
        </View>

        <View style={styles.orderFooter}>
          <View style={styles.cylinderInfo}>
            <View style={styles.cylinderIcon}>
              <Ionicons name="cube-outline" size={18} color="#22c55e" />
            </View>
            <Text style={styles.cylinderText}>
              {Object.values(item.originQuantity).reduce(
                (sum, qty) => sum + qty,
                0
              )}{" "}
              cylinder(s)
            </Text>
          </View>

          <View style={styles.completedInfo}>
            <Ionicons name="checkmark-circle" size={16} color="#22c55e" />
            <Text style={styles.completedText}>Completed</Text>
          </View>
        </View>
      </TouchableOpacity>
    </AnimatedCard>
  );

  const renderDateSection = ({ item, index }) => (
    <AnimatedCard delay={index * 100} style={styles.dateSection}>
      <View style={styles.dateSectionHeader}>
        <View style={styles.dateLine} />
        <Text style={styles.dateSectionTitle}>{item.date}</Text>
        <View style={styles.dateLine} />
      </View>
      {item.data.map((order, orderIndex) => (
        <View key={order._id}>
          {renderOrderItem({ item: order, index: orderIndex })}
        </View>
      ))}
    </AnimatedCard>
  );

  if (isLoading && !isRefetching) {
    return (
      <SafeAreaView style={styles.container} edges={["right", "left"]}>
        <View style={styles.backgroundContainer}>
          <View style={[styles.floatingShape, styles.shape1]} />
          <View style={[styles.floatingShape, styles.shape2]} />
          <View style={[styles.floatingShape, styles.shape3]} />
          <View style={[styles.floatingShape, styles.shape4]} />
        </View>
        <View style={styles.loadingContainer}>
          <PulseAnimation>
            <View style={styles.loadingCard}>
              <ActivityIndicator size="large" color="#6366f1" />
              <Text style={styles.loadingText}>Loading order history...</Text>
            </View>
          </PulseAnimation>
        </View>
      </SafeAreaView>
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
          <Text style={styles.headerTitle}>Order History</Text>
          <Text style={styles.headerSubtitle}>Your delivery timeline</Text>
        </View>
      </AnimatedCard>

      {isError ? (
        <AnimatedCard delay={200} style={styles.errorContainer}>
          <View style={styles.errorCard}>
            <View style={styles.errorIconWrapper}>
              <Ionicons name="alert-circle-outline" size={32} color="#ef4444" />
            </View>
            <Text style={styles.errorTitle}>Something went wrong</Text>
            <Text style={styles.errorText}>
              {error?.message ||
                "Failed to load order history. Pull down to refresh."}
            </Text>
          </View>
        </AnimatedCard>
      ) : orders.length === 0 ? (
        <AnimatedCard delay={200} style={styles.emptyContainer}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconWrapper}>
              <Ionicons name="time" size={64} color="#6366f1" />
            </View>
            <Text style={styles.emptyTitle}>No delivery history yet</Text>
            <Text style={styles.emptyText}>
              Completed deliveries will appear here
            </Text>
          </View>
        </AnimatedCard>
      ) : (
        <FlatList
          data={groupOrdersByDate()}
          renderItem={renderDateSection}
          keyExtractor={(item) => item.date}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
                notification.info("Refreshing", "Updating order history...");
              }}
              colors={["#6366f1"]}
              tintColor="#6366f1"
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
    paddingTop: 20,
    paddingHorizontal: 20,
    paddingBottom: 30,
    alignItems: "center",
  },
  headerContent: {
    alignItems: "center",
  },
  headerLine: {
    width: 60,
    height: 4,
    backgroundColor: "#6366f1",
    borderRadius: 2,
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 6,
    fontFamily: Platform.select({
      ios: "Avenir-Heavy",
      android: "sans-serif-medium",
    }),
  },
  headerSubtitle: {
    fontSize: 16,
    color: "#94a3b8",
    fontWeight: "500",
    letterSpacing: 0.5,
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  dateSection: {
    marginBottom: 24,
  },
  dateSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  dateLine: {
    flex: 1,
    height: 1,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  dateSectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
    marginHorizontal: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    borderRadius: 12,
    letterSpacing: 0.5,
  },
  orderCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 20,
    marginBottom: 12,
    backdropFilter: "blur(20px)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  orderIdContainer: {
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  orderId: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6366f1",
    letterSpacing: 0.5,
  },
  paymentBadge: {
    backgroundColor: "#22c55e",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  paymentBadgeText: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  customerInfo: {
    marginBottom: 16,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 8,
  },
  iconWrapper: {
    width: 32,
    height: 32,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  infoText: {
    fontSize: 15,
    color: "#1e293b",
    fontWeight: "500",
    flex: 1,
  },
  orderFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
  },
  cylinderInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  cylinderIcon: {
    width: 32,
    height: 32,
    backgroundColor: "rgba(34, 197, 94, 0.1)",
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  cylinderText: {
    fontSize: 14,
    color: "#22c55e",
    fontWeight: "600",
  },
  completedInfo: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(34, 197, 94, 0.1)",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  completedText: {
    fontSize: 12,
    color: "#22c55e",
    fontWeight: "600",
    marginLeft: 4,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  loadingCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 32,
    alignItems: "center",
    backdropFilter: "blur(20px)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  loadingText: {
    fontSize: 16,
    color: "#1e293b",
    fontWeight: "500",
    marginTop: 16,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  errorCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 32,
    alignItems: "center",
    backdropFilter: "blur(20px)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  errorIconWrapper: {
    width: 64,
    height: 64,
    backgroundColor: "rgba(239, 68, 68, 0.1)",
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 8,
    textAlign: "center",
  },
  errorText: {
    fontSize: 15,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 22,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  emptyCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 32,
    alignItems: "center",
    backdropFilter: "blur(20px)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  emptyIconWrapper: {
    width: 80,
    height: 80,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 8,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 15,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 22,
  },
});

export default OrderHistoryScreen;
