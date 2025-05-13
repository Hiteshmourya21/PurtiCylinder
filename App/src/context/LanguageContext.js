"use client"

import { createContext, useContext, useState, useEffect } from "react"
import AsyncStorage from "@react-native-async-storage/async-storage"

// English translations
const enTranslations = {
  // General
  loading: "Loading...",
  success: "Success",
  error: "Error",
  ok: "OK",
  cancel: "Cancel",

  // Dashboard
  welcome: "Welcome to Gas Delivery",
  totalCylinders: "Total Cylinders",
  totalOrders: "Total Orders",
  weeklyUsage: "Weekly Usage",
  monthlyUsage: "Monthly Usage",
  recentOrders: "Recent Orders",
  noOrders: "No orders found",
  placeOrder: "Place Order",
  orderId: "Order ID",
  pending: "Pending",
  quantity: "Quantity",

  // Orders
  placeNewOrder: "Place New Order",
  placeOrderDescription: "Select the number of cylinders you want to order",
  selectQuantity: "Select Quantity",
  orderHistory: "Order History",
  confirmOrder: "Confirm Order",
  orderConfirmMessage: "Are you sure you want to order",
  cylinders: "Cylinders",
  orderPlacedSuccess: "Your order has been placed successfully",
  orderPlacedError: "Failed to place order. Please try again.",
  quantityError: "Please select at least 1 cylinder",

  // Profile
  currentInventory: "Current Inventory",
  inventoryNote: "Your current inventory is based on your order history",
  agencyInfo: "Agency Information",
  noAgency: "No agency assigned",
  settings: "Settings",
  language: "Language",
  notifications: "Notifications",
  helpSupport: "Help & Support",
  about: "About",
  logout: "Logout",
  logoutConfirm: "Confirm Logout",
  logoutMessage: "Are you sure you want to logout?",
}

// Hindi translations
const hiTranslations = {
  // General
  loading: "लोड हो रहा है...",
  success: "सफलता",
  error: "त्रुटि",
  ok: "ठीक है",
  cancel: "रद्द करें",

  // Dashboard
  welcome: "गैस डिलीवरी में आपका स्वागत है",
  totalCylinders: "कुल सिलेंडर",
  totalOrders: "कुल ऑर्डर",
  weeklyUsage: "साप्ताहिक उपयोग",
  monthlyUsage: "मासिक उपयोग",
  recentOrders: "हाल के ऑर्डर",
  noOrders: "कोई ऑर्डर नहीं मिला",
  placeOrder: "ऑर्डर करें",
  orderId: "ऑर्डर आईडी",
  pending: "अपूर्ण",
  quantity: "मात्रा",

  // Orders
  placeNewOrder: "नया ऑर्डर करें",
  placeOrderDescription: "आप जितने सिलेंडर ऑर्डर करना चाहते हैं, उतने चुनें",
  selectQuantity: "मात्रा चुनें",
  orderHistory: "ऑर्डर इतिहास",
  confirmOrder: "ऑर्डर की पुष्टि करें",
  orderConfirmMessage: "क्या आप वाकई ऑर्डर करना चाहते हैं",
  cylinders: "सिलेंडर",
  orderPlacedSuccess: "आपका ऑर्डर सफलतापूर्वक दर्ज कर लिया गया है",
  orderPlacedError: "ऑर्डर करने में विफल। कृपया पुनः प्रयास करें।",
  quantityError: "कृपया कम से कम 1 सिलेंडर चुनें",

  // Profile
  currentInventory: "वर्तमान इन्वेंटरी",
  inventoryNote: "आपकी वर्तमान इन्वेंटरी आपके ऑर्डर इतिहास पर आधारित है",
  agencyInfo: "एजेंसी जानकारी",
  noAgency: "कोई एजेंसी नहीं मिली",
  settings: "सेटिंग्स",
  language: "भाषा",
  notifications: "सूचनाएं",
  helpSupport: "सहायता और समर्थन",
  about: "के बारे में",
  logout: "लॉग आउट",
  logoutConfirm: "लॉगआउट की पुष्टि करें",
  logoutMessage: "क्या आप वाकई लॉगआउट करना चाहते हैं?",
}

const LanguageContext = createContext()

export const LanguageProvider = ({ children }) => {
  const [language, setLanguage] = useState("en")
  const [translations, setTranslations] = useState(enTranslations)

  // Load saved language preference
  useEffect(() => {
    const loadLanguage = async () => {
      try {
        const savedLanguage = await AsyncStorage.getItem("language")
        if (savedLanguage) {
          setLanguage(savedLanguage)
        }
      } catch (error) {
        console.error("Failed to load language preference:", error)
      }
    }

    loadLanguage()
  }, [])

  // Update translations when language changes
  useEffect(() => {
    setTranslations(language === "en" ? enTranslations : hiTranslations)

    // Save language preference
    const saveLanguage = async () => {
      try {
        await AsyncStorage.setItem("language", language)
      } catch (error) {
        console.error("Failed to save language preference:", error)
      }
    }

    saveLanguage()
  }, [language])

  return <LanguageContext.Provider value={{ language, setLanguage, translations }}>{children}</LanguageContext.Provider>
}

export const useLanguage = () => {
  const context = useContext(LanguageContext)
  if (!context) {
    throw new Error("useLanguage must be used within a LanguageProvider")
  }
  return context
}
