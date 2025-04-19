"use client"

import { useState, useEffect } from "react"
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Linking,
  TextInput,
  Modal,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { getOrderDetails, updateOrderStatus, queryKeys } from "../api/services"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"

const SingleOrderScreen = ({ route, navigation }) => {
  const { orderId } = route.params
  const queryClient = useQueryClient()
  const [paymentMethod, setPaymentMethod] = useState("cash")
  const [amountCollected, setAmountCollected] = useState("")
  const [receiptNumber, setReceiptNumber] = useState("")
  const [cylinderQuantities, setCylinderQuantities] = useState({})
  const [showConfirmModal, setShowConfirmModal] = useState(false)

  // Fetch order details
  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: queryKeys.orderDetails(orderId),
    queryFn: () => getOrderDetails(orderId),
  })

  // Initialize cylinder quantities from order data
  useEffect(() => {
    if (order?.quantity) {
      setCylinderQuantities({ ...order.quantity })
    }
  }, [order])

  // Update order status mutation
  const updateStatusMutation = useMutation({
    mutationFn: updateOrderStatus,
    onSuccess: () => {
      // Invalidate and refetch order details
      queryClient.invalidateQueries({ queryKey: queryKeys.orderDetails(orderId) })
      // Also invalidate orders list
      queryClient.invalidateQueries({ queryKey: [queryKeys.orders] })
      // And dashboard data
      queryClient.invalidateQueries({ queryKey: [queryKeys.dashboard] })
    },
  })

  const handleCallCustomer = () => {
    if (order?.consumer?.phone) {
      Linking.openURL(`tel:${order.consumer.phone}`)
    } else {
      Alert.alert("Error", "Phone number not available")
    }
  }

  const handleOpenMaps = () => {
    if (order?.consumer?.address) {
      const mapUrl = `https://maps.google.com/?q=${encodeURIComponent(order.consumer.address)}`
      Linking.openURL(mapUrl)
    } else {
      Alert.alert("Error", "Address not available")
    }
  }

  const handleCylinderQuantityChange = (category, value) => {
    setCylinderQuantities((prev) => ({
      ...prev,
      [category]: value ? Number.parseInt(value) : "",
    }))
  }

  const handleUpdateDelivery = async () => {
    // Validate quantities
    const hasEmptyValues = Object.values(cylinderQuantities).some((val) => val === "");
    if (hasEmptyValues) {
      Alert.alert("Error", "Please enter all cylinder quantities");
      return;
    }
  
    // Check if any quantity exceeds remaining
    let hasExcessQuantity = false;
    Object.keys(cylinderQuantities).forEach(category => {
      if (cylinderQuantities[category] > order.quantity[category]) {
        hasExcessQuantity = true;
      }
    });
  
    if (hasExcessQuantity) {
      Alert.alert("Error", "Delivered quantity cannot exceed ordered quantity");
      return;
    }
  
    try {
      updateStatusMutation.mutate({
        orderId,
        status: "partial-delivery",
        data: {
          deliveredQuantity: cylinderQuantities,
        },
      });
  
      Alert.alert("Success", "Delivery partially updated");
    } catch (error) {
      console.error("Error updating delivery:", error);
      Alert.alert("Error", "Failed to update delivery");
    }
  };
  
  const handleConfirmDelivery = () => {
    // Check if all quantities are zero
    const allDelivered = Object.values(order.quantity).every(qty => qty <= 0);
    
    if (!allDelivered) {
      Alert.alert(
        "Cannot Complete Delivery",
        "Please deliver all remaining cylinders before completing the order."
      );
      return;
    }
  
    setShowConfirmModal(true);
  };

  const handleUpdateStatus = async (newStatus) => {
    try {
      let data = {}

      if (newStatus === "delivered") {
        if (!amountCollected) {
          Alert.alert("Error", "Please enter the amount collected")
          return
        }

        data = {
          paymentMethod,
          amountCollected: Number.parseFloat(amountCollected),
          receiptNumber,
          deliveredQuantity: cylinderQuantities,
        }
      }

      updateStatusMutation.mutate({
        orderId,
        status: newStatus,
        data,
      })

      setShowConfirmModal(false)
      Alert.alert("Success", `Order status updated to ${newStatus}`, [{ text: "OK" }])
    } catch (error) {
      console.error("Error updating order status:", error)
      Alert.alert("Error", "Failed to update order status")
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case "assigned":
        return "#f59e0b"; // Amber
      case "in-transit":
        return "#3b82f6"; // Blue
      case "pickedup":
        return "#8b5cf6"; // Purple
      case "partial-delivery":
        return "#f97316"; // Orange
      case "delivered":
        return "#22c55e"; // Green
      default:
        return "#6b7280"; // Gray
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading order details...</Text>
      </View>
    )
  }

  if (isError) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={50} color="#ef4444" />
        <Text style={styles.errorTitle}>Error Loading Order</Text>
        <Text style={styles.errorText}>{error?.message || "Failed to load order details."}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={refetch}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container} edges={["right", "left", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Order Header */}
        <View style={styles.orderHeader}>
          <View style={styles.orderIdContainer}>
            <Text style={styles.orderId}>Order #{order._id.slice(-6)}</Text>
            <View style={[styles.statusBadge, { backgroundColor: getStatusColor(order.status) + "20" }]}>
              <Text style={[styles.statusText, { color: getStatusColor(order.status) }]}>
                {order.status.charAt(0).toUpperCase() + order.status.slice(1)}
              </Text>
            </View>
          </View>
          <Text style={styles.orderDate}>{new Date(order.createdAt).toLocaleDateString()}</Text>
        </View>

        {/* Customer Information */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Customer Information</Text>
          <View style={styles.customerCard}>
            <View style={styles.customerHeader}>
              <View style={styles.customerAvatar}>
                <Text style={styles.customerAvatarText}>
                  {order.consumer?.name ? order.consumer.name.charAt(0).toUpperCase() : "C"}
                </Text>
              </View>
              <View style={styles.customerDetails}>
                <Text style={styles.customerName}>{order.consumer?.name || "Unknown Customer"}</Text>
                <Text style={styles.customerId}>Customer ID: {order.consumer?._id.slice(-6) || "N/A"}</Text>
              </View>
            </View>

            <View style={styles.contactActions}>
              <TouchableOpacity style={styles.contactButton} onPress={handleCallCustomer}>
                <Ionicons name="call-outline" size={20} color="#3b82f6" />
                <Text style={styles.contactButtonText}>Call</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.contactButton} onPress={handleOpenMaps}>
                <Ionicons name="navigate-outline" size={20} color="#3b82f6" />
                <Text style={styles.contactButtonText}>Navigate</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Delivery Details */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Delivery Details</Text>
          <View style={styles.detailsCard}>
            <View style={styles.detailRow}>
              <Ionicons name="location-outline" size={20} color="#666" />
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Delivery Address</Text>
                <Text style={styles.detailText}>{order?.consumer?.address || "No address provided"}</Text>
              </View>
            </View>

            <View style={styles.detailRow}>
              <Ionicons name="cube-outline" size={20} color="#666" />
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Cylinders</Text>
                {Object.keys(order.quantity).map((cylinder) => (
                  <Text key={cylinder} style={styles.detailText}>
                    {cylinder}Kgs: {order.quantity[cylinder]}
                  </Text>
                ))}
              </View>
            </View>

            {order.notes && (
              <View style={styles.detailRow}>
                <Ionicons name="document-text-outline" size={20} color="#666" />
                <View style={styles.detailContent}>
                  <Text style={styles.detailLabel}>Notes</Text>
                  <Text style={styles.detailText}>{order.notes}</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        {/* Cylinder Quantity Form */}
        {order.status === "pickedup"|| order.status === "partial-delivery"  && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Delivered Cylinders</Text>
            <View style={styles.cylinderCard}>
              <Text style={styles.cylinderFormSubtitle}>Confirm the actual quantity of cylinders delivered</Text>

              <View style={styles.cylinderGrid}>
                {Object.keys(order.quantity).map((category) => (
                  <View key={category} style={styles.cylinderItem}>
                    <View style={styles.cylinderLabelContainer}>
                      <View style={styles.cylinderIcon}>
                        <Ionicons name="cube" size={18} color="#fff" />
                      </View>
                      <Text style={styles.cylinderLabel}>{category}kg</Text>
                    </View>
                    <TextInput
                      style={styles.cylinderInput}
                      value={cylinderQuantities[category]?.toString() || ""}
                      onChangeText={(value) => {
                        // Convert value to number
                        const numericValue = parseInt(value, 10);

                        // Check if it's a valid number and within range
                        if (!isNaN(numericValue) && numericValue <= order.quantity[category]) {
                          handleCylinderQuantityChange(category, value);
                        } else if (value === "") {
                          // Allow clearing the input
                          handleCylinderQuantityChange(category, "");
                        }
                      }}
                      keyboardType="numeric"
                      placeholder={order.quantity[category]?.toString() || "0"}
                    />
                  </View>
                ))}
              </View>

              <View style={styles.buttonContainer}>
              <TouchableOpacity 
              style={styles.button} 
              onPress={handleUpdateDelivery}
              disabled={updateStatusMutation.isPending}
            >
              {updateStatusMutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.buttonText}>Update Partial Delivery</Text>
              )}
            </TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {/* Payment Form (Only show when status is pickedup) */}
        {order.status === "pickedup" || order.status === "partial-delivery" && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Payment Information</Text>
            <View style={styles.paymentCard}>
              <View style={styles.paymentMethod}>
                <Text style={styles.paymentLabel}>Payment Method</Text>
                <View style={styles.paymentOptions}>
                  <TouchableOpacity
                    style={[styles.paymentOption, paymentMethod === "cash" && styles.paymentOptionActive]}
                    onPress={() => setPaymentMethod("cash")}
                  >
                    <Text
                      style={[styles.paymentOptionText, paymentMethod === "cash" && styles.paymentOptionTextActive]}
                    >
                      Cash
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.paymentOption, paymentMethod === "upi" && styles.paymentOptionActive]}
                    onPress={() => setPaymentMethod("upi")}
                  >
                    <Text style={[styles.paymentOptionText, paymentMethod === "upi" && styles.paymentOptionTextActive]}>
                      UPI
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.paymentOption, paymentMethod === "card" && styles.paymentOptionActive]}
                    onPress={() => setPaymentMethod("card")}
                  >
                    <Text
                      style={[styles.paymentOptionText, paymentMethod === "card" && styles.paymentOptionTextActive]}
                    >
                      Card
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Amount Collected</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter amount"
                  value={amountCollected}
                  onChangeText={setAmountCollected}
                  keyboardType="numeric"
                />
              </View>

              <View style={styles.inputContainer}>
                <Text style={styles.inputLabel}>Receipt Number (Optional)</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter receipt number"
                  value={receiptNumber}
                  onChangeText={setReceiptNumber}
                />
              </View>
            </View>
          </View>
        )}

        {/* Action Buttons */}
        <View style={styles.actionContainer}>
          {order.status === "assigned" && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleUpdateStatus("in-transit")}
              disabled={updateStatusMutation.isPending}
            >
              {updateStatusMutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="bicycle-outline" size={20} color="#fff" style={styles.actionIcon} />
                  <Text style={styles.actionButtonText}>Start Delivery</Text>
                </>
              )}
            </TouchableOpacity>
          )}

          {order.status === "in-transit" && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleUpdateStatus("pickedup")}
              disabled={updateStatusMutation.isPending}
            >
              {updateStatusMutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="cube-outline" size={20} color="#fff" style={styles.actionIcon} />
                  <Text style={styles.actionButtonText}>Mark as Picked Up</Text>
                </>
              )}
            </TouchableOpacity>
          )}

          {order.status === "partial-delivery" && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleConfirmDelivery}
              disabled={updateStatusMutation.isPending}
            >
              {updateStatusMutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="checkmark-circle-outline" size={20} color="#fff" style={styles.actionIcon} />
                  <Text style={styles.actionButtonText}>Complete Delivery</Text>
                </>
              )}
            </TouchableOpacity>
          )}

          {order.status === "delivered" && (
            <View style={styles.deliveredContainer}>
              <Ionicons name="checkmark-circle" size={24} color="#22c55e" />
              <Text style={styles.deliveredText}>Delivery Completed</Text>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Confirmation Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={showConfirmModal}
        onRequestClose={() => setShowConfirmModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Confirm Delivery</Text>
              <TouchableOpacity onPress={() => setShowConfirmModal(false)}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>

            <View style={styles.modalBody}>
              <Text style={styles.modalSubtitle}>Please verify the following details:</Text>

              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Cylinder Quantities:</Text>
                {Object.entries(order?.originQuantity).map(([category, quantity]) => (
                  <View key={category} style={styles.modalItem}>
                    <Text style={styles.modalItemLabel}>{category}kg:</Text>
                    <Text style={styles.modalItemValue}>{quantity}</Text>
                  </View>
                ))}
              </View>

              <View style={styles.modalSection}>
                <Text style={styles.modalSectionTitle}>Payment Details:</Text>
                <View style={styles.modalItem}>
                  <Text style={styles.modalItemLabel}>Method:</Text>
                  <Text style={styles.modalItemValue}>{paymentMethod.toUpperCase()}</Text>
                </View>
                <View style={styles.modalItem}>
                  <Text style={styles.modalItemLabel}>Amount:</Text>
                  <Text style={styles.modalItemValue}>₹{amountCollected}</Text>
                </View>
                {receiptNumber && (
                  <View style={styles.modalItem}>
                    <Text style={styles.modalItemLabel}>Receipt:</Text>
                    <Text style={styles.modalItemValue}>{receiptNumber}</Text>
                  </View>
                )}
              </View>
            </View>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.modalSecondaryButton} onPress={() => setShowConfirmModal(false)}>
                <Text style={styles.modalSecondaryButtonText}>Edit</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalPrimaryButton} onPress={() => handleUpdateStatus("delivered")}>
                <Text style={styles.modalPrimaryButtonText}>Confirm</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  // Existing styles remain the same
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  scrollContent: {
    padding: 15,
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
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#ef4444",
    marginTop: 15,
  },
  errorText: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
    marginTop: 5,
  },
  retryButton: {
    marginTop: 20,
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: "#3b82f6",
    borderRadius: 8,
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "bold",
  },
  orderHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  orderIdContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  orderId: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginRight: 10,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "500",
  },
  orderDate: {
    fontSize: 14,
    color: "#6b7280",
  },
  sectionContainer: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 10,
  },
  customerCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  customerHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 15,
  },
  customerAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#3b82f6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  customerAvatarText: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#fff",
  },
  customerDetails: {
    flex: 1,
  },
  customerName: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#333",
  },
  customerId: {
    fontSize: 12,
    color: "#6b7280",
    marginTop: 2,
  },
  contactActions: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    paddingTop: 15,
  },
  contactButton: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 8,
  },
  contactButtonText: {
    marginLeft: 5,
    color: "#3b82f6",
    fontWeight: "500",
  },
  detailsCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  detailRow: {
    flexDirection: "row",
    marginBottom: 15,
  },
  detailContent: {
    marginLeft: 10,
    flex: 1,
  },
  detailLabel: {
    fontSize: 12,
    color: "#6b7280",
  },
  detailText: {
    fontSize: 14,
    color: "#333",
    marginTop: 2,
  },
  paymentCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  paymentMethod: {
    marginBottom: 15,
  },
  paymentLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#333",
    marginBottom: 10,
  },
  paymentOptions: {
    flexDirection: "row",
  },
  paymentOption: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: "#f9fafb",
    marginRight: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  paymentOptionActive: {
    backgroundColor: "#3b82f6",
    borderColor: "#3b82f6",
  },
  paymentOptionText: {
    color: "#4b5563",
    fontWeight: "500",
  },
  paymentOptionTextActive: {
    color: "#fff",
  },
  inputContainer: {
    marginBottom: 15,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#333",
    marginBottom: 5,
  },
  input: {
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  actionContainer: {
    marginTop: 10,
    marginBottom: 30,
  },
  actionButton: {
    backgroundColor: "#3b82f6",
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  actionIcon: {
    marginRight: 8,
  },
  actionButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  deliveredContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#dcfce7",
    borderRadius: 8,
    paddingVertical: 15,
  },
  deliveredText: {
    marginLeft: 8,
    color: "#22c55e",
    fontSize: 16,
    fontWeight: "bold",
  },

  // New styles for cylinder form
  cylinderCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  cylinderFormSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 15,
  },
  cylinderGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginHorizontal: -5,
  },
  cylinderItem: {
    width: "50%",
    paddingHorizontal: 5,
    marginBottom: 15,
  },
  cylinderLabelContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 5,
  },
  cylinderIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#3b82f6",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 8,
  },
  cylinderLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#333",
  },
  cylinderInput: {
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },

  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 12,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
    elevation: 5,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
    paddingHorizontal: 20,
    paddingVertical: 15,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  modalBody: {
    padding: 20,
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#666",
    marginBottom: 15,
  },
  modalSection: {
    marginBottom: 20,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
    marginBottom: 10,
  },
  modalItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  modalItemLabel: {
    fontSize: 14,
    color: "#666",
  },
  modalItemValue: {
    fontSize: 14,
    fontWeight: "500",
    color: "#333",
  },
  modalFooter: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    padding: 15,
  },
  modalSecondaryButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
  },
  modalSecondaryButtonText: {
    color: "#4b5563",
    fontSize: 16,
    fontWeight: "500",
  },
  modalPrimaryButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#3b82f6",
    borderRadius: 8,
  },
  modalPrimaryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  remainingContainer: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#fff3f3',
    borderRadius: 8,
  },
  remainingTitle: {
    fontWeight: 'bold',
    color: '#ef4444',
    marginBottom: 5,
  },
  remainingText: {
    color: '#666',
  },
  buttonContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
    paddingHorizontal: 20,
  },
  button: {
    backgroundColor: "#3b82f6",
    borderRadius: 8,
    paddingVertical: 15,
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
    paddingHorizontal: 20
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
})

export default SingleOrderScreen
