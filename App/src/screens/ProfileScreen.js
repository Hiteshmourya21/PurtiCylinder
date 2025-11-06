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
  Alert,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { getProfile, updateInventory, queryKeys } from "../api/services";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AnimatedCard, PulseAnimation } from "../components/AnimatedCard";
import { useNotification } from "../components/NotificationManager";
import Toast from "react-native-toast-message";

const { width, height } = Dimensions.get("window");

const ProfileScreen = () => {
  const { user, logout } = useAuth();
  const queryClient = useQueryClient();
  const notification = useNotification();
  const [inventoryAction, setInventoryAction] = useState("pickup");
  const [inventoryData, setInventoryData] = useState({
    filled: {},
    empty: {},
  });

  const {
    data: profile,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: [queryKeys.profile],
    queryFn: getProfile,
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Profile Error",
        text2: error?.message || "Failed to load profile",
      })
    },
  });

  useEffect(() => {
    if (profile?.inventory) {
      const initialData = {
        filled: {},
        empty: {},
      };

      if (profile.inventory.filled) {
        Object.keys(profile.inventory.filled).forEach((category) => {
          initialData.filled[category] = "";
        });
      }

      if (profile.inventory.empty) {
        Object.keys(profile.inventory.empty).forEach((category) => {
          initialData.empty[category] = "";
        });
      }

      setInventoryData(initialData);
    }
  }, [profile]);

  const updateInventoryMutation = useMutation({
    mutationFn: updateInventory,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [queryKeys.profile] });
      queryClient.invalidateQueries({ queryKey: [queryKeys.dashboard] });

      setInventoryData({
        filled: {},
        empty: {},
      });

      Toast.show({
        type: "success",
        text1: "Inventory Updated",
        text2: "Inventory has been updated successfully",
      });
    },
    onError: (error) => {
      Toast.show({
        type: "error",
        text1: "Inventory Error",
        text2: error?.message || "Failed to update inventory",
      })
    },
  });

  const handleInventoryChange = (type, category, value) => {
    setInventoryData((prev) => ({
      ...prev,
      [type]: {
        ...prev[type],
        [category]: value,
      },
    }));
  };

  const handleUpdateInventory = async () => {
    const filledData = {};
    const emptyData = {};

    Object.entries(inventoryData.filled).forEach(([category, value]) => {
      if (value) filledData[category] = Number.parseInt(value);
    });

    Object.entries(inventoryData.empty).forEach(([category, value]) => {
      if (value) emptyData[category] = Number.parseInt(value);
    });

    if (
      Object.keys(filledData).length === 0 &&
      Object.keys(emptyData).length === 0
    ) {
      notification.warning("No Data", "Please enter at least one value");
      return;
    }

    const data = {
      action: inventoryAction,
      filled: filledData,
      empty: emptyData,
    };

    updateInventoryMutation.mutate(data);
  };

  const handleLogout = () => {
    // console.log("Logging out...");
    logout();
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <View style={styles.backgroundContainer}>
          <View style={[styles.floatingShape, styles.shape1]} />
          <View style={[styles.floatingShape, styles.shape2]} />
        </View>
        <PulseAnimation>
          <View style={styles.loadingCard}>
            <ActivityIndicator size="large" color="#e53e3e" />
            <Text style={styles.loadingText}>Loading profile...</Text>
          </View>
        </PulseAnimation>
      </View>
    );
  }

  const isFormEmpty =
    Object.values(inventoryData.filled).every((val) => !val) &&
    Object.values(inventoryData.empty).every((val) => !val);

  // Create 3x3 grid data for inventory display
  const createInventoryGrid = () => {
    const filledEntries = profile?.inventory?.filled
      ? Object.entries(profile.inventory.filled)
      : [];
    const emptyEntries = profile?.inventory?.empty
      ? Object.entries(profile.inventory.empty)
      : [];

    const maxLength = Math.max(filledEntries.length, emptyEntries.length);
    const gridData = [];

    for (let i = 0; i < Math.min(maxLength, 9); i++) {
      gridData.push({
        filled: filledEntries[i] || null,
        empty: emptyEntries[i] || null,
      });
    }

    return gridData;
  };

  const inventoryGridData = createInventoryGrid();

  return (
    <SafeAreaView style={styles.container} edges={["right", "left"]}>
      <View style={styles.backgroundContainer}>
        <View style={[styles.floatingShape, styles.shape1]} />
        <View style={[styles.floatingShape, styles.shape2]} />
        <View style={[styles.floatingShape, styles.shape3]} />
        <View style={[styles.floatingShape, styles.shape4]} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Header */}
        <AnimatedCard delay={0} style={styles.profileHeaderCard}>
          <View style={styles.profileHeader}>
            <View style={styles.avatarContainer}>
              <PulseAnimation>
                <View style={styles.avatarWrapper}>
                  <Text style={styles.avatarText}>
                    {user?.name ? user.name.charAt(0).toUpperCase() : "D"}
                  </Text>
                  <View style={styles.avatarGlow} />
                </View>
              </PulseAnimation>
            </View>
            <Text style={styles.userName}>
              {user?.name || "Delivery Agent"}
            </Text>
            <Text style={styles.userEmail}>
              {user?.email || "agent@example.com"}
            </Text>

            {profile?.deliveryStats && (
              <View style={styles.statsContainer}>
                <View style={styles.statsRow}>
                  <View style={styles.statItem}>
                    <View style={styles.statIconContainer}>
                      <Ionicons name="bicycle" size={16} color="#e53e3e" />
                    </View>
                    <Text style={styles.statValue}>
                      {profile.deliveryStats.totalDeliveries || 0}
                    </Text>
                    <Text style={styles.statLabel}>Deliveries</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statItem}>
                    <View style={styles.statIconContainer}>
                      <Ionicons name="cube" size={16} color="#e53e3e" />
                    </View>
                    <Text style={styles.statValue}>
                      {profile.deliveryStats.totalCylinders || 0}
                    </Text>
                    <Text style={styles.statLabel}>Cylinders</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statItem}>
                    <View style={styles.statIconContainer}>
                      <Ionicons name="star" size={16} color="#e53e3e" />
                    </View>
                    <Text style={styles.statValue}>
                      {profile.deliveryStats.rating || "4.8"}
                    </Text>
                    <Text style={styles.statLabel}>Rating</Text>
                  </View>
                </View>
              </View>
            )}
          </View>
        </AnimatedCard>

        {/* Inventory Section */}
        <AnimatedCard delay={200} style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconContainer}>
              <Ionicons name="archive" size={20} color="#e53e3e" />
            </View>
            <Text style={styles.sectionTitle}>Truck Inventory</Text>
          </View>

          {/* Current Inventory - 3x3 Grid */}
          <View style={styles.inventoryCard}>
            <Text style={styles.inventoryTitle}>Current Inventory</Text>

            {/* Grid Headers */}
            <View style={styles.gridHeader}>
              <Text style={styles.gridHeaderText}>Filled Cylinders</Text>
              <Text style={styles.gridHeaderText}>Empty Cylinders</Text>
            </View>

            {/* 3x3 Inventory Grid */}
            <View style={styles.inventoryGrid}>
              {inventoryGridData.map((row, index) => (
                <View key={index} style={styles.inventoryRow}>
                  {/* Filled Cylinder */}
                  <View style={styles.inventoryCell}>
                    {row.filled ? (
                      <AnimatedCard
                        delay={300 + index * 50}
                        style={styles.inventoryItem}
                      >
                        <View
                          style={[
                            styles.inventoryIcon,
                            { backgroundColor: "#e0f2fe" },
                          ]}
                        >
                          <Ionicons name="cube" size={18} color="#3b82f6" />
                        </View>
                        <Text style={styles.inventoryValue}>
                          {row.filled[1]}
                        </Text>
                        <Text style={styles.inventoryLabel}>
                          {row.filled[0]}kg
                        </Text>
                      </AnimatedCard>
                    ) : (
                      <View style={styles.emptyCell} />
                    )}
                  </View>

                  {/* Empty Cylinder */}
                  <View style={styles.inventoryCell}>
                    {row.empty ? (
                      <AnimatedCard
                        delay={350 + index * 50}
                        style={styles.inventoryItem}
                      >
                        <View
                          style={[
                            styles.inventoryIcon,
                            { backgroundColor: "#fef3c7" },
                          ]}
                        >
                          <Ionicons
                            name="cube-outline"
                            size={18}
                            color="#f59e0b"
                          />
                        </View>
                        <Text style={styles.inventoryValue}>
                          {row.empty[1]}
                        </Text>
                        <Text style={styles.inventoryLabel}>
                          {row.empty[0]}kg
                        </Text>
                      </AnimatedCard>
                    ) : (
                      <View style={styles.emptyCell} />
                    )}
                  </View>
                </View>
              ))}
            </View>

            {/* Update Inventory Form */}
            <View style={styles.inventoryForm}>
              <Text style={styles.inventoryTitle}>Update Inventory</Text>

              <View style={styles.actionToggle}>
                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    inventoryAction === "pickup" && styles.actionButtonActive,
                  ]}
                  onPress={() => setInventoryAction("pickup")}
                >
                  <Text
                    style={[
                      styles.actionButtonText,
                      inventoryAction === "pickup" &&
                        styles.actionButtonTextActive,
                    ]}
                  >
                    Pick-up
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.actionButton,
                    inventoryAction === "drop" && styles.actionButtonActive,
                  ]}
                  onPress={() => setInventoryAction("drop")}
                >
                  <Text
                    style={[
                      styles.actionButtonText,
                      inventoryAction === "drop" &&
                        styles.actionButtonTextActive,
                    ]}
                  >
                    Drop
                  </Text>
                </TouchableOpacity>
              </View>

              <Text style={styles.formSectionTitle}>Filled Cylinders</Text>
              <View style={styles.categoryGrid}>
                {profile?.inventory?.filled &&
                  Object.keys(profile.inventory.filled).map(
                    (category, index) => (
                      <AnimatedCard
                        key={`filled-${category}`}
                        delay={500 + index * 50}
                        style={styles.categoryItem}
                      >
                        <Text style={styles.categoryLabel}>{category}kg</Text>
                        <TextInput
                          style={styles.categoryInput}
                          placeholder="0"
                          value={inventoryData.filled[category]}
                          onChangeText={(value) =>
                            handleInventoryChange("filled", category, value)
                          }
                          keyboardType="numeric"
                        />
                      </AnimatedCard>
                    )
                  )}
              </View>

              <Text style={styles.formSectionTitle}>Empty Cylinders</Text>
              <View style={styles.categoryGrid}>
                {profile?.inventory?.empty &&
                  Object.keys(profile.inventory.empty).map(
                    (category, index) => (
                      <AnimatedCard
                        key={`empty-${category}`}
                        delay={600 + index * 50}
                        style={styles.categoryItem}
                      >
                        <Text style={styles.categoryLabel}>{category}kg</Text>
                        <TextInput
                          style={styles.categoryInput}
                          placeholder="0"
                          value={inventoryData.empty[category]}
                          onChangeText={(value) =>
                            handleInventoryChange("empty", category, value)
                          }
                          keyboardType="numeric"
                        />
                      </AnimatedCard>
                    )
                  )}
              </View>

              <TouchableOpacity
                style={[styles.updateButton, isFormEmpty && { opacity: 0.6 }]}
                onPress={handleUpdateInventory}
                disabled={updateInventoryMutation.isPending || isFormEmpty}
              >
                {updateInventoryMutation.isPending ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <View style={styles.updateButtonContent}>
                    <Text style={styles.updateButtonText}>
                      {inventoryAction === "pickup"
                        ? "Add to Inventory"
                        : "Remove from Inventory"}
                    </Text>
                    <Ionicons name="arrow-forward" size={16} color="#fff" />
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </AnimatedCard>

        {/* Account Settings */}
        <AnimatedCard delay={700} style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <View style={styles.sectionIconContainer}>
              <Ionicons name="settings" size={20} color="#e53e3e" />
            </View>
            <Text style={styles.sectionTitle}>Account Settings</Text>
          </View>

          <View style={styles.settingsCard}>
            <TouchableOpacity
              style={styles.settingItem}
              onPress={() =>
                notification.info("Feature", "Edit profile coming soon!")
              }
            >
              <View style={styles.settingIconContainer}>
                <Ionicons name="person-outline" size={18} color="#e53e3e" />
              </View>
              <Text style={styles.settingText}>Edit Profile</Text>
              <Ionicons name="chevron-forward" size={16} color="#fed7d7" />
            </TouchableOpacity>

            <View style={styles.settingDivider} />

            <TouchableOpacity
              style={styles.settingItem}
              onPress={() =>
                notification.info("Feature", "Change password coming soon!")
              }
            >
              <View style={styles.settingIconContainer}>
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color="#e53e3e"
                />
              </View>
              <Text style={styles.settingText}>Change Password</Text>
              <Ionicons name="chevron-forward" size={16} color="#fed7d7" />
            </TouchableOpacity>

            <View style={styles.settingDivider} />

            <TouchableOpacity
              style={styles.settingItem}
              onPress={() =>
                notification.info(
                  "Feature",
                  "Notification settings coming soon!"
                )
              }
            >
              <View style={styles.settingIconContainer}>
                <Ionicons
                  name="notifications-outline"
                  size={18}
                  color="#e53e3e"
                />
              </View>
              <Text style={styles.settingText}>Notification Settings</Text>
              <Ionicons name="chevron-forward" size={16} color="#fed7d7" />
            </TouchableOpacity>

            <View style={styles.settingDivider} />

            <TouchableOpacity style={styles.settingItem} onPress={handleLogout}>
              <View style={styles.settingIconContainer}>
                <Ionicons name="log-out-outline" size={18} color="#dc2626" />
              </View>
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </View>
        </AnimatedCard>

        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Version 1.0.0</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1a202c",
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
    opacity: 0.08,
  },
  shape1: {
    width: 200,
    height: 200,
    backgroundColor: "#e53e3e",
    top: -50,
    right: -50,
  },
  shape2: {
    width: 150,
    height: 150,
    backgroundColor: "#fc8181",
    bottom: 200,
    left: -30,
  },
  shape3: {
    width: 100,
    height: 100,
    backgroundColor: "#feb2b2",
    top: height * 0.3,
    right: 50,
  },
  shape4: {
    width: 80,
    height: 80,
    backgroundColor: "#fed7d7",
    bottom: height * 0.5,
    right: -20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#1a202c",
  },
  loadingCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 16,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: "#a0aec0",
    fontWeight: "500",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 32,
  },
  profileHeaderCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  profileHeader: {
    alignItems: "center",
    padding: 24,
  },
  avatarContainer: {
    marginBottom: 16,
  },
  avatarWrapper: {
    position: "relative",
  },
  avatarText: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#e53e3e",
    color: "#fff",
    fontSize: 28,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 64,
    zIndex: 2,
  },
  avatarGlow: {
    position: "absolute",
    top: -6,
    left: -6,
    right: -6,
    bottom: -6,
    backgroundColor: "#e53e3e",
    borderRadius: 38,
    opacity: 0.2,
    zIndex: 1,
  },
  userName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1a202c",
    marginBottom: 4,
    textAlign: "center",
  },
  userEmail: {
    fontSize: 14,
    color: "#718096",
    marginBottom: 20,
    textAlign: "center",
  },
  statsContainer: {
    width: "100%",
  },
  statsRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    alignItems: "center",
    backgroundColor: "#f7fafc",
    borderRadius: 12,
    padding: 16,
  },
  statItem: {
    alignItems: "center",
    flex: 1,
  },
  statIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(229, 62, 62, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  statValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1a202c",
    marginBottom: 2,
  },
  statLabel: {
    fontSize: 10,
    color: "#718096",
    fontWeight: "500",
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: "#e2e8f0",
    marginHorizontal: 12,
  },
  sectionCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 20,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 6,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    paddingBottom: 12,
  },
  sectionIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(229, 62, 62, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1a202c",
  },
  inventoryCard: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  inventoryTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1a202c",
    marginBottom: 16,
  },
  gridHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 12,
    paddingHorizontal: 8,
  },
  gridHeaderText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4a5568",
    flex: 1,
    textAlign: "center",
  },
  inventoryGrid: {
    marginBottom: 20,
  },
  inventoryRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  inventoryCell: {
    flex: 1,
    marginHorizontal: 4,
  },
  inventoryItem: {
    backgroundColor: "#f7fafc",
    borderRadius: 10,
    padding: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    minHeight: 70,
    justifyContent: "center",
  },
  emptyCell: {
    backgroundColor: "transparent",
    borderRadius: 10,
    padding: 10,
    alignItems: "center",
    minHeight: 70,
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#f1f5f9",
    borderStyle: "dashed",
  },
  inventoryIcon: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  inventoryValue: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1a202c",
    marginBottom: 2,
  },
  inventoryLabel: {
    fontSize: 10,
    color: "#718096",
    fontWeight: "500",
  },
  inventoryForm: {
    borderTopWidth: 1,
    borderTopColor: "#e2e8f0",
    paddingTop: 20,
  },
  actionToggle: {
    flexDirection: "row",
    backgroundColor: "#f7fafc",
    borderRadius: 10,
    padding: 3,
    marginBottom: 20,
  },
  actionButton: {
    flex: 1,
    paddingVertical: 10,
    alignItems: "center",
    borderRadius: 7,
  },
  actionButtonActive: {
    backgroundColor: "#e53e3e",
    shadowColor: "#e53e3e",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  actionButtonText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#718096",
  },
  actionButtonTextActive: {
    color: "#fff",
  },
  formSectionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#4a5568",
    marginBottom: 10,
    marginTop: 6,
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
  updateButton: {
    backgroundColor: "#e53e3e",
    borderRadius: 12,
    height: 48,
    marginTop: 12,
    shadowColor: "#e53e3e",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    elevation: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  updateButtonContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  updateButtonText: {
    color: "#fff",
    fontSize: 14,
    fontWeight: "700",
  },
  settingsCard: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
  },
  settingIconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(229, 62, 62, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  settingText: {
    flex: 1,
    fontSize: 14,
    color: "#1a202c",
    fontWeight: "500",
  },
  settingDivider: {
    height: 1,
    backgroundColor: "#e2e8f0",
    marginLeft: 40,
  },
  logoutText: {
    flex: 1,
    fontSize: 14,
    color: "#dc2626",
    fontWeight: "600",
  },
  versionContainer: {
    alignItems: "center",
    paddingVertical: 16,
  },
  versionText: {
    fontSize: 10,
    color: "#a0aec0",
    fontWeight: "500",
  },
});

export default ProfileScreen;
