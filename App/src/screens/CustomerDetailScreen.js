// CustomerDetailScreen.js
import { useState, useEffect } from "react"
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Alert
} from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { getCustomerById, updatePickupInventory, queryKeys } from "../api/services"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { Modal } from "react-native"


const CustomerDetailScreen = ({ route, navigation }) => {
  const { customerId } = route.params
  const queryClient = useQueryClient()
  const [cylinderInventory, setCylinderInventory] = useState({ })
  const [showConfirmation, setShowConfirmation] = useState(false)


  // Fetch customer details
  const {
    data: customer,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [queryKeys.customerDetails, customerId],
    queryFn: () => getCustomerById(customerId),
  })

  // Update pickup inventory mutation
  const updatePickupMutation = useMutation({
    mutationFn: updatePickupInventory,
    onSuccess: () => {
      // Invalidate and refetch customer details
      refetch()
      // Also invalidate dashboard data
      queryClient.invalidateQueries({ queryKey: [queryKeys.dashboard] })

      Alert.alert("Success", "Pickup inventory updated successfully", [{ text: "OK" }])
    },
    onError: (error) => {
      Alert.alert("Error", error?.message || "Failed to update pickup inventory")
    },
  })

  const handleCylinderChange = (category, value) => {
    setCylinderInventory(prev => ({
      ...prev,
      [category]: parseInt(value) || 0
    }))
  }

  const handleSubmitPickup = () => {
    const totalCylinders = Object.values(cylinderInventory).reduce((sum, val) => sum + val, 0)
  
    if (totalCylinders === 0) {
      Alert.alert("Error", "Please enter at least one cylinder to pick up")
      return
    }
  
    setShowConfirmation(true)
  }
  

  

  useEffect(() => {
    if (customer?.inventory?.filled) {
      const initialInventory = {}
      Object.keys(customer.inventory.filled).forEach((category) => {
        initialInventory[category] = 0
      })
      setCylinderInventory(initialInventory)
    }
  }, [customer])
  

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading customer details...</Text>
      </View>
    )
  }

  if (isError) {
    return (
      <View style={styles.errorContainer}>
        <Ionicons name="alert-circle-outline" size={50} color="#ef4444" />
        <Text style={styles.errorTitle}>Error Loading Customer</Text>
        <Text style={styles.errorText}>{error?.message || "Failed to load customer details."}</Text>
        <TouchableOpacity style={styles.retryButton} onPress={refetch}>
          <Text style={styles.retryButtonText}>Retry</Text>
        </TouchableOpacity>
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container} edges={["right", "left", "bottom"]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Customer Header */}
        <View style={styles.customerHeader}>
          <View style={styles.customerAvatar}>
            <Text style={styles.customerAvatarText}>
              {customer?.name ? customer.name.charAt(0).toUpperCase() : "C"}
            </Text>
          </View>
          <Text style={styles.customerName}>{customer?.name || "Unknown Customer"}</Text>
          <Text style={styles.customerEmail}>{customer?.email || "No email"}</Text>
          <Text style={styles.customerPhone}>{customer?.phone || "No phone"}</Text>
          <Text style={styles.customerAddress}>{customer?.address || "No address"}</Text>
        </View>

        {/* Current Inventory */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Current Inventory</Text>
          <View style={styles.inventoryCard}>
            <Text style={styles.inventorySubtitle}>Filled Cylinders</Text>
            <View style={styles.inventoryGrid}>
              {customer?.inventory?.filled && Object.keys(customer.inventory.filled).length > 0 ? (
                Object.entries(customer.inventory.filled).map(([category, count]) => (
                  <View key={category} style={styles.inventoryItem}>
                    <View style={styles.inventoryIconContainer}>
                      <Ionicons name="cube" size={24} color="#3b82f6" />
                    </View>
                    <Text style={styles.inventoryCount}>{count}</Text>
                    <Text style={styles.inventoryCategory}>{category}kg</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>No filled cylinders</Text>
              )}
            </View>

          </View>
        </View>

        {/* Pickup Form */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Pickup Inventory</Text>
          <View style={styles.formCard}>
            <Text style={styles.formSubtitle}>Enter cylinders to pick up from shop</Text>
            
            {Object.keys(customer?.inventory?.filled || {}).map((category) => (
            <View key={category} style={styles.categoryContainer}>
                <Text style={styles.categoryLabel}>{category}kg Cylinders</Text>
                <TextInput
                style={styles.categoryInput}
                keyboardType="numeric"
                value={cylinderInventory[category]?.toString() || "0"}
                onChangeText={(value) => handleCylinderChange(category, value)}
                placeholder="0"
                />
            </View>
            ))}

            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleSubmitPickup}
              disabled={updatePickupMutation.isPending}
            >
              {updatePickupMutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text style={styles.submitButtonText}>Submit Pickup</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>

      <Modal
        animationType="slide"
        transparent={true}
        visible={showConfirmation}
        onRequestClose={() => setShowConfirmation(false)}
        >
        <View style={styles.modalOverlay}>
            <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Confirm Pickup</Text>
            <Text style={styles.modalSubtitle}>Are you sure the entered details are correct?</Text>

            {Object.entries(cylinderInventory).map(([category, value]) => (
                value > 0 && (
                <Text key={category} style={styles.modalItem}>
                    {category}kg: {value}
                </Text>
                )
            ))}

            <View style={styles.modalButtons}>
                <TouchableOpacity
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => setShowConfirmation(false)}
                >
                <Text style={styles.modalButtonText}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                style={[styles.modalButton, styles.confirmButton]}
                onPress={() => {
                    setShowConfirmation(false)
                    updatePickupMutation.mutate({
                    customerId,
                    inventory: cylinderInventory,
                    })
                }}
                >
                <Text style={[styles.modalButtonText, { color: "#fff" }]}>Confirm</Text>
                </TouchableOpacity>
            </View>
            </View>
        </View>
        </Modal>

    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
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
  customerHeader: {
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  customerAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#3b82f6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },
  customerAvatarText: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
  },
  customerName: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 5,
  },
  customerEmail: {
    fontSize: 14,
    color: "#666",
    marginBottom: 5,
  },
  customerPhone: {
    fontSize: 14,
    color: "#666",
    marginBottom: 5,
  },
  customerAddress: {
    fontSize: 14,
    color: "#666",
    textAlign: "center",
  },
  sectionContainer: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 10,
  },
  inventoryCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  inventorySubtitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
    marginBottom: 10,
  },
  marginTop: {
    marginTop: 20,
  },
  inventoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "flex-start",
  },
  inventoryItem: {
    width: "25%",
    alignItems: "center",
    marginBottom: 15,
  },
  inventoryIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#e0f2fe",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 5,
  },
  emptyIcon: {
    backgroundColor: "#fef3c7",
  },
  inventoryCount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  inventoryCategory: {
    fontSize: 12,
    color: "#666",
  },
  emptyText: {
    textAlign: "center",
    color: "#666",
    paddingVertical: 10,
    width: "100%",
  },
  formCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  formSubtitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
    marginBottom: 15,
  },
  categoryContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 15,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  categoryLabel: {
    fontSize: 16,
    color: "#333",
  },
  categoryInput: {
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 16,
    width: 80,
    textAlign: "center",
  },
  submitButton: {
    backgroundColor: "#3b82f6",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 10,
  },
  submitButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalContainer: {
    backgroundColor: "#fff",
    padding: 20,
    borderRadius: 10,
    width: "85%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 10,
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#555",
    marginBottom: 15,
    textAlign: "center",
  },
  modalItem: {
    fontSize: 16,
    marginBottom: 5,
    textAlign: "center",
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 10,
    marginHorizontal: 5,
    borderRadius: 6,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#e5e7eb",
  },
  confirmButton: {
    backgroundColor: "#3b82f6",
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: "bold",
  },  
})

export default CustomerDetailScreen