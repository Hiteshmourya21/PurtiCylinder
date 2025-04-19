"use client"

import { useState } from "react"
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, Alert } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { useAuth } from "../context/AuthContext"
import { getProfile, updateInventory, queryKeys } from "../api/services"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import React from "react"

const ProfileScreen = () => {
  const { user, logout } = useAuth()
  const queryClient = useQueryClient()
  const [inventoryAction, setInventoryAction] = useState("pickup") // "pickup" or "drop"
  const [inventoryData, setInventoryData] = useState({
    filled: {},
    empty: {},
  })

  // Fetch profile data
  const {
    data: profile,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [queryKeys.profile],
    queryFn: getProfile,
  })

  // Initialize inventory data with categories from profile
  React.useEffect(() => {
    if (profile?.inventory) {
      const initialData = {
        filled: {},
        empty: {},
      }

      // Initialize with keys from the profile inventory
      if (profile.inventory.filled) {
        Object.keys(profile.inventory.filled).forEach((category) => {
          initialData.filled[category] = ""
        })
      }

      if (profile.inventory.empty) {
        Object.keys(profile.inventory.empty).forEach((category) => {
          initialData.empty[category] = ""
        })
      }

      setInventoryData(initialData)
    }
  }, [profile])

  // Update inventory mutation
  const updateInventoryMutation = useMutation({
    mutationFn: updateInventory,
    onSuccess: () => {
      // Invalidate and refetch profile data
      queryClient.invalidateQueries({ queryKey: [queryKeys.profile] })
      // Also invalidate dashboard data
      queryClient.invalidateQueries({ queryKey: [queryKeys.dashboard] })

      // Clear form
      setInventoryData({
        filled: {},
        empty: {},
      })

      Alert.alert("Success", "Inventory updated successfully", [{ text: "OK" }])
    },
    onError: (error) => {
      console.error("Inventory update error:", error)
      Alert.alert("Error", error?.response?.data?.message || error?.message || "Failed to update inventory")
    },
  })

  const handleInventoryChange = (type, category, value) => {
    setInventoryData((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [category]: value,
      },
    }))
  }

  const handleUpdateInventory = async () => {
    // Convert string values to numbers and filter out empty values
    const filledData = {}
    const emptyData = {}

    Object.entries(inventoryData.filled).forEach(([category, value]) => {
      if (value) filledData[category] = Number.parseInt(value)
    })

    Object.entries(inventoryData.empty).forEach(([category, value]) => {
      if (value) emptyData[category] = Number.parseInt(value)
    })

    // Check if any values were entered
    if (Object.keys(filledData).length === 0 && Object.keys(emptyData).length === 0) {
      Alert.alert("Error", "Please enter at least one value")
      return
    }

    const data = {
      action: inventoryAction,
      filled: filledData,
      empty: emptyData,
    }

    updateInventoryMutation.mutate(data)
  }

  const handleLogout = () => {
    Alert.alert("Confirm Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", onPress: logout, style: "destructive" },
    ])
  }

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    )
  }

  const isFormEmpty =
    Object.values(inventoryData.filled).every((val) => !val) && Object.values(inventoryData.empty).every((val) => !val)

  return (
    <SafeAreaView style={styles.container} edges={["right", "left"]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>{user?.name ? user.name.charAt(0).toUpperCase() : "D"}</Text>
          </View>
          <Text style={styles.userName}>{user?.name || "Delivery Agent"}</Text>
          <Text style={styles.userEmail}>{user?.email || "agent@example.com"}</Text>

          {profile?.deliveryStats && (
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{profile.deliveryStats.totalDeliveries || 0}</Text>
                <Text style={styles.statLabel}>Deliveries</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{profile.deliveryStats.totalCylinders || 0}</Text>
                <Text style={styles.statLabel}>Cylinders</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>{profile.deliveryStats.rating || "4.8"}</Text>
                <Text style={styles.statLabel}>Rating</Text>
              </View>
            </View>
          )}
        </View>

        {/* Inventory Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Truck Inventory</Text>

          <View style={styles.inventoryCard}>
            <View style={styles.currentInventory}>
              <Text style={styles.inventoryTitle}>Current Inventory</Text>

              <Text style={styles.inventorySubtitle}>Filled Cylinders</Text>
              <View style={styles.inventoryGrid}>
                {profile?.inventory?.filled ? (
                  Object.entries(profile.inventory.filled).map(([category, count]) => (
                    <View key={category} style={styles.inventoryItem}>
                      <View style={[styles.inventoryIcon, { backgroundColor: "#e0f2fe" }]}>
                        <Ionicons name="cube" size={24} color="#3b82f6" />
                      </View>
                      <Text style={styles.inventoryValue}>{count}</Text>
                      <Text style={styles.inventoryLabel}>{category}kg</Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.emptyText}>No filled cylinders</Text>
                )}
              </View>

              <Text style={[styles.inventorySubtitle, styles.marginTop]}>Empty Cylinders</Text>
              <View style={styles.inventoryGrid}>
                {profile?.inventory?.empty ? (
                  Object.entries(profile.inventory.empty).map(([category, count]) => (
                    <View key={category} style={styles.inventoryItem}>
                      <View style={[styles.inventoryIcon, { backgroundColor: "#fef3c7" }]}>
                        <Ionicons name="cube-outline" size={24} color="#f59e0b" />
                      </View>
                      <Text style={styles.inventoryValue}>{count}</Text>
                      <Text style={styles.inventoryLabel}>{category}kg</Text>
                    </View>
                  ))
                ) : (
                  <Text style={styles.emptyText}>No empty cylinders</Text>
                )}
              </View>
            </View>

            <View style={styles.inventoryForm}>
              <Text style={styles.inventoryTitle}>Update Inventory</Text>

              <View style={styles.actionToggle}>
                <TouchableOpacity
                  style={[styles.actionButton, inventoryAction === "pickup" && styles.actionButtonActive]}
                  onPress={() => setInventoryAction("pickup")}
                >
                  <Text
                    style={[styles.actionButtonText, inventoryAction === "pickup" && styles.actionButtonTextActive]}
                  >
                    Pick-up
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.actionButton, inventoryAction === "drop" && styles.actionButtonActive]}
                  onPress={() => setInventoryAction("drop")}
                >
                  <Text style={[styles.actionButtonText, inventoryAction === "drop" && styles.actionButtonTextActive]}>
                    Drop
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.formSectionTitle}>Filled Cylinders</Text>
              <View style={styles.categoryGrid}>
                {profile?.inventory?.filled &&
                  Object.keys(profile.inventory.filled).map((category) => (
                    <View key={`filled-${category}`} style={styles.categoryItem}>
                      <Text style={styles.categoryLabel}>{category}kg</Text>
                      <TextInput
                        style={styles.categoryInput}
                        placeholder="0"
                        value={inventoryData.filled[category]}
                        onChangeText={(value) => handleInventoryChange("filled", category, value)}
                        keyboardType="numeric"
                      />
                    </View>
                  ))}
              </View>

              <Text style={styles.formSectionTitle}>Empty Cylinders</Text>
              <View style={styles.categoryGrid}>
                {profile?.inventory?.empty &&
                  Object.keys(profile.inventory.empty).map((category) => (
                    <View key={`empty-${category}`} style={styles.categoryItem}>
                      <Text style={styles.categoryLabel}>{category}kg</Text>
                      <TextInput
                        style={styles.categoryInput}
                        placeholder="0"
                        value={inventoryData.empty[category]}
                        onChangeText={(value) => handleInventoryChange("empty", category, value)}
                        keyboardType="numeric"
                      />
                    </View>
                  ))}
              </View>

              <TouchableOpacity
                style={[styles.updateButton, isFormEmpty && { opacity: 0.6 }]}
                onPress={handleUpdateInventory}
                disabled={updateInventoryMutation.isPending || isFormEmpty}
              >
                {updateInventoryMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.updateButtonText}>
                    {inventoryAction === "pickup" ? "Add to Inventory" : "Remove from Inventory"}
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Account Settings */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>Account Settings</Text>

          <View style={styles.settingsCard}>
            <TouchableOpacity style={styles.settingItem}>
              <Ionicons name="person-outline" size={20} color="#666" />
              <Text style={styles.settingText}>Edit Profile</Text>
              <Ionicons name="chevron-forward" size={20} color="#ccc" style={styles.settingArrow} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.settingItem}>
              <Ionicons name="lock-closed-outline" size={20} color="#666" />
              <Text style={styles.settingText}>Change Password</Text>
              <Ionicons name="chevron-forward" size={20} color="#ccc" style={styles.settingArrow} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.settingItem}>
              <Ionicons name="notifications-outline" size={20} color="#666" />
              <Text style={styles.settingText}>Notification Settings</Text>
              <Ionicons name="chevron-forward" size={20} color="#ccc" style={styles.settingArrow} />
            </TouchableOpacity>

            <TouchableOpacity style={[styles.settingItem, styles.logoutItem]} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color="#ef4444" />
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Version 1.0.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  // Styles remain the same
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
  profileHeader: {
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
  avatarContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "#3b82f6",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 15,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: "bold",
    color: "#fff",
  },
  userName: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  userEmail: {
    fontSize: 14,
    color: "#666",
    marginTop: 5,
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "100%",
    marginTop: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
  },
  statItem: {
    alignItems: "center",
    flex: 1,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  statLabel: {
    fontSize: 12,
    color: "#666",
    marginTop: 5,
  },
  statDivider: {
    width: 1,
    height: "100%",
    backgroundColor: "#f3f4f6",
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
  currentInventory: {
    marginBottom: 20,
  },
  inventoryTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
    marginBottom: 15,
  },
  inventoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  inventoryItem: {
    flexDirection: "row",
    alignItems: "center",
    width: "48%",
  },
  inventoryIcon: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 10,
  },
  inventoryValue: {
    fontSize: 18,
    fontWeight: "bold",
    color: "#333",
  },
  inventoryLabel: {
    fontSize: 12,
    color: "#666",
  },
  inventoryForm: {
    borderTopWidth: 1,
    borderTopColor: "#f3f4f6",
    paddingTop: 20,
  },
  inputRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 15,
  },
  inputContainer: {
    width: "48%",
  },
  inputLabel: {
    fontSize: 14,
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
  updateButton: {
    backgroundColor: "#3b82f6",
    borderRadius: 8,
    paddingVertical: 12,
    alignItems: "center",
  },
  updateButtonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  settingsCard: {
    backgroundColor: "#fff",
    borderRadius: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  settingText: {
    fontSize: 16,
    color: "#333",
    marginLeft: 15,
    flex: 1,
  },
  settingArrow: {
    marginLeft: "auto",
  },
  logoutItem: {
    borderBottomWidth: 0,
  },
  logoutText: {
    fontSize: 16,
    color: "#ef4444",
    marginLeft: 15,
  },
  versionContainer: {
    alignItems: "center",
    marginTop: 10,
    marginBottom: 30,
  },
  versionText: {
    fontSize: 12,
    color: "#9ca3af",
  },
  inventorySubtitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
    marginBottom: 10,
  },
  marginTop: {
    marginTop: 15,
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
  emptyText: {
    textAlign: "center",
    color: "#666",
    paddingVertical: 10,
    width: "100%",
  },
  actionToggle: {
    flexDirection: "row",
    marginBottom: 20,
    borderRadius: 8,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "#e5e7eb",
  },
  actionButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "#f9fafb",
  },
  actionButtonActive: {
    backgroundColor: "#3b82f6",
  },
  actionButtonText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#4b5563",
  },
  actionButtonTextActive: {
    color: "#fff",
  },
  formSectionTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#333",
    marginBottom: 10,
  },
  categoryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginBottom: 20,
  },
  categoryItem: {
    width: "50%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  categoryLabel: {
    fontSize: 14,
    color: "#333",
  },
  categoryInput: {
    backgroundColor: "#f9fafb",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    width: 70,
    textAlign: "center",
  },
})

export default ProfileScreen
