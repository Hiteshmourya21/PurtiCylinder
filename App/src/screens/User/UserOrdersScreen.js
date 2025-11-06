"use client"

import React, { useState } from "react"
import {
  Modal,
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  Alert,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "../../api/services"
import api from "../../api/api"
import { useLanguage } from "../../context/LanguageContext"
import Toast from "react-native-toast-message"

const UserOrdersScreen = ({ navigation }) => {
  const [cylinderQuantities, setCylinderQuantities] = useState({})
  const { translations } = useLanguage()
  const queryClient = useQueryClient()

  const [modalVisible, setModalVisible] = useState(false)
  const [orderQuantities, setOrderQuantities] = useState({})

  // Fetch orders
  const {
    data: orders,
    isLoading: ordersLoading,
    refetch: refetchOrders,
  } = useQuery({
    queryKey: [queryKeys.orders],
    queryFn: async () => {
      const response = await api.get("/users/orders")
      return response.data
    },
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Orders Error",
        text2: error?.message || "Failed to load orders",
      })
    },
  })

  // Fetch profile to get agency cylinder types
  const { data: profile, isLoading: profileLoading } = useQuery({
    queryKey: [queryKeys.profile],
    queryFn: async () => {
      const response = await api.get("/users/profile")
      return response.data
    },
    onSuccess: (data) => {
      if (data?.types) {
        // Initialize cylinder quantities
        const initialQuantities = {}
        data.types.forEach((type) => {
          initialQuantities[type] = 0
        })
        setCylinderQuantities(initialQuantities)
      }
    },
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Profile Error",
        text2: error?.message || "Failed to load profile",
      })
    },
  })

  // Place order mutation
  const placeMutation = useMutation({
    mutationFn: async (orderData) => {
      const response = await api.post("/users/order", orderData)
      return response.data
    },
    onSuccess: () => {
      // Reset quantities
      const resetQuantities = {}
      profile?.types.forEach((type) => {
        resetQuantities[type] = 0
      })
      setCylinderQuantities(resetQuantities)

      // Invalidate queries to refresh data
      queryClient.invalidateQueries({ queryKey: [queryKeys.orders] })
      queryClient.invalidateQueries({ queryKey: [queryKeys.dashboard] })

      // Show success message
      Alert.alert("Success! 🎉", "Your cylinder order has been placed successfully!", [{ text: "OK" }])
    },
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Order Error",
        text2: error?.message || "Failed to place order",
      })
    },
  })

  const handleQuantityChange = (type, value) => {
    setCylinderQuantities((prev) => ({
      ...prev,
      [type]: Math.max(0, value),
    }))
  }

  const handlePlaceOrder = () => {
    const totalQuantity = Object.values(cylinderQuantities).reduce((sum, qty) => sum + qty, 0)

    if (totalQuantity <= 0) {
      Toast.show({
        type: "error",
        text1: "No Cylinders Selected",
        text2: "Please select at least one cylinder to place the order",
      })
      return
    }

    const filtered = Object.fromEntries(Object.entries(cylinderQuantities).filter(([_, qty]) => qty > 0))
    setOrderQuantities(filtered)
    setModalVisible(true)
  }

  const calculateTotal = () => {
    return Object.entries(orderQuantities).reduce((total, [type, qty]) => {
      return total + qty * (profile?.price[type] || 0)
    }, 0)
  }

  const renderOrderItem = ({ item }) => (
    <TouchableOpacity style={styles.orderItem}>
      <View style={styles.orderHeader}>
        <View style={styles.orderIdContainer}>
          <Ionicons name="receipt" size={16} color="#FF6B35" />
          <Text style={styles.orderId}>#{item._id.slice(-6)}</Text>
        </View>
        <Text style={styles.orderDate}>{new Date(item.createdAt).toLocaleDateString()}</Text>
      </View>
      <View style={styles.orderDetails}>
        <View style={styles.statusContainer}>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor:
                  item.status === "delivered" ? "#27AE60" : item.status === "cancelled" ? "#E74C3C" : "#F39C12",
              },
            ]}
          />
          <Text style={styles.statusText}>
            {item.status === "delivered" ? "✅ Delivered" : item.status === "cancelled" ? "❌ Cancelled" : "⏳ Pending"}
          </Text>
        </View>
        <View style={styles.cylindersList}>
          {item.originQuantity &&
            Object.entries(item.originQuantity)?.map(([type, qty]) =>
              qty > 0 ? (
                <View key={type} style={styles.cylinderItemContainer}>
                  <Ionicons name="flame" size={14} color="#FF6B35" />
                  <Text style={styles.cylinderItem}>
                    {qty}x {type}kg
                  </Text>
                </View>
              ) : null,
            )}
        </View>
      </View>
    </TouchableOpacity>
  )

  const isLoading = ordersLoading || profileLoading

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Header */}
        <View style={styles.headerContainer}>
          <Text style={styles.headerTitle}>🔥 Order Cylinders</Text>
          <Text style={styles.headerSubtitle}>{translations.placeOrderDescription}</Text>
        </View>

        {/* Order Form */}
        <View style={styles.orderFormContainer}>
          <View style={styles.sectionHeader}>
            <Ionicons name="add-circle" size={24} color="#FF6B35" />
            <Text style={styles.sectionTitle}>{translations.placeNewOrder}</Text>
          </View>

          {isLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#FF6B35" />
              <Text style={styles.loadingText}>Loading cylinders...</Text>
            </View>
          ) : (
            <>
              <View style={styles.cylinderTypesContainer}>
                {profile?.types?.map((type) => (
                  <React.Fragment key={type}>
                  <View>
                    <Text style={styles.cylinderPrice}>₹{profile?.price[type]} each</Text>
                  </View>
                  <View style={styles.cylinderTypeRow}>
                    <View style={styles.cylinderTypeInfo}>
                      <View style={styles.cylinderTypeIconContainer}>
                        <Ionicons name="flame" size={20} color="#FFFFFF" />
                        <Text style={styles.cylinderTypeSize}>{type}kg</Text>
                      </View>
                      
                    </View>


                    <View style={styles.quantityControls}>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => handleQuantityChange(type, (cylinderQuantities[type] || 0) - 1)}
                      >
                        <Ionicons name="remove" size={20} color="#FF6B35" />
                      </TouchableOpacity>

                      <View style={styles.quantityValueContainer}>
                        <Text style={styles.quantityValue}>{cylinderQuantities[type] || 0}</Text>
                      </View>

                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => handleQuantityChange(type, (cylinderQuantities[type] || 0) + 1)}
                      >
                        <Ionicons name="add" size={20} color="#FF6B35" />
                      </TouchableOpacity>
                    </View>
                  
                  </View>
                  </React.Fragment>
                ))}
              </View>

              {/* Order Summary */}
              <View style={styles.orderSummary}>
                <Text style={styles.summaryTitle}>Order Summary</Text>
                {Object.entries(cylinderQuantities)?.map(([type, qty]) =>
                  qty > 0 ? (
                    <View key={type} style={styles.summaryItem}>
                      <Text style={styles.summaryText}>
                        {qty}x {type}kg {translations.cylinders}
                      </Text>
                      <Text style={styles.summaryPrice}>₹{qty * (profile?.price[type] || 0)}</Text>
                    </View>
                  ) : null,
                )}
                {Object.values(cylinderQuantities).some((qty) => qty > 0) && (
                  <View style={styles.summaryTotal}>
                    <Text style={styles.totalText}>Total Amount</Text>
                    <Text style={styles.totalPrice}>
                      ₹
                      {Object.entries(cylinderQuantities).reduce(
                        (total, [type, qty]) => total + qty * (profile?.price[type] || 0),
                        0,
                      )}
                    </Text>
                  </View>
                )}
              </View>

              <TouchableOpacity
                style={styles.placeOrderButton}
                onPress={handlePlaceOrder}
                disabled={placeMutation.isPending}
              >
                {placeMutation.isPending ? (
                  <ActivityIndicator color="white" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={24} color="white" />
                    <Text style={styles.placeOrderButtonText}>Place Order</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Order History */}
        <View style={styles.orderHistoryContainer}>
          <View style={styles.sectionHeader}>
            <Ionicons name="time" size={24} color="#FF6B35" />
            <Text style={styles.sectionTitle}>{translations.orderHistory}</Text>
          </View>

          {ordersLoading ? (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="large" color="#FF6B35" />
              <Text style={styles.loadingText}>Loading orders...</Text>
            </View>
          ) : orders && orders.length > 0 ? (
            <FlatList
              data={orders}
              renderItem={renderOrderItem}
              keyExtractor={(item) => item._id}
              scrollEnabled={false}
            />
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="cube-outline" size={60} color="#BDC3C7" />
              <Text style={styles.emptyText}>No orders yet</Text>
              <Text style={styles.emptySubtext}>Your order history will appear here</Text>
            </View>
          )}
        </View>

        {/* Confirmation Modal */}
        <Modal
          animationType="fade"
          transparent={true}
          visible={modalVisible}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.backdrop}>
            <View style={styles.modalContainer}>
              <View style={styles.modalHeader}>
                <Ionicons name="checkmark-circle" size={32} color="#27AE60" />
                <Text style={styles.modalTitle}>Confirm Your Order</Text>
              </View>

              <View style={styles.modalContent}>
                <Text style={styles.modalMessage}>Please confirm your cylinder order:</Text>

                {Object.entries(orderQuantities)?.map(([type, qty]) => (
                  <View key={type} style={styles.modalOrderItem}>
                    <View style={styles.modalItemLeft}>
                      <Ionicons name="flame" size={16} color="#FF6B35" />
                      <Text style={styles.modalItemText}>
                        {qty}x {type}kg Cylinder
                      </Text>
                    </View>
                    <Text style={styles.modalItemPrice}>₹{qty * (profile?.price[type] || 0)}</Text>
                  </View>
                ))}

                <View style={styles.modalTotal}>
                  <Text style={styles.modalTotalText}>Total: ₹{calculateTotal()}</Text>
                </View>
              </View>

              <View style={styles.buttonContainer}>
                <TouchableOpacity style={styles.cancelButton} onPress={() => setModalVisible(false)}>
                  <Text style={styles.cancelText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.confirmButton}
                  onPress={() => {
                    setModalVisible(false)
                    placeMutation.mutate({ quantity: orderQuantities })
                  }}
                >
                  <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  <Text style={styles.confirmText}>Confirm Order</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F8F9FA",
  },
  scrollView: {
    flex: 1,
    padding: 20,
  },
  headerContainer: {
    marginBottom: 24,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "bold",
    color: "#2C3E50",
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 16,
    color: "#7F8C8D",
  },
  orderFormContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginLeft: 10,
    color: "#2C3E50",
  },
  loadingContainer: {
    alignItems: "center",
    paddingVertical: 40,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#7F8C8D",
  },
  cylinderTypesContainer: {
    marginBottom: 24,
  },
  cylinderTypeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 20,
    paddingHorizontal: 16,
    marginBottom: 12,
    backgroundColor: "#F8F9FA",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#E9ECEF",
  },
  cylinderTypeInfo: {
  flexDirection: "row",
  alignItems: "center",
  flexShrink: 1,
  },
    cylinderTypeIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#FF6B35",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
    shadowColor: "#FF6B35",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 3,
  },
  cylinderTypeSize: {
    fontSize: 10,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginTop: 2,
  },
  cylinderDetails: {
    flex: 1,
  },
  cylinderTypeLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#2C3E50",
    marginBottom: 4,
  },
  cylinderPrice: {
    fontSize: 14,
    color: "#27AE60",
    fontWeight: "600",
    textAlign: "center",
    marginTop: 4,
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
  },
  quantityButton: {
    width: 40,
    height: 40,
    borderWidth: 2,
    borderColor: "#FF6B35",
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },
  quantityValueContainer: {
    width: 50,
    height: 40,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 12,
    backgroundColor: "#FFF5F0",
    borderRadius: 12,
  },
  quantityValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2C3E50",
  },
  orderSummary: {
    backgroundColor: "#F8F9FA",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 2,
    borderColor: "#E9ECEF",
  },
  summaryTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2C3E50",
    marginBottom: 16,
  },
  summaryItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  summaryText: {
    fontSize: 16,
    color: "#2C3E50",
  },
  summaryPrice: {
    fontSize: 16,
    fontWeight: "600",
    color: "#27AE60",
  },
  summaryTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 16,
    marginTop: 16,
    borderTopWidth: 2,
    borderTopColor: "#E9ECEF",
  },
  totalText: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#2C3E50",
  },
  totalPrice: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FF6B35",
  },
  placeOrderButton: {
    backgroundColor: "#FF6B35",
    borderRadius: 16,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#FF6B35",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  placeOrderButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
    marginLeft: 8,
  },
  orderHistoryContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 24,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  orderItem: {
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
  orderId: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#2C3E50",
    marginLeft: 6,
  },
  orderDate: {
    fontSize: 14,
    color: "#7F8C8D",
  },
  orderDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
  },
  statusContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 8,
  },
  statusText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#2C3E50",
  },
  cylindersList: {
    alignItems: "flex-end",
  },
  cylinderItemContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 4,
  },
  cylinderItem: {
    fontSize: 14,
    color: "#FF6B35",
    marginLeft: 4,
    fontWeight: "600",
  },
  emptyContainer: {
    alignItems: "center",
    paddingVertical: 40,
  },
  emptyText: {
    fontSize: 18,
    color: "#7F8C8D",
    fontWeight: "600",
    marginTop: 16,
    marginBottom: 4,
  },
  emptySubtext: {
    fontSize: 14,
    color: "#BDC3C7",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContainer: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 10,
  },
  modalHeader: {
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: "bold",
    marginTop: 12,
    color: "#2C3E50",
  },
  modalContent: {
    marginBottom: 24,
  },
  modalMessage: {
    fontSize: 16,
    color: "#7F8C8D",
    marginBottom: 16,
    textAlign: "center",
  },
  modalOrderItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  modalItemLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  modalItemText: {
    fontSize: 16,
    color: "#2C3E50",
    marginLeft: 8,
  },
  modalItemPrice: {
    fontSize: 16,
    fontWeight: "600",
    color: "#27AE60",
  },
  modalTotal: {
    paddingTop: 16,
    marginTop: 16,
    borderTopWidth: 2,
    borderTopColor: "#F8F9FA",
    alignItems: "center",
  },
  modalTotalText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#FF6B35",
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderWidth: 2,
    borderColor: "#BDC3C7",
    borderRadius: 12,
    marginRight: 10,
    alignItems: "center",
  },
  cancelText: {
    color: "#7F8C8D",
    fontWeight: "600",
    fontSize: 16,
  },
  confirmButton: {
    flex: 1,
    backgroundColor: "#27AE60",
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 12,
    marginLeft: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: {
    color: "#FFFFFF",
    fontWeight: "600",
    fontSize: 16,
    marginLeft: 6,
  },
})

export default UserOrdersScreen
