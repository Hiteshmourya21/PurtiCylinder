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
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useAuth } from "../context/AuthContext";
import { getProfile, updateInventory } from "../api/services";

const ProfileScreen = () => {
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [inventoryData, setInventoryData] = useState({
    filledCylinders: "",
    emptyCylinders: "",
  });
  const [updating, setUpdating] = useState(false);

  const fetchProfile = async () => {
    try {
      setError(null);
      const response = await getProfile();
      setProfile(response.data);
    } catch (error) {
      console.error("Error fetching profile:", error);
      setError("Failed to load profile data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, []);

  const handleInventoryChange = (name, value) => {
    setInventoryData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleUpdateInventory = async () => {
    if (!inventoryData.filledCylinders && !inventoryData.emptyCylinders) {
      Alert.alert("Error", "Please enter at least one value");
      return;
    }

    try {
      setUpdating(true);
      const data = {
        filledCylinders: inventoryData.filledCylinders
          ? Number.parseInt(inventoryData.filledCylinders)
          : 0,
        emptyCylinders: inventoryData.emptyCylinders
          ? Number.parseInt(inventoryData.emptyCylinders)
          : 0,
      };

      await updateInventory(data);

      Alert.alert("Success", "Inventory updated successfully", [
        { text: "OK" },
      ]);

      // Clear form
      setInventoryData({
        filledCylinders: "",
        emptyCylinders: "",
      });

      // Refresh profile data
      fetchProfile();
    } catch (error) {
      console.error("Error updating inventory:", error);
      Alert.alert("Error", "Failed to update inventory");
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Confirm Logout", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", onPress: logout, style: "destructive" },
    ]);
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["right", "left"]}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>
              {user?.name ? user.name.charAt(0).toUpperCase() : "D"}
            </Text>
          </View>
          <Text style={styles.userName}>{user?.name || "Delivery Agent"}</Text>
          <Text style={styles.userEmail}>
            {user?.email || "agent@example.com"}
          </Text>

          {profile?.deliveryStats && (
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {profile.deliveryStats.totalDeliveries || 0}
                </Text>
                <Text style={styles.statLabel}>Deliveries</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {profile.deliveryStats.totalCylinders || 0}
                </Text>
                <Text style={styles.statLabel}>Cylinders</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Text style={styles.statValue}>
                  {profile.deliveryStats.rating || "4.8"}
                </Text>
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
              <View style={styles.inventoryRow}>
                <View style={styles.inventoryItem}>
                  <View
                    style={[
                      styles.inventoryIcon,
                      { backgroundColor: "#e0f2fe" },
                    ]}
                  >
                    <Ionicons name="cube" size={24} color="#3b82f6" />
                  </View>
                  <View>
                    <Text style={styles.inventoryValue}>
                      {profile?.inventory?.filledCylinders || 0}
                    </Text>
                    <Text style={styles.inventoryLabel}>Filled Cylinders</Text>
                  </View>
                </View>

                <View style={styles.inventoryItem}>
                  <View
                    style={[
                      styles.inventoryIcon,
                      { backgroundColor: "#fef3c7" },
                    ]}
                  >
                    <Ionicons name="cube-outline" size={24} color="#f59e0b" />
                  </View>
                  <View>
                    <Text style={styles.inventoryValue}>
                      {profile?.inventory?.emptyCylinders || 0}
                    </Text>
                    <Text style={styles.inventoryLabel}>Empty Cylinders</Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={styles.inventoryForm}>
              <Text style={styles.inventoryTitle}>Update Inventory</Text>

              <View style={styles.inputRow}>
                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Filled Cylinders</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0"
                    value={inventoryData.filledCylinders}
                    onChangeText={(value) =>
                      handleInventoryChange("filledCylinders", value)
                    }
                    keyboardType="numeric"
                  />
                </View>

                <View style={styles.inputContainer}>
                  <Text style={styles.inputLabel}>Empty Cylinders</Text>
                  <TextInput
                    style={styles.input}
                    placeholder="0"
                    value={inventoryData.emptyCylinders}
                    onChangeText={(value) =>
                      handleInventoryChange("emptyCylinders", value)
                    }
                    keyboardType="numeric"
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.updateButton}
                onPress={handleUpdateInventory}
                disabled={updating}
              >
                {updating ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={styles.updateButtonText}>Update Inventory</Text>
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
              <Ionicons
                name="chevron-forward"
                size={20}
                color="#ccc"
                style={styles.settingArrow}
              />
            </TouchableOpacity>

            <TouchableOpacity style={styles.settingItem}>
              <Ionicons name="lock-closed-outline" size={20} color="#666" />
              <Text style={styles.settingText}>Change Password</Text>
              <Ionicons
                name="chevron-forward"
                size={20}
                color="#ccc"
                style={styles.settingArrow}
              />
            </TouchableOpacity>

            <TouchableOpacity style={styles.settingItem}>
              <Ionicons name="notifications-outline" size={20} color="#666" />
              <Text style={styles.settingText}>Notification Settings</Text>
              <Ionicons
                name="chevron-forward"
                size={20}
                color="#ccc"
                style={styles.settingArrow}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.settingItem, styles.logoutItem]}
              onPress={handleLogout}
            >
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
  );
};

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
});

export default ProfileScreen;
