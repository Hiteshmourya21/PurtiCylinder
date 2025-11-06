"use client"
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch, ActivityIndicator, Alert } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "../../api/services"
import api from "../../api/api"
import { useAuth } from "../../context/AuthContext"
import { useLanguage } from "../../context/LanguageContext"
import Toast from "react-native-toast-message"

const UserProfileScreen = () => {
  const { user, logout } = useAuth()
  const { language, setLanguage, translations } = useLanguage()

  // Fetch profile data
  const { data: profile, isLoading } = useQuery({
    queryKey: [queryKeys.profile],
    queryFn: async () => {
      const response = await api.get("/users/profile")
      return response.data
    },
    onError : (error) => {
      Toast.show({
        type: "error",
        text1: "Profile Error",
        text2: error?.message || "Failed to load profile",
      })
    }
  })

  const handleLogout = () => {
    Alert.alert("Logout Confirmation", "Are you sure you want to logout?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", style: "destructive", onPress: logout },
    ])
  }

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "hi" : "en")
  }

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#FF6B35" />
        <Text style={styles.loadingText}>Loading profile...</Text>
      </View>
    )
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView style={styles.scrollView}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>{user?.name ? user.name.charAt(0).toUpperCase() : "U"}</Text>
          </View>
          <Text style={styles.userName}>{user?.name || "User"}</Text>
          <Text style={styles.userEmail}>{user?.email || ""}</Text>
          <View style={styles.profileBadge}>
            <Ionicons name="person" size={16} color="#FFFFFF" />
            <Text style={styles.profileBadgeText}>Customer</Text>
          </View>
        </View>

        {/* Quick Stats */}
        <View style={styles.quickStatsContainer}>
          <View style={styles.quickStatCard}>
            <Ionicons name="cube" size={24} color="#FF6B35" />
            <Text style={styles.quickStatValue}>
              {profile?.inventory?.filled
                ? Object.values(profile.inventory.filled).reduce((sum, val) => sum + val, 0)
                : 0}
            </Text>
            <Text style={styles.quickStatLabel}>Cylinders</Text>
          </View>
          <View style={styles.quickStatCard}>
            <Ionicons name="business" size={24} color="#27AE60" />
            <Text style={styles.quickStatValue}>1</Text>
            <Text style={styles.quickStatLabel}>Agency</Text>
          </View>
        </View>

        {/* Inventory Section */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Ionicons name="cube-outline" size={24} color="#FF6B35" />
            <Text style={styles.sectionTitle}>🔥 {translations.currentInventory}</Text>
          </View>

          {profile?.inventory ? (
            <View style={styles.inventoryContainer}>
              {/* Filled Cylinders */}
              <View style={styles.inventoryCard}>
                <View style={styles.inventoryCardHeader}>
                  <Ionicons name="checkmark-circle" size={20} color="#27AE60" />
                  <Text style={styles.inventoryTypeTitle}>Filled Cylinders</Text>
                </View>
                {Object.entries(profile.inventory.filled || {}).map(([type, qty]) => (
                  <View key={`filled-${type}`} style={styles.inventoryItem}>
                    <View style={styles.inventoryIconContainer}>
                      <Ionicons name="flame" size={20} color="#FFFFFF" />
                      <Text style={styles.cylinderTypeSize}>{type}kg</Text>
                    </View>
                    <View style={styles.inventoryDetails}>
                      <Text style={styles.inventoryValue}>{qty}</Text>
                      <Text style={styles.inventoryLabel}>{type}kg Cylinders</Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.inventoryCard}>
              <View style={styles.emptyInventoryContainer}>
                <Ionicons name="cube-outline" size={48} color="#BDC3C7" />
                <Text style={styles.inventoryNote}>No inventory available</Text>
                <Text style={styles.inventorySubNote}>{translations.inventoryNote}</Text>
              </View>
            </View>
          )}
        </View>

        {/* Agency Section */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Ionicons name="business-outline" size={24} color="#FF6B35" />
            <Text style={styles.sectionTitle}>🏢 {translations.agencyInfo}</Text>
          </View>
          <View style={styles.agencyCard}>
            <View style={styles.agencyItem}>
              <View style={styles.agencyIconContainer}>
                <Ionicons name="business" size={24} color="#FFFFFF" />
              </View>
              <View style={styles.agencyDetails}>
                <Text style={styles.agencyName}>{profile?.agency || translations.noAgency}</Text>
                <Text style={styles.agencySubtext}>Your gas supplier</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Settings Section */}
        <View style={styles.sectionContainer}>
          <View style={styles.sectionHeader}>
            <Ionicons name="settings-outline" size={24} color="#FF6B35" />
            <Text style={styles.sectionTitle}>⚙️ {translations.settings}</Text>
          </View>
          <View style={styles.settingsCard}>
            {/* Language Toggle */}
            <View style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <View style={styles.settingIconContainer}>
                  <Ionicons name="language" size={20} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.settingText}>{translations.language}</Text>
                  <Text style={styles.settingSubtext}>Choose your preferred language</Text>
                </View>
              </View>
              <View style={styles.languageToggle}>
                <TouchableOpacity
                  style={[styles.languageButton, language === "en" && styles.languageButtonActive]}
                  onPress={() => setLanguage("en")}
                >
                  <Text style={[styles.languageButtonText, language === "en" && styles.languageButtonTextActive]}>
                    EN
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.languageButton, language === "hi" && styles.languageButtonActive]}
                  onPress={() => setLanguage("hi")}
                >
                  <Text style={[styles.languageButtonText, language === "hi" && styles.languageButtonTextActive]}>
                    हिं
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Notifications Toggle */}
            <View style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconContainer, { backgroundColor: "#F39C12" }]}>
                  <Ionicons name="notifications" size={20} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.settingText}>{translations.notifications}</Text>
                  <Text style={styles.settingSubtext}>Get order updates</Text>
                </View>
              </View>
              <Switch
                trackColor={{ false: "#E9ECEF", true: "#FFE5D6" }}
                thumbColor="#FF6B35"
                value={true}
                // onValueChange={toggleNotifications}
              />
            </View>

            {/* Help & Support */}
            <TouchableOpacity style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconContainer, { backgroundColor: "#3498DB" }]}>
                  <Ionicons name="help-circle" size={20} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.settingText}>{translations.helpSupport}</Text>
                  <Text style={styles.settingSubtext}>Get help with your orders</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#BDC3C7" />
            </TouchableOpacity>

            {/* About */}
            <TouchableOpacity style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <View style={[styles.settingIconContainer, { backgroundColor: "#9B59B6" }]}>
                  <Ionicons name="information-circle" size={20} color="#FFFFFF" />
                </View>
                <View>
                  <Text style={styles.settingText}>{translations.about}</Text>
                  <Text style={styles.settingSubtext}>App version and info</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#BDC3C7" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Logout Button */}
        <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
          <Ionicons name="log-out" size={24} color="#FFFFFF" />
          <Text style={styles.logoutButtonText}>{translations.logout}</Text>
        </TouchableOpacity>

        <View style={styles.versionContainer}>
          <Text style={styles.versionText}>Gas Cylinder App v1.0.0</Text>
        </View>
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
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#F8F9FA",
  },
  loadingText: {
    marginTop: 15,
    fontSize: 18,
    color: "#7F8C8D",
    fontWeight: "500",
  },
  profileHeader: {
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 30,
    marginBottom: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 5,
  },
  avatarContainer: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#FF6B35",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 16,
    shadowColor: "#FF6B35",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  avatarText: {
    fontSize: 36,
    fontWeight: "bold",
    color: "#FFFFFF",
  },
  userName: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#2C3E50",
    marginBottom: 6,
  },
  userEmail: {
    fontSize: 16,
    color: "#7F8C8D",
    marginBottom: 12,
  },
  profileBadge: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#27AE60",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  profileBadgeText: {
    fontSize: 12,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginLeft: 4,
  },
  quickStatsContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  quickStatCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
    marginHorizontal: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  quickStatValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#2C3E50",
    marginVertical: 8,
  },
  quickStatLabel: {
    fontSize: 14,
    color: "#7F8C8D",
    fontWeight: "500",
  },
  sectionContainer: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "bold",
    marginLeft: 10,
    color: "#2C3E50",
  },
  inventoryContainer: {
    gap: 12,
  },
  inventoryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  inventoryCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  inventoryTypeTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginLeft: 8,
    color: "#2C3E50",
  },
  inventoryItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  inventoryIconContainer: {
    width: 60,
    height: 60,
    borderRadius: 30,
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
    fontSize: 12,
    fontWeight: "bold",
    color: "#FFFFFF",
    marginTop: 2,
  },
  inventoryDetails: {
    flex: 1,
  },
  inventoryValue: {
    fontSize: 24,
    fontWeight: "bold",
    color: "#2C3E50",
    marginBottom: 4,
  },
  inventoryLabel: {
    fontSize: 16,
    color: "#7F8C8D",
  },
  emptyInventoryContainer: {
    alignItems: "center",
    paddingVertical: 30,
  },
  inventoryNote: {
    fontSize: 18,
    color: "#7F8C8D",
    fontWeight: "600",
    marginTop: 12,
    marginBottom: 4,
  },
  inventorySubNote: {
    fontSize: 14,
    color: "#BDC3C7",
  },
  agencyCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  agencyItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  agencyIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#27AE60",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  agencyDetails: {
    flex: 1,
  },
  agencyName: {
    fontSize: 18,
    fontWeight: "600",
    color: "#2C3E50",
    marginBottom: 4,
  },
  agencySubtext: {
    fontSize: 14,
    color: "#7F8C8D",
  },
  settingsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
    overflow: "hidden",
  },
  settingItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#F8F9FA",
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
  },
  settingIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FF6B35",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  settingText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#2C3E50",
    marginBottom: 2,
  },
  settingSubtext: {
    fontSize: 14,
    color: "#7F8C8D",
  },
  languageToggle: {
    flexDirection: "row",
    borderWidth: 2,
    borderColor: "#E9ECEF",
    borderRadius: 12,
    overflow: "hidden",
  },
  languageButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: "#F8F9FA",
  },
  languageButtonActive: {
    backgroundColor: "#FF6B35",
  },
  languageButtonText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#7F8C8D",
  },
  languageButtonTextActive: {
    color: "#FFFFFF",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#E74C3C",
    padding: 18,
    borderRadius: 16,
    marginBottom: 20,
    shadowColor: "#E74C3C",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  logoutButtonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "bold",
    marginLeft: 8,
  },
  versionContainer: {
    alignItems: "center",
    marginBottom: 30,
  },
  versionText: {
    fontSize: 14,
    color: "#BDC3C7",
  },
})

export default UserProfileScreen
