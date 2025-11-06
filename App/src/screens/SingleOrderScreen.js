"use client"

import { useState, useEffect } from "react"
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
  TextInput,
  Modal,
  Dimensions,
  Platform,
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { getOrderDetails, updateOrderStatus, queryKeys } from "../api/services"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { AnimatedCard, PulseAnimation } from "../components/AnimatedCard"
import { useNotification } from "../components/NotificationManager"

const { width, height } = Dimensions.get("window")

const SingleOrderScreen = ({ route, navigation }) => {
  const { orderId } = route.params;
  const queryClient = useQueryClient();
  const notification = useNotification();

  // Existing state
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [amountCollected, setAmountCollected] = useState("");
  const [receiptNumber, setReceiptNumber] = useState("");
  const [cylinderQuantities, setCylinderQuantities] = useState({});
  const [showConfirmModal, setShowConfirmModal] = useState(false)
  const [partialPaymentAmount, setPartialPaymentAmount] = useState("");
  const [partialPaymentMethod, setPartialPaymentMethod] = useState("cash");
  const [partialReceiptNumber, setPartialReceiptNumber] = useState("");

  const {
    data: order,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: queryKeys.orderDetails(orderId),
    queryFn: () => getOrderDetails(orderId),
    onError: (error) => {
      notification.error("Order Error", "Failed to load order details")
    },
  })

  useEffect(() => {
    if (order?.quantity) {
      setCylinderQuantities({ ...order.quantity })
    }
  }, [order])

  const updateStatusMutation = useMutation({
    mutationFn: updateOrderStatus,
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.orderDetails(orderId) })
      queryClient.invalidateQueries({ queryKey: queryKeys.orders })
      queryClient.invalidateQueries({ queryKey: queryKeys.dashboard })

      notification.success("Status Updated", `Order status updated to ${variables.status}`)
    },
    onError: (error) => {
      notification.error("Update Failed", "Failed to update order status")
    },
  })

  const handleCallCustomer = () => {
    if (order?.consumer?.phone) {
      Linking.openURL(`tel:${order.consumer.phone}`)
      notification.info("Calling", "Opening phone app...")
    } else {
      notification.error("No Phone", "Phone number not available")
    }
  }

  const handleOpenMaps = () => {
    if (order?.consumer?.address) {
      const mapUrl = `https://maps.google.com/?q=${encodeURIComponent(order.consumer.address)}`
      Linking.openURL(mapUrl)
      notification.info("Navigation", "Opening maps...")
    } else {
      notification.error("No Address", "Address not available")
    }
  }

  const handleCylinderQuantityChange = (category, value) => {
    setCylinderQuantities((prev) => ({
      ...prev,
      [category]: value ? Number.parseInt(value) : "",
    }))
  }

  const handleUpdateDelivery = async () => {
    const hasEmptyValues = Object.values(cylinderQuantities).some((val) => val === "")
    if (hasEmptyValues) {
      notification.warning("Incomplete Data", "Please enter all cylinder quantities")
      return
    }

    let hasExcessQuantity = false
    Object.keys(cylinderQuantities).forEach((category) => {
      if (cylinderQuantities[category] > order.quantity[category]) {
        hasExcessQuantity = true
      }
    })

    if (hasExcessQuantity) {
      notification.error("Invalid Quantity", "Delivered quantity cannot exceed ordered quantity")
      return
    }

    try {
      updateStatusMutation.mutate({
        orderId,
        status: "partial-delivery",
        data: {
          deliveredQuantity: cylinderQuantities,
        },
      })
    } catch (error) {
      console.error("Error updating delivery:", error)
    }
  }

  const handleConfirmDelivery = () => {
    setShowConfirmModal(true)
  }

  const handleUpdateStatus = async (newStatus) => {
    try {
      let data = {}

      if (newStatus === "delivered") {
        if (!amountCollected) {
          notification.warning("Missing Amount", "Please enter the amount collected")
          return
        }

        data = {
          paymentMethod,
          amountCollected: Number.parseFloat(amountCollected),
          receiptNumber,
          deliveredQuantity: cylinderQuantities,
        }
      }

      // console.log(data)
      updateStatusMutation.mutate({
        orderId,
        status: newStatus,
        data,
      })

      setShowConfirmModal(false)
    } catch (error) {
      console.error("Error updating order status:", error)
    }
  }

  const getStatusColor = (status) => {
    switch (status) {
      case "assigned":
        return "#f59e0b"
      case "in-transit":
        return "#3b82f6"
      case "pickedup":
        return "#8b5cf6"
      case "partial-delivery":
        return "#f97316"
      case "delivered":
        return "#22c55e"
      default:
        return "#6b7280"
    }
  }

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.backgroundContainer}>
          <View style={[styles.floatingShape, styles.shape1]} />
          <View style={[styles.floatingShape, styles.shape2]} />
        </View>
        <PulseAnimation>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#6366f1" />
            <Text style={styles.loadingText}>Loading order details...</Text>
          </View>
        </PulseAnimation>
      </View>
    )
  }

  if (isError) {
    return (
      <View style={styles.errorContainer}>
        <View style={styles.backgroundContainer}>
          <View style={[styles.floatingShape, styles.shape1]} />
          <View style={[styles.floatingShape, styles.shape2]} />
        </View>
        <AnimatedCard style={styles.errorCard}>
          <View style={styles.errorIconContainer}>
            <Ionicons name="alert-circle-outline" size={50} color="#ef4444" />
          </View>
          <Text style={styles.errorTitle}>Error Loading Order</Text>
          <Text style={styles.errorText}>{error?.message || "Failed to load order details."}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              refetch()
              notification.info("Retrying", "Loading order details...")
            }}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </AnimatedCard>
      </View>
    )
  }

   return (
    <SafeAreaView style={styles.container} edges={["right", "left", "bottom"]}>
      <ScrollView style={styles.scrollContent}>
      <View style={styles.backgroundContainer}>
        <View style={[styles.floatingShape, styles.shape1]} />
        <View style={[styles.floatingShape, styles.shape2]} />
        <View style={[styles.floatingShape, styles.shape3]} />
        <View style={[styles.floatingShape, styles.shape4]} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", marginBottom: 20 }}>

        <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              refetch()
              notification.info("Retrying", "Loading order details...")
            }}
          >
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
        {/* Order Header */}
        <AnimatedCard delay={0} style={styles.orderHeader}>
          <View style={styles.headerCard}>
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
        </AnimatedCard>

        {/* Customer Information */}
        <AnimatedCard delay={100} style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Customer Information</Text>
          <View style={styles.customerCard}>
            <View style={styles.customerHeader}>
              <PulseAnimation>
                <View style={styles.customerAvatar}>
                  <Text style={styles.customerAvatarText}>
                    {order.consumer?.name ? order.consumer.name.charAt(0).toUpperCase() : "C"}
                  </Text>
                </View>
              </PulseAnimation>
              <View style={styles.customerDetails}>
                <Text style={styles.customerName}>{order.consumer?.name || "Unknown Customer"}</Text>
                <Text style={styles.customerId}>Customer ID: {order.consumer?._id.slice(-6) || "N/A"}</Text>
                {order.consumer?.credit && (
                  <View style={styles.creditBadge}>
                    <Text style={styles.creditBadgeText}>
                      Credit: {order.consumer.credit.current}/{order.consumer.credit.max} cylinder
                    </Text>
                  </View>
                )}
              </View>
              <TouchableOpacity
                style={styles.contactButton}
                onPress={() => navigation.navigate("CustomerDetail", { customerId: order.consumer._id })}
              >
                <View style={styles.contactButtonGradient}>
                  <Text style={styles.contactButtonText}>Details</Text>
                </View>
              </TouchableOpacity>
            </View>

            <View style={styles.contactActions}>
              <TouchableOpacity style={styles.contactButton} onPress={handleCallCustomer}>
                <View style={styles.contactButtonGradient}>
                  <Ionicons name="call-outline" size={20} color="#fff" />
                  <Text style={styles.contactButtonText}>Call</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity style={styles.contactButton} onPress={handleOpenMaps}>
                <View style={styles.contactButtonGradient}>
                  <Ionicons name="navigate-outline" size={20} color="#fff" />
                  <Text style={styles.contactButtonText}>Navigate</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </AnimatedCard>

        {/* Delivery Details with Payment Info */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Delivery & Payment Details</Text>
          <AnimatedCard delay={100}>
            <View style={styles.detailsCard}>
              <View style={styles.detailRow}>
              <View style={styles.detailIconContainer}>
                <Ionicons name="location-outline" size={20} color="#6366f1" />
              </View>
              <View style={styles.detailContent}>
                <Text style={styles.detailLabel}>Delivery Address</Text>
                <Text style={styles.detailText}>{order?.consumer?.address || "No address provided"}</Text>
              </View>
            </View>

              {/* Remaining Cylinders */}
              <View style={styles.detailRow}>
                <View style={styles.detailIconContainer}>
                  <Ionicons name="flame" size={20} color="#6366f1" />
                </View>
                <View style={styles.detailContent}>
                  <Text style={styles.detailLabel}>Remaining Cylinders</Text>
                  {Object.keys(order.quantity).map((cylinder) => (
                    <Text key={cylinder} style={styles.detailText}>
                      {cylinder}Kgs: {order.quantity[cylinder]}
                    </Text>
                  ))}
                </View>
              </View>

              {/* Delivered Cylinders */}
              <View style={styles.detailRow}>
                <View style={styles.detailIconContainer}>
                  <Ionicons name="checkmark-circle" size={20} color="#22c55e" />
                </View>
                <View style={styles.detailContent}>
                  <Text style={styles.detailLabel}>Delivered Cylinders</Text>
                  {Object.keys(order.quantity).map((cylinder) => (
                    <Text key={cylinder} style={styles.detailText}>
                      {cylinder}Kgs: {order.originQuantity[cylinder] - order.quantity[cylinder]}
                    </Text>
                  ))}
                </View>
              </View>

              {/* Payment Information */}
              <View style={styles.detailRow}>
                <View style={styles.detailIconContainer}>
                  <Ionicons name="cash" size={20} color="#f59e0b" />
                </View>
                <View style={styles.detailContent}>
                  <Text style={styles.detailLabel}>Payment Status</Text>
                  <Text style={styles.detailText}>
                    Status: {order.paymentStatus.toUpperCase()}
                  </Text>
                  <Text style={styles.detailText}>
                    Total: ₹{order.totalAmount || 0}
                  </Text>
                  <Text style={styles.detailText}>
                    Collected: ₹{order.amountCollected || 0}
                  </Text>
                  <Text style={[styles.detailText, { color: "#f59e0b", fontWeight: "700" }]}>
                    Remaining: ₹{order.amountRemaining || order.totalAmount || 0}
                  </Text>
                </View>
              </View>

              {/* Payment History */}
              {order.paymentHistory && order.paymentHistory.length > 0 && (
                <View style={styles.detailRow}>
                  <View style={styles.detailIconContainer}>
                    <Ionicons name="list" size={20} color="#8b5cf6" />
                  </View>
                  <View style={styles.detailContent}>
                    <Text style={styles.detailLabel}>Payment History</Text>
                    {order.paymentHistory.map((payment, index) => (
                      <Text key={index} style={styles.detailText}>
                        ₹{payment.amount} - {payment.method} ({new Date(payment.collectedAt).toLocaleDateString()})
                      </Text>
                    ))}
                  </View>
                </View>
              )}
            </View>
          </AnimatedCard>
        </View>

        {/* Cylinder Quantity Form with Partial Payment */}
        {(order.status.toLowerCase() === "pickedup" || order.status.toLowerCase() === "partial-delivery") && (
          <View style={styles.sectionContainer}>
            <Text style={styles.sectionTitle}>Update Delivery & Payment</Text>
            <AnimatedCard delay={200}>
              <View style={styles.cylinderCard}>
                <Text style={styles.cylinderFormSubtitle}>
                  Enter cylinders delivered and optional payment
                </Text>

                {/* Cylinder Inputs */}
                <View style={styles.cylinderGrid}>
                  {Object.keys(order.quantity).map((category, index) => (
                    <View key={index} style={styles.cylinderItem}>
                      <View style={styles.cylinderLabelContainer}>
                        <View style={styles.cylinderIcon}>
                          <Ionicons name="flame" size={12} color="#fff" />
                        </View>
                        <Text style={styles.cylinderLabel}>{category}kg</Text>
                      </View>
                      <TextInput
                        style={styles.cylinderInput}
                        value={cylinderQuantities[category]?.toString() || ""}
                        onChangeText={(value) => {
                          const numericValue = Number.parseInt(value, 10);
                          if (!isNaN(numericValue) && numericValue <= order.quantity[category]) {
                            handleCylinderQuantityChange(category, value);
                          } else if (value === "") {
                            handleCylinderQuantityChange(category, "");
                          }
                        }}
                        keyboardType="numeric"
                        placeholder={order.quantity[category]?.toString() || "0"}
                      />
                    </View>
                  ))}
                </View>

                {/* Partial Payment Section */}
                <View style={styles.paymentSection}>
                  <Text style={styles.paymentSectionTitle}>Partial Payment (Optional)</Text>
                  <Text style={styles.paymentSectionSubtitle}>
                    Remaining: ₹{order.amountRemaining || order.totalAmount || 0}
                  </Text>

                  {/* Payment Method */}
                  <View style={styles.paymentMethod}>
                    <Text style={styles.paymentLabel}>Payment Method</Text>
                    <View style={styles.paymentOptions}>
                      <TouchableOpacity
                        style={[
                          styles.paymentOption,
                          partialPaymentMethod === "cash" && styles.paymentOptionActive,
                        ]}
                        onPress={() => setPartialPaymentMethod("cash")}
                      >
                        <Text
                          style={[
                            styles.paymentOptionText,
                            partialPaymentMethod === "cash" && styles.paymentOptionTextActive,
                          ]}
                        >
                          Cash
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.paymentOption,
                          partialPaymentMethod === "upi" && styles.paymentOptionActive,
                        ]}
                        onPress={() => setPartialPaymentMethod("upi")}
                      >
                        <Text
                          style={[
                            styles.paymentOptionText,
                            partialPaymentMethod === "upi" && styles.paymentOptionTextActive,
                          ]}
                        >
                          UPI
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.paymentOption,
                          partialPaymentMethod === "credit" && styles.paymentOptionActive,
                        ]}
                        onPress={() => setPartialPaymentMethod("credit")}
                      >
                        <Text
                          style={[
                            styles.paymentOptionText,
                            partialPaymentMethod === "credit" && styles.paymentOptionTextActive,
                          ]}
                        >
                          Credit
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Amount Input */}
                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>Amount to Collect</Text>
                    <TextInput
                      style={styles.input}
                      value={partialPaymentAmount}
                      onChangeText={(text) => {
                        const numericValue = parseFloat(text);
                        const maxAmount = order.amountRemaining || order.totalAmount || 0;
                        if (!isNaN(numericValue) && numericValue <= maxAmount) {
                          setPartialPaymentAmount(text);
                        } else if (text === "") {
                          setPartialPaymentAmount("");
                        }
                      }}
                      keyboardType="numeric"
                      placeholder="0"
                    />
                  </View>

                  {/* Receipt Number */}
                  <View style={styles.inputContainer}>
                    <Text style={styles.inputLabel}>Receipt Number (Optional)</Text>
                    <TextInput
                      style={styles.input}
                      value={partialReceiptNumber}
                      onChangeText={setPartialReceiptNumber}
                      placeholder="Enter receipt number"
                    />
                  </View>
                </View>

                {/* Update Button */}
                <View style={styles.buttonContainer}>
                  <TouchableOpacity
                    style={styles.updateButton}
                    onPress={handleUpdateDelivery}
                    disabled={updateStatusMutation.isPending}
                  >
                    {updateStatusMutation.isPending ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <View style={styles.updateButtonContent}>
                        <Ionicons name="checkmark-circle" size={20} color="#fff" />
                        <Text style={styles.updateButtonText}>Update Delivery & Payment</Text>
                      </View>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </AnimatedCard>
          </View>
        )}

        {/* Payment Form */}
        {(order.status === "partial-delivery" || order.status === "delivered") && (
          <AnimatedCard delay={400} style={styles.sectionContainer}>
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
                    style={[styles.paymentOption, paymentMethod === "credit" && styles.paymentOptionActive]}
                    onPress={() => setPaymentMethod("credit")}
                  >
                    <Text
                      style={[styles.paymentOptionText, paymentMethod === "credit" && styles.paymentOptionTextActive]}
                    >
                      Credit
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
              {paymentMethod === "credit" && (
                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Amount Collected</Text>
                  <TextInput
                    style={styles.input}
                    placeholder={`Enter up to ${order.consumer.credit.max} cylinders`}
                    value={amountCollected}
                    maxLength={6}
                    keyboardType="numeric"
                    onChangeText={(text) => {
                      const numericValue = parseFloat(text);
                      if (!isNaN(numericValue) && numericValue > (order.consumer.credit.max - order.consumer.credit.current)) {
                        setAmountCollected((order.consumer.credit.max - order.consumer.credit.current).toString());
                      } else {
                        setAmountCollected(text);
                      }
                    }}
                  />
                </View>
              )}

              {paymentMethod !== "credit" && (
                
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
              )}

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
          </AnimatedCard>
        )}

        {/* Action Buttons */}
        <AnimatedCard delay={500} style={styles.actionContainer}>
          {order.status === "assigned" && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleUpdateStatus("in-transit")}
              disabled={updateStatusMutation.isPending}
            >
              <View style={styles.actionButtonContent}>
                {updateStatusMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="bicycle-outline" size={20} color="#fff" style={styles.actionIcon} />
                    <Text style={styles.actionButtonText}>Start Delivery</Text>
                  </>
                )}
              </View>
            </TouchableOpacity>
          )}

          {order.status === "in-transit" && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={() => handleUpdateStatus("pickedup")}
              disabled={updateStatusMutation.isPending}
            >
              <View style={styles.actionButtonContent}>
                {updateStatusMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="cube-outline" size={20} color="#fff" style={styles.actionIcon} />
                    <Text style={styles.actionButtonText}>Mark as Picked Up</Text>
                  </>
                )}
              </View>
            </TouchableOpacity>
          )}

          {order.status === "partial-delivery" && (
            <TouchableOpacity
              style={styles.actionButton}
              onPress={handleConfirmDelivery}
              disabled={updateStatusMutation.isPending}
            >
              <View style={styles.actionButtonContent}>
                {updateStatusMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle-outline" size={20} color="#fff" style={styles.actionIcon} />
                    <Text style={styles.actionButtonText}>Complete Delivery</Text>
                  </>
                )}
              </View>
            </TouchableOpacity>
          )}

          {order.status === "delivered" && (
            <View style={styles.deliveredContainer}>
              <View style={styles.deliveredContent}>
                <Ionicons name="checkmark-circle" size={24} color="#22c55e" />
                <Text style={styles.deliveredText}>Delivery Completed</Text>
              </View>
            </View>
          )}
        </AnimatedCard>

        <View style={styles.bottomSpacing} />
      </ScrollView>

      {/* Confirmation Modal */}
      <Modal
        animationType="fade"
        transparent={true}
        visible={showConfirmModal}
        onRequestClose={() => setShowConfirmModal(false)}
      >
        <View style={styles.modalOverlay}>
          <AnimatedCard style={styles.modalContent}>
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
                    <Text style={styles.modalItemValue}>{quantity - order?.quantity[category]}</Text>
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
                  {paymentMethod !== "credit" && <Text style={styles.modalItemValue}>₹{amountCollected}</Text>}
                  {paymentMethod === "credit" && <Text style={styles.modalItemValue}>{amountCollected} cylinders</Text>}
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
          </AnimatedCard>
        </View>
      </Modal>
       </ScrollView>
    </SafeAreaView>
  )
}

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
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#0f172a",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  loadingCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 24,
    padding: 40,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 20,
    },
    shadowOpacity: 0.25,
    shadowRadius: 25,
    elevation: 15,
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: "#64748b",
    fontWeight: "500",
  },
  errorContainer: {
    flex: 1,
    backgroundColor: "#0f172a",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  errorCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 24,
    padding: 40,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 20,
    },
    shadowOpacity: 0.25,
    shadowRadius: 25,
    elevation: 15,
  },
  errorIconContainer: {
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
    fontSize: 16,
    color: "#64748b",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 24,
  },
  retryButton: {
    backgroundColor: "#6366f1",
    borderRadius: 16,
    paddingHorizontal: 32,
    paddingVertical: 12,
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  retryButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  orderHeader: {
    marginBottom: 24,
  },
  headerCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  orderIdContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  orderId: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1e293b",
    fontFamily: Platform.select({
      ios: "Avenir-Heavy",
      android: "sans-serif-medium",
    }),
  },
  statusBadge: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  orderDate: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500",
  },
  sectionContainer: {
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fff",
    marginBottom: 16,
    letterSpacing: 0.5,
    fontFamily: Platform.select({
      ios: "Avenir-Heavy",
      android: "sans-serif-medium",
    }),
  },
  customerCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  customerHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 20,
  },
  customerAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#6366f1",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  customerAvatarText: {
    fontSize: 20,
    fontWeight: "700",
    color: "#fff",
  },
  customerDetails: {
    flex: 1,
  },
  customerName: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 4,
  },
  customerId: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500",
  },
  contactActions: {
    flexDirection: "row",
    gap: 12,
  },
  contactButton: {
    flex: 1,
    borderRadius: 16,
    overflow: "hidden",
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  contactButtonGradient: {
    backgroundColor: "#6366f1",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    gap: 8,
  },
  contactButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "600",
  },
  detailsCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  detailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    marginBottom: 20,
  },
  detailIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 16,
  },
  detailContent: {
    flex: 1,
  },
  detailLabel: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500",
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  detailText: {
    fontSize: 16,
    color: "#1e293b",
    fontWeight: "600",
  },
  cylinderCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  cylinderFormSubtitle: {
    fontSize: 16,
    color: "#64748b",
    marginBottom: 20,
    textAlign: "center",
  },
  cylinderGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    marginBottom: 24,
  },
  cylinderItem: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 16,
    minWidth: 120,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  cylinderLabelContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  cylinderIcon: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#6366f1",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  cylinderLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1e293b",
  },
  cylinderInput: {
    backgroundColor: "#fff",
    borderRadius: 8,
    padding: 12,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    width: "100%",
  },
  buttonContainer: {
    alignItems: "center",
  },
  updateButton: {
    backgroundColor: "#6366f1",
    borderRadius: 16,
    paddingHorizontal: 32,
    paddingVertical: 16,
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  updateButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  updateButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  paymentCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 6,
  },
  paymentMethod: {
    marginBottom: 20,
  },
  paymentLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 12,
  },
  paymentOptions: {
    flexDirection: "row",
    gap: 8,
  },
  paymentOption: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#f8fafc",
    borderWidth: 2,
    borderColor: "#e2e8f0",
    alignItems: "center",
  },
  paymentOptionActive: {
    backgroundColor: "#6366f1",
    borderColor: "#6366f1",
  },
  paymentOptionText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748b",
  },
  paymentOptionTextActive: {
    color: "#fff",
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 8,
  },
  input: {
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: "#1e293b",
    borderWidth: 1,
    borderColor: "#e2e8f0",
  },
  actionContainer: {
    marginBottom: 24,
  },
  actionButton: {
    backgroundColor: "#6366f1",
    borderRadius: 16,
    paddingVertical: 16,
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  actionButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  actionIcon: {
    marginRight: 4,
  },
  actionButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
  deliveredContainer: {
    backgroundColor: "rgba(34, 197, 94, 0.1)",
    borderRadius: 16,
    padding: 20,
    borderWidth: 2,
    borderColor: "rgba(34, 197, 94, 0.2)",
  },
  deliveredContent: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  deliveredText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#22c55e",
  },
  bottomSpacing: {
    height: 40,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 20,
    },
    shadowOpacity: 0.25,
    shadowRadius: 25,
    elevation: 15,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1e293b",
  },
  modalBody: {
    marginBottom: 24,
  },
  modalSubtitle: {
    fontSize: 16,
    color: "#64748b",
    marginBottom: 20,
    textAlign: "center",
  },
  modalSection: {
    marginBottom: 20,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 12,
  },
  modalItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    marginBottom: 8,
  },
  modalItemLabel: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500",
  },
  modalItemValue: {
    fontSize: 14,
    color: "#1e293b",
    fontWeight: "600",
  },
  modalFooter: {
    flexDirection: "row",
    gap: 12,
  },
  modalSecondaryButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#f1f5f9",
    alignItems: "center",
  },
  modalSecondaryButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#64748b",
  },
  modalPrimaryButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: "#6366f1",
    alignItems: "center",
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  modalPrimaryButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#fff",
  },
  creditBadge: {
    marginTop: 4,
    backgroundColor: "#f0f9ff",
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 12,
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "#bae6fd",
  },
  creditBadgeText: {
    fontSize: 12,
    color: "#0284c7",
    fontWeight: "500",
  },
})

export default SingleOrderScreen
