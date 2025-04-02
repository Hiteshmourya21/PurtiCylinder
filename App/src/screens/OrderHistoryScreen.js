"use client";

import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { getOrderHistory } from "../api/services";

const OrderHistoryScreen = ({ navigation }) => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);

  const fetchOrderHistory = async () => {
    try {
      setError(null);
      const response = await getOrderHistory();
      setOrders(response.data);
    } catch (error) {
      console.error("Error fetching order history:", error);
      setError("Failed to load order history. Pull down to refresh.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOrderHistory();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchOrderHistory();
  };

  const navigateToOrderDetails = (orderId) => {
    navigation.navigate("SingleOrder", { orderId });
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

  const renderOrderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.orderCard}
      onPress={() => navigateToOrderDetails(item._id)}
    >
      <View style={styles.orderHeader}>
        <Text style={styles.orderId}>Order #{item._id.slice(-6)}</Text>
        <View style={styles.paymentBadge}>
          <Text style={styles.paymentBadgeText}>
            {item.paymentMethod ? item.paymentMethod.toUpperCase() : "CASH"}
          </Text>
        </View>
      </View>

      <View style={styles.customerInfo}>
        <View style={styles.infoRow}>
          <Ionicons name="person-outline" size={16} color="#666" />
          <Text style={styles.infoText}>
            {item.consumer?.name || "Unknown Customer"}
          </Text>
        </View>
        <View style={styles.infoRow}>
          <Ionicons name="location-outline" size={16} color="#666" />
          <Text style={styles.infoText} numberOfLines={1}>
            {item.address || "No address provided"}
          </Text>
        </View>
      </View>

      <View style={styles.orderFooter}>
        <View style={styles.cylinderInfo}>
          <Ionicons name="cube-outline" size={18} color="#22c55e" />
          <Text style={styles.cylinderText}>{item.quantity} cylinder(s)</Text>
        </View>
        <View style={styles.completedInfo}>
          <Ionicons name="checkmark-circle" size={16} color="#22c55e" />
          <Text style={styles.completedText}>Completed</Text>
        </View>
      </View>
    </TouchableOpacity>
  );

  const renderDateSection = ({ item }) => (
    <View style={styles.dateSection}>
      <Text style={styles.dateSectionTitle}>{item.date}</Text>
      {item.data.map((order) => (
        <View key={order._id}>{renderOrderItem({ item: order })}</View>
      ))}
    </View>
  );

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading order history...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["right", "left"]}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Order History</Text>
      </View>

      {error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={24} color="#ef4444" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : orders.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="time" size={50} color="#d1d5db" />
          <Text style={styles.emptyText}>No delivery history yet</Text>
          <Text style={styles.emptySubText}>
            Completed deliveries will appear here
          </Text>
        </View>
      ) : (
        <FlatList
          data={groupOrdersByDate()}
          renderItem={renderDateSection}
          keyExtractor={(item) => item.date}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={["#3b82f6"]}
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
    backgroundColor: "#f5f5f5",
  },
  header: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
    backgroundColor: "#fff",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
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
  errorContainer: {
    margin: 20,
    padding: 15,
    backgroundColor: "#fee2e2",
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  errorText: {
    marginLeft: 10,
    color: "#b91c1c",
    flex: 1,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#6b7280",
    marginTop: 15,
  },
  emptySubText: {
    fontSize: 14,
    color: "#9ca3af",
    marginTop: 5,
  },
  listContent: {
    padding: 15,
  },
  dateSection: {
    marginBottom: 20,
  },
  dateSectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#4b5563",
    marginBottom: 10,
    paddingHorizontal: 5,
  },
  orderCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    marginBottom: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  orderId: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
  },
  paymentBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#f3f4f6",
  },
  paymentBadgeText: {
    fontSize: 12,
    fontWeight: "500",
    color: "#4b5563",
  },
  customerInfo: {
    marginBottom: 15,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5,
  },
  infoText: {
    marginLeft: 8,
    fontSize: 14,
    color: "#4b5563",
    flex: 1,
  },
  orderFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    paddingTop: 10,
  },
  cylinderInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  cylinderText: {
    marginLeft: 5,
    fontSize: 14,
    fontWeight: "500",
    color: "#22c55e",
  },
  completedInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  completedText: {
    marginLeft: 5,
    fontSize: 14,
    fontWeight: "500",
    color: "#22c55e",
  },
});

export default OrderHistoryScreen;
