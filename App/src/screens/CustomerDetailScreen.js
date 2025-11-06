"use client";

import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  Modal,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  getCustomerById,
  updatePickupInventory,
  queryKeys,
} from "../api/services";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatedCard, PulseAnimation } from "../components/AnimatedCard";
import { useNotification } from "../components/NotificationManager";
import Toast from "react-native-toast-message";

const { width, height } = Dimensions.get("window");

const CustomerDetailScreen = ({ route, navigation }) => {
  const { customerId } = route.params;
  const queryClient = useQueryClient();
  const notification = useNotification();
  const [cylinderInventory, setCylinderInventory] = useState({});
  const [showConfirmation, setShowConfirmation] = useState(false);

  // Fetch customer detail
  const {
    data: customer,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [queryKeys.customerDetails, customerId],
    queryFn: () => getCustomerById(customerId),
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Customer Error",
        text2: error?.message || "Failed to load customer details",
      })
    },
  });

  const updatePickupMutation = useMutation({
    mutationFn: updatePickupInventory,
    onSuccess: () => {
      refetch();
      queryClient.invalidateQueries({ queryKey: [queryKeys.dashboard] });

      Toast.show({
        type: "success",
        text1: "Pickup Updated",
        text2: "Pickup inventory has been updated successfully",
      });
    },
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Pickup Error",
        text2: error?.message || "Failed to update pickup inventory",
      })
    },
  });

  const handleCylinderChange = (category, value) => {
    setCylinderInventory((prev) => ({
      ...prev,
      [category]: Number.parseInt(value) || 0,
    }));
  };

  const handleSubmitPickup = () => {
    const totalCylinders = Object.values(cylinderInventory).reduce(
      (sum, val) => sum + val,
      0
    );

    if (totalCylinders === 0) {
      Toast.show({
        type: "error",
        text1: "No Cylinders Selected",
        text2: "Please select at least one cylinder to update the pickup",
      });
      return;
    }

    setShowConfirmation(true);
  };

  useEffect(() => {
    if (customer?.inventory?.filled) {
      const initialInventory = {};
      Object.keys(customer.inventory.filled).forEach((category) => {
        initialInventory[category] = 0;
      });
      setCylinderInventory(initialInventory);
    }
  }, [customer]);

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
            <Text style={styles.loadingText}>Loading customer details...</Text>
          </View>
        </PulseAnimation>
      </View>
    );
  }

  if (isError) {
    return (
      <View style={styles.errorContainer}>
        <View style={styles.backgroundContainer}>
          <View style={[styles.floatingShape, styles.shape1]} />
          <View style={[styles.floatingShape, styles.shape2]} />
        </View>
        <AnimatedCard style={styles.errorCard}>
          <Ionicons name="alert-circle-outline" size={50} color="#ef4444" />
          <Text style={styles.errorTitle}>Error Loading Customer</Text>
          <Text style={styles.errorText}>
            {error?.message || "Failed to load customer details."}
          </Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => {
              refetch();
              notification.info("Retrying", "Loading customer details...");
            }}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </AnimatedCard>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["right", "left", "bottom"]}>
      <View style={styles.backgroundContainer}>
        <View style={[styles.floatingShape, styles.shape1]} />
        <View style={[styles.floatingShape, styles.shape2]} />
        <View style={[styles.floatingShape, styles.shape3]} />
        <View style={[styles.floatingShape, styles.shape4]} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Customer Header */}
        <AnimatedCard delay={0} style={styles.customerHeader}>
          <PulseAnimation>
            <View style={styles.customerAvatar}>
              <Text style={styles.customerAvatarText}>
                {customer?.name ? customer.name.charAt(0).toUpperCase() : "C"}
              </Text>
            </View>
          </PulseAnimation>
          <Text style={styles.customerName}>
            {customer?.name || "Unknown Customer"}
          </Text>
          <Text style={styles.customerEmail}>
            {customer?.email || "No email"}
          </Text>
          <Text style={styles.customerPhone}>
            {customer?.phone || "No phone"}
          </Text>
          <Text style={styles.customerAddress}>
            {customer?.address || "No address"}
          </Text>
        </AnimatedCard>

        {/* Current Inventory */}
        <AnimatedCard delay={200} style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Current Inventory</Text>
          <View style={styles.inventoryCard}>
            <Text style={styles.inventorySubtitle}>Empty Cylinders</Text>
            <View style={styles.inventoryGrid}>
              {customer?.inventory?.filled &&
              Object.keys(customer.inventory.filled).length > 0 ? (
                Object.entries(customer.inventory.filled).map(
                  ([category, count], index) => (
                    <AnimatedCard
                      key={category}
                      delay={300 + index * 50}
                      style={styles.inventoryItem}
                    >
                      <View style={styles.inventoryIconContainer}>
                        <Ionicons name="cube" size={24} color="#6366f1" />
                      </View>
                      <Text style={styles.inventoryCount}>{count}</Text>
                      <Text style={styles.inventoryCategory}>{category}kg</Text>
                    </AnimatedCard>
                  )
                )
              ) : (
                <Text style={styles.emptyText}>No filled cylinders</Text>
              )}
            </View>
            <TouchableOpacity 
                style={styles.submitButton} 
                onPress={() => navigation.navigate("Main", { screen: "Profile" })}
              >
              <Text style={styles.submitButtonText}>See Your Inventory</Text>
            </TouchableOpacity>
          </View>
        </AnimatedCard>

        {/* Pickup Form */}
        <AnimatedCard delay={400} style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Pickup Inventory</Text>
          <View style={styles.formCard}>
            <Text style={styles.formSubtitle}>
              Enter cylinders to pick up from shop
            </Text>

            {Object.keys(customer?.inventory?.filled || {}).map(
              (category, index) => (
                <AnimatedCard
                  key={category}
                  delay={500 + index * 50}
                  style={styles.categoryContainer}
                >
                  <Text style={styles.categoryLabel}>
                    {category}kg Cylinders
                  </Text>
                  <TextInput
                    style={styles.categoryInput}
                    keyboardType="numeric"
                    value={cylinderInventory[category]?.toString() || "0"}
                    onChangeText={(value) =>
                      handleCylinderChange(category, value)
                    }
                    placeholder="0"
                  />
                </AnimatedCard>
              )
            )}

            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleSubmitPickup}
              disabled={updatePickupMutation.isPending}
            >
              {updatePickupMutation.isPending ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <View style={styles.submitButtonContent}>
                  <Text style={styles.submitButtonText}>Submit Pickup</Text>
                  <Ionicons name="arrow-forward" size={18} color="#fff" />
                </View>
              )}
            </TouchableOpacity>
          </View>
        </AnimatedCard>
      </ScrollView>

      <Modal
        animationType="fade"
        transparent={true}
        visible={showConfirmation}
        onRequestClose={() => setShowConfirmation(false)}
      >
        <View style={styles.modalOverlay}>
          <AnimatedCard style={styles.modalContainer}>
            <Text style={styles.modalTitle}>Confirm Pickup</Text>
            <Text style={styles.modalSubtitle}>
              Are you sure the entered details are correct?
            </Text>

            <View style={styles.modalItemsContainer}>
              {Object.entries(cylinderInventory).map(
                ([category, value]) =>
                  value > 0 && (
                    <View key={category} style={styles.modalItemRow}>
                      <Text style={styles.modalItem}>
                        {category}kg: {value}
                      </Text>
                    </View>
                  )
              )}
            </View>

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
                  setShowConfirmation(false);
                  updatePickupMutation.mutate({
                    customerId,
                    inventory: cylinderInventory,
                  });
                }}
              >
                <Text style={[styles.modalButtonText, { color: "#fff" }]}>
                  Confirm
                </Text>
              </TouchableOpacity>
            </View>
          </AnimatedCard>
        </View>
      </Modal>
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
  scrollContent: {
    padding: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#0f172a",
  },
  loadingCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 30,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#64748b",
    fontWeight: "500",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#0f172a",
  },
  errorCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 30,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#ef4444",
    marginTop: 15,
  },
  errorText: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
    marginTop: 5,
  },
  retryButton: {
    marginTop: 20,
    paddingVertical: 10,
    paddingHorizontal: 20,
    backgroundColor: "#6366f1",
    borderRadius: 8,
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "bold",
  },
  customerHeader: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  customerAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#6366f1",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
    shadowColor: "#6366f1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  customerAvatarText: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
  },
  customerName: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1e293b",
    marginBottom: 5,
  },
  customerEmail: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 5,
  },
  customerPhone: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 5,
  },
  customerAddress: {
    fontSize: 14,
    color: "#64748b",
    textAlign: "center",
  },
  sectionContainer: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#fff",
    marginBottom: 10,
  },
  inventoryCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  inventorySubtitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#1e293b",
    marginBottom: 10,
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
    backgroundColor: "#f8fafc",
    borderRadius: 12,
    padding: 12,
    marginRight: 8,
  },
  inventoryIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 5,
  },
  inventoryCount: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#1e293b",
  },
  inventoryCategory: {
    fontSize: 12,
    color: "#64748b",
  },
  emptyText: {
    textAlign: "center",
    color: "#64748b",
    paddingVertical: 10,
    width: "100%",
  },
  formCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    padding: 15,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 15,
    elevation: 8,
  },
  formSubtitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#1e293b",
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
    color: "#1e293b",
    fontWeight: "500",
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
    backgroundColor: "#6366f1",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 10,
    shadowColor: "#6366f1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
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
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    padding: 20,
    borderRadius: 20,
    width: "85%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.3,
    shadowRadius: 25,
    elevation: 15,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 10,
    textAlign: "center",
    color: "#1e293b",
  },
  modalSubtitle: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 15,
    textAlign: "center",
  },
  modalItemsContainer: {
    marginBottom: 20,
  },
  modalItemRow: {
    backgroundColor: "#f8fafc",
    borderRadius: 8,
    padding: 12,
    marginBottom: 8,
  },
  modalItem: {
    fontSize: 16,
    marginBottom: 5,
    textAlign: "center",
    color: "#1e293b",
    fontWeight: "500",
  },
  modalButtons: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 20,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    marginHorizontal: 5,
    borderRadius: 12,
    alignItems: "center",
  },
  cancelButton: {
    backgroundColor: "#e5e7eb",
  },
  confirmButton: {
    backgroundColor: "#6366f1",
    shadowColor: "#6366f1",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  modalButtonText: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#374151",
  },
});

export default CustomerDetailScreen;
