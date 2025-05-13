"use client"
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, Switch, ActivityIndicator, Alert } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"
import { useQuery } from "@tanstack/react-query"
import { queryKeys } from "../../api/services"
import api from "../../api/api"
import { useAuth } from "../../context/AuthContext"
import { useLanguage } from "../../context/LanguageContext"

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
  })

  const handleLogout = () => {
    Alert.alert(translations.logoutConfirm, translations.logoutMessage, [
      { text: translations.cancel, style: "cancel" },
      { text: translations.logout, onPress: logout, style: "destructive" },
    ])
  }

  const toggleLanguage = () => {
    setLanguage(language === "en" ? "hi" : "en")
  }

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#3b82f6" />
        <Text style={styles.loadingText}>{translations.loading}</Text>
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
        </View>

        {/* Inventory Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>{translations.currentInventory}</Text>

          {profile?.inventory ? (
            <View style={styles.inventoryTabsContainer}>
              {/* Filled Cylinders */}
              <View style={styles.inventoryCard}>
                <Text style={styles.inventoryTypeTitle}>{translations.filledCylinders}</Text>
                {Object.entries(profile.inventory.filled || {}).map(([type, qty]) => (
                  <View key={`filled-${type}`} style={styles.inventoryItem}>
                    <View style={[styles.inventoryIconContainer, { backgroundColor: "#e6f0ff" }]}>
                      <Text style={styles.cylinderTypeSize}>{type}</Text>
                    </View>
                    <View>
                      <Text style={styles.inventoryValue}>{qty}</Text>
                      <Text style={styles.inventoryLabel}>
                        {type}kg {translations.cylinders}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              {/* Empty Cylinders */}
              <View style={styles.inventoryCard}>
                <Text style={styles.inventoryTypeTitle}>{translations.emptyCylinders}</Text>
                {Object.entries(profile.inventory.empty || {}).map(([type, qty]) => (
                  <View key={`empty-${type}`} style={styles.inventoryItem}>
                    <View style={[styles.inventoryIconContainer, { backgroundColor: "#fef3c7" }]}>
                      <Text style={[styles.cylinderTypeSize, { color: "#d97706" }]}>{type}</Text>
                    </View>
                    <View>
                      <Text style={styles.inventoryValue}>{qty}</Text>
                      <Text style={styles.inventoryLabel}>
                        {type}kg {translations.cylinders}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>
          ) : (
            <View style={styles.inventoryCard}>
              <Text style={styles.inventoryNote}>{translations.noInventory}</Text>
            </View>
          )}
        </View>

        {/* Agency Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>{translations.agencyInfo}</Text>
          <View style={styles.agencyCard}>
            <View style={styles.agencyItem}>
              <Ionicons name="business-outline" size={24} color="#3b82f6" />
              <Text style={styles.agencyName}>{profile?.agency || translations.noAgency}</Text>
            </View>
          </View>
        </View>

        {/* Settings Section */}
        <View style={styles.sectionContainer}>
          <Text style={styles.sectionTitle}>{translations.settings}</Text>
          <View style={styles.settingsCard}>
            {/* Language Toggle */}
            <View style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <Ionicons name="language-outline" size={24} color="#3b82f6" />
                <Text style={styles.settingText}>{translations.language}</Text>
              </View>
              <View style={styles.languageToggle}>
                <TouchableOpacity
                  style={[styles.languageButton, language === "en" && styles.languageButtonActive]}
                  onPress={() => setLanguage("en")}
                >
                  <Text style={[styles.languageButtonText, language === "en" && styles.languageButtonTextActive]}>
                    English
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.languageButton, language === "hi" && styles.languageButtonActive]}
                  onPress={() => setLanguage("hi")}
                >
                  <Text style={[styles.languageButtonText, language === "hi" && styles.languageButtonTextActive]}>
                    हिंदी
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Notifications Toggle */}
            <View style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <Ionicons name="notifications-outline" size={24} color="#3b82f6" />
                <Text style={styles.settingText}>{translations.notifications}</Text>
              </View>
              <Switch
                trackColor={{ false: "#e5e7eb", true: "#bfdbfe" }}
                thumbColor={"#3b82f6"}
                value={true}
                // onValueChange={toggleNotifications}
              />
            </View>

            {/* Help & Support */}
            <TouchableOpacity style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <Ionicons name="help-circle-outline" size={24} color="#3b82f6" />
                <Text style={styles.settingText}>{translations.helpSupport}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#9ca3af" />
            </TouchableOpacity>

            {/* About */}
            <TouchableOpacity style={styles.settingItem}>
              <View style={styles.settingLeft}>
                <Ionicons name="information-circle-outline" size={24} color="#3b82f6" />
                <Text style={styles.settingText}>{translations.about}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color="#9ca3af" />
            </TouchableOpacity>

            {/* Logout Button */}
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color="white" />
              <Text style={styles.logoutButtonText}>{translations.logout}</Text>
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
  container: {
    flex: 1,
    backgroundColor: "#f5f5f5",
  },
  scrollView: {
    flex: 1,
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: "#666",
  },
  profileHeader: {
    alignItems: "center",
    backgroundColor: "white",
    borderRadius: 10,
    padding: 20,
    marginBottom: 16,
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
    marginBottom: 10,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: "bold",
    color: "white",
  },
  userName: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
    marginBottom: 5,
  },
  userEmail: {
    fontSize: 14,
    color: "#666",
  },
  sectionContainer: {
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#333",
  },
  inventoryTabsContainer: {
    gap: 12,
  },
  inventoryCard: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
    marginBottom: 8,
  },
  inventoryTypeTitle: {
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 12,
    color: "#333",
  },
  inventoryItem: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  inventoryIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 15,
  },
  cylinderTypeSize: {
    fontSize: 16,
    fontWeight: "bold",
    color: "#3b82f6",
  },
  inventoryValue: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#333",
  },
  inventoryLabel: {
    fontSize: 14,
    color: "#666",
  },
  inventoryNote: {
    fontSize: 14,
    color: "#666",
    fontStyle: "italic",
    textAlign: "center",
    padding: 20,
  },
  agencyCard: {
    backgroundColor: "white",
    borderRadius: 10,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  agencyItem: {
    flexDirection: "row",
    alignItems: "center",
  },
  agencyName: {
    fontSize: 16,
    color: "#333",
    marginLeft: 10,
  },
  settingsCard: {
    backgroundColor: "white",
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
    justifyContent: "space-between",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#f3f4f6",
  },
  settingLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  settingText: {
    fontSize: 16,
    color: "#333",
    marginLeft: 10,
  },
  languageToggle: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: "#e5e7eb",
    borderRadius: 8,
    overflow: "hidden",
  },
  languageButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: "#f9fafb",
  },
  languageButtonActive: {
    backgroundColor: "#3b82f6",
  },
  languageButtonText: {
    fontSize: 14,
    color: "#666",
  },
  languageButtonTextActive: {
    color: "white",
    fontWeight: "bold",
  },
  logoutButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#ef4444",
    padding: 16,
    borderBottomLeftRadius: 10,
    borderBottomRightRadius: 10,
  },
  logoutButtonText: {
    color: "white",
    fontSize: 16,
    fontWeight: "bold",
    marginLeft: 8,
  },
  versionContainer: {
    alignItems: "center",
    marginTop: 20,
    marginBottom: 20,
  },
  versionText: {
    fontSize: 14,
    color: "#9ca3af",
  },
})

export default UserProfileScreen
