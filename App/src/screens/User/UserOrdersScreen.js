
"use client"

import { useState } from "react"
import { Modal,View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator, FlatList, Alert } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { queryKeys } from "../../api/services"
import api from "../../api/api"
import { useLanguage } from "../../context/LanguageContext"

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
      Alert.alert(translations.success, translations.orderPlacedSuccess, [{ text: translations.ok }])
    },
    onError: (error) => {
      Alert.alert(translations.error, error.message || translations.orderPlacedError, [{ text: translations.ok }])
    },
  })
  

  const handleQuantityChange = (type, value) => {
    setCylinderQuantities((prev) => ({
      ...prev,
      [type]: Math.max(0, value),
    }))
  }

  const handlePlaceOrder = () => {
    console.log("Cylinder Quantities:", cylinderQuantities)
    const totalQuantity = Object.values(cylinderQuantities).reduce((sum, qty) => sum + qty, 0)
  
    if (totalQuantity <= 0) {
      // You can use a Toast or a Snackbar instead of Alert here
      Toast.show({
        type: 'error',
        text1: translations.error,
        text2: translations.quantityError,
      })
      return
    }
  
    const filtered = Object.fromEntries(
      Object.entries(cylinderQuantities).filter(([_, qty]) => qty > 0)
    )
    setOrderQuantities(filtered)
    setModalVisible(true)
  }
  
  

  const renderOrderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.orderItem}
    >
      <View style={styles.orderHeader}>
        <Text style={styles.orderId}>
          {translations.orderId}: {item._id.slice(-6)}
        </Text>
        <Text style={styles.orderDate}>{new Date(item.createdAt).toLocaleDateString()}</Text>
      </View>
      <View style={styles.orderDetails}>
        <View style={styles.statusContainer}>
          <View
            style={[
              styles.statusDot,
              {
                backgroundColor:
                  item.status === "delivered" ? "#10b981" : item.status === "cancelled" ? "#ef4444" : "#f59e0b",
              },
            ]}
          />
          <Text style={styles.statusText}>{item.status || translations.pending}</Text>
        </View>
        <View style={styles.cylindersList}>
          {item.originQuantity &&
            Object.entries(item.originQuantity).map(([type, qty]) =>
              qty > 0 ? (
                <Text key={type} style={styles.cylinderItem}>
                  {type}kg: {qty}
                </Text>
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
        {/* Order Form */}
        <View style={styles.orderFormContainer}>
          <Text style={styles.sectionTitle}>{translations.placeNewOrder}</Text>
          <Text style={styles.sectionDescription}>{translations.placeOrderDescription}</Text>

          {isLoading ? (
            <ActivityIndicator size="large" color="#3b82f6" style={styles.loader} />
          ) : (
            <>
              <View style={styles.cylinderTypesContainer}>
                {profile?.types.map((type) => (
                  <View key={type} style={styles.cylinderTypeRow}>
                    <View style={styles.cylinderTypeInfo}>
                      <View style={styles.cylinderTypeIconContainer}>
                        <Text style={styles.cylinderTypeSize}>{type}</Text>
                      </View>
                      <Text style={styles.cylinderTypeLabel}>
                        {type}kg {translations.cylinder}
                      </Text>

                    </View>
                      <Text style={styles.cylinderTypeLabel}>
                      ₹{profile?.price[type]}  
                      </Text>

                    <View style={styles.quantityControls}>
                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => handleQuantityChange(type, (cylinderQuantities[type] || 0) - 1)}
                      >
                        <Ionicons name="remove" size={20} color="#3b82f6" />
                      </TouchableOpacity>

                      <View style={styles.quantityValueContainer}>
                        <Text style={styles.quantityValue}>{cylinderQuantities[type] || 0}</Text>
                      </View>

                      <TouchableOpacity
                        style={styles.quantityButton}
                        onPress={() => handleQuantityChange(type, (cylinderQuantities[type] || 0) + 1)}
                      >
                        <Ionicons name="add" size={20} color="#3b82f6" />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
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
                    <Ionicons name="cart-outline" size={20} color="white" />
                    <Text style={styles.placeOrderButtonText}>{translations.placeOrder}</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Order History */}
        <View style={styles.orderHistoryContainer}>
          <Text style={styles.sectionTitle}>{translations.orderHistory}</Text>

          {ordersLoading ? (
            <ActivityIndicator size="large" color="#3b82f6" style={styles.loader} />
          ) : orders && orders.length > 0 ? (
            <FlatList
              data={orders}
              renderItem={renderOrderItem}
              keyExtractor={(item) => item._id}
              scrollEnabled={false}
            />
          ) : (
            <View style={styles.emptyContainer}>
              <Ionicons name="cart-outline" size={50} color="#d1d5db" />
              <Text style={styles.emptyText}>{translations.noOrders}</Text>
            </View>
          )}
        </View>
        <Modal
          animationType="fade"
          transparent={true}
          visible={modalVisible}
          onRequestClose={() => setModalVisible(false)}
        >
          <View style={styles.backdrop}>
            <View style={styles.modalContainer}>
              <Text style={styles.modalTitle}>{translations.confirmOrder}</Text>

              <Text style={styles.modalMessage}>
                {translations.orderConfirmMessage}{" "}
                {Object.entries(orderQuantities)
                  .map(([type, qty]) => `\n${qty} x ${type}kg= ₹${qty * profile?.price[type]}`)
                  .join(", ")}
                
              </Text>

              <View style={styles.buttonContainer}>
                <TouchableOpacity
                  style={styles.cancelButton}
                  onPress={() => setModalVisible(false)}
                >
                  <Text style={styles.cancelText}>{translations.cancel}</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.confirmButton}
                  onPress={() => {
                    setModalVisible(false)
                    placeMutation.mutate({ quantity: orderQuantities })
                  }}
                >
                  <Text style={styles.confirmText}>{translations.placeOrder}</Text>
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
    backgroundColor: "#f5f5f5",
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  orderFormContainer: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#333",
  },
  sectionDescription: {
    fontSize: 14,
    color: "#666",
    marginBottom: 16,
  },
  loader: {
    marginVertical: 20,
  },
  cylinderTypesContainer: {
    marginBottom: 20,
  },
  cylinderTypeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  cylinderTypeInfo: {
    flexDirection: "row",
    alignItems: "center",
  },
  cylinderTypeIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#e6f0ff",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  cylinderTypeSize: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#3b82f6",
  },
  cylinderTypeLabel: {
    fontSize: 16,
    color: "#333",
  },
  quantityControls: {
    flexDirection: "row",
    alignItems: "center",
  },
  quantityButton: {
    width: 36,
    height: 36,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "white",
  },
  quantityValueContainer: {
    width: 40,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
    marginHorizontal: 8,
  },
  quantityValue: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
  },
  placeOrderButton: {
    backgroundColor: "#3b82f6",
    borderRadius: 8,
    paddingVertical: 12,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
  },
  placeOrderButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 8,
  },
  orderHistoryContainer: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 16,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  orderItem: {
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
  orderId: {
    fontSize: 14,
    fontWeight: "bold",
    color: "#333",
  },
  orderDate: {
    fontSize: 12,
    color: "#666",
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
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  statusText: {
    fontSize: 14,
    color: "#666",
  },
  cylindersList: {
    alignItems: "flex-end",
  },
  cylinderItem: {
    fontSize: 14,
    color: "#3b82f6",
    marginLeft: 4,
    fontWeight: "500",
  },
  emptyContainer: {
    alignItems: "center",
    padding: 20,
  },
  emptyText: {
    fontSize: 16,
    color: "#666",
    marginTop: 10,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContainer: {
    backgroundColor: '#fff',
    borderRadius: 20,
    padding: 20,
    width: '100%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#333',
  },
  modalMessage: {
    fontSize: 16,
    color: '#555',
    marginBottom: 20,
    lineHeight: 22,
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  cancelButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#999',
    borderRadius: 8,
    marginRight: 10,
  },
  cancelText: {
    color: '#666',
    fontWeight: '500',
  },
  confirmButton: {
    backgroundColor: '#22c55e',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  confirmText: {
    color: '#fff',
    fontWeight: '600',
  },
})

export default UserOrdersScreen
