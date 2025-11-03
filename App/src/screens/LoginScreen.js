"use client";

import { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Dimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import { Ionicons } from "@expo/vector-icons";
import Toast from "react-native-toast-message";
// import { LinearGradient } from "expo-linear-gradient";

const { width, height } = Dimensions.get("window");

const LoginScreen = ({ navigation }) => {
  const [email, setEmail] = useState("hitesh@delivery.com");
  const [password, setPassword] = useState("123456");
  const [role, setRole] = useState("delivery_agent");
  const [showPassword, setShowPassword] = useState(false);
  const [emailFocused, setEmailFocused] = useState(false);
  const [passwordFocused, setPasswordFocused] = useState(false);
  const { login, loading, error } = useAuth();

  const handleLogin = async () => {
    if (!email || !password) {
      Toast.show({
        type: "error",
        text1: "Missing fields",
        text2: "Please enter both email and password",
      });
      return;
    }

    const success = await login(email, password, role);
    if (!success && error) {
      Toast.show({
        type: "error",
        text1: "Login Failed",
        text2: error,
      });
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Animated Background */}
      <View style={styles.backgroundContainer}>
        <View style={[styles.floatingShape, styles.shape1]} />
        <View style={[styles.floatingShape, styles.shape2]} />
        <View style={[styles.floatingShape, styles.shape3]} />
        <View style={[styles.floatingShape, styles.shape4]} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.keyboardAvoidingView}
      >
        <ScrollView
          contentContainerStyle={styles.scrollView}
          showsVerticalScrollIndicator={false}
        >
          {/* Header Section with Gradient */}
          <View style={styles.headerSection}>
            <View style={styles.logoContainer}>
              <View style={styles.logoWrapper}>
                <Image
                  source={require("../../assets/logo.png")}
                  style={styles.logo}
                  resizeMode="contain"
                />
                <View style={styles.logoGlow} />
              </View>
              <Text style={styles.appName}>GasFlow Pro</Text>
              <Text style={styles.appSubtitle}>Next-Gen Delivery Platform</Text>
            </View>
          </View>

          {/* Main Form Card */}
          <View style={styles.formCard}>
            <View style={styles.cardHeader}>
              <View style={styles.headerLine} />
              <Text style={styles.welcomeTitle}>Welcome Back</Text>
              <Text style={styles.welcomeSubtitle}>
                Sign in to access your dashboard
              </Text>
            </View>

            {/* Role Selection with Modern Design */}
            <View style={styles.roleSection}>
              <Text style={styles.sectionTitle}>Account Type</Text>
              <View style={styles.roleContainer}>
                <TouchableOpacity
                  style={[
                    styles.roleCard,
                    role === "delivery_agent" && styles.roleCardActive,
                  ]}
                  onPress={() => setRole("delivery_agent")}
                  activeOpacity={0.8}
                >
                  <View style={styles.roleIconContainer}>
                    <Ionicons
                      name="bicycle"
                      size={24}
                      color={role === "delivery_agent" ? "#fff" : "#6366f1"}
                    />
                  </View>
                  <Text
                    style={[
                      styles.roleTitle,
                      role === "delivery_agent" && styles.roleTitleActive,
                    ]}
                  >
                    Delivery Agent
                  </Text>
                  <Text
                    style={[
                      styles.roleSubtitle,
                      role === "delivery_agent" && styles.roleSubtitleActive,
                    ]}
                  >
                    Field Operations
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.roleCard,
                    role === "consumer" && styles.roleCardActive,
                  ]}
                  onPress={() => setRole("consumer")}
                  activeOpacity={0.8}
                >
                  <View style={styles.roleIconContainer}>
                    <Ionicons
                      name="person"
                      size={24}
                      color={role === "consumer" ? "#fff" : "#6366f1"}
                    />
                  </View>
                  <Text
                    style={[
                      styles.roleTitle,
                      role === "consumer" && styles.roleTitleActive,
                    ]}
                  >
                    Consumer
                  </Text>
                  <Text
                    style={[
                      styles.roleSubtitle,
                      role === "consumer" && styles.roleSubtitleActive,
                    ]}
                  >
                    Customer Portal
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {/* Email Input with Floating Label */}
            <View style={styles.inputSection}>
              <Text style={styles.sectionTitle}>Credentials</Text>

              <View style={styles.inputGroup}>
                <View
                  style={[
                    styles.inputContainer,
                    emailFocused && styles.inputContainerFocused,
                  ]}
                >
                  <View style={styles.inputIconWrapper}>
                    <Ionicons
                      name="mail"
                      size={20}
                      color={emailFocused ? "#6366f1" : "#94a3b8"}
                    />
                  </View>
                  <View style={styles.inputContent}>
                    <Text
                      style={[
                        styles.inputLabel,
                        emailFocused && styles.inputLabelFocused,
                      ]}
                    >
                      Email Address
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={email}
                      onChangeText={setEmail}
                      keyboardType="email-address"
                      autoCapitalize="none"
                      onFocus={() => setEmailFocused(true)}
                      onBlur={() => setEmailFocused(false)}
                    />
                  </View>
                </View>
              </View>

              <View style={styles.inputGroup}>
                <View
                  style={[
                    styles.inputContainer,
                    passwordFocused && styles.inputContainerFocused,
                  ]}
                >
                  <View style={styles.inputIconWrapper}>
                    <Ionicons
                      name="lock-closed"
                      size={20}
                      color={passwordFocused ? "#6366f1" : "#94a3b8"}
                    />
                  </View>
                  <View style={styles.inputContent}>
                    <Text
                      style={[
                        styles.inputLabel,
                        passwordFocused && styles.inputLabelFocused,
                      ]}
                    >
                      Password
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={password}
                      onChangeText={setPassword}
                      secureTextEntry={!showPassword}
                      onFocus={() => setPasswordFocused(true)}
                      onBlur={() => setPasswordFocused(false)}
                    />
                  </View>
                  <TouchableOpacity
                    onPress={() => setShowPassword(!showPassword)}
                    style={styles.eyeButton}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off" : "eye"}
                      size={20}
                      color={passwordFocused ? "#6366f1" : "#94a3b8"}
                    />
                  </TouchableOpacity>
                </View>
              </View>
            </View>

            {/* Login Button with Gradient */}
            <TouchableOpacity
              style={[
                styles.loginButton,
                loading && styles.loginButtonDisabled,
              ]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.9}
            >
              <View style={styles.loginButtonContent}>
                {loading ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <>
                    <Text style={styles.loginButtonText}>Sign In</Text>
                    <Ionicons name="arrow-forward" size={20} color="#fff" />
                  </>
                )}
              </View>
            </TouchableOpacity>

            {/* Footer Links */}
            <View style={styles.cardFooter}>
              <TouchableOpacity style={styles.forgotPassword}>
                <Text style={styles.forgotPasswordText}>
                  Forgot your password?
                </Text>
              </TouchableOpacity>

              <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>or</Text>
                <View style={styles.dividerLine} />
              </View>

              <TouchableOpacity style={styles.helpButton}>
                <Ionicons name="help-circle" size={18} color="#6366f1" />
                <Text style={styles.helpButtonText}>Need Help?</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Bottom Info */}
          <View style={styles.bottomInfo}>
            <Text style={styles.versionText}>Version 2.1.0</Text>
            <Text style={styles.copyrightText}>
              © 2024 GasFlow Pro. All rights reserved.
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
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
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flexGrow: 1,
    paddingHorizontal: 20,
  },
  headerSection: {
    paddingTop: 60,
    paddingBottom: 40,
    alignItems: "center",
  },
  logoContainer: {
    alignItems: "center",
  },
  logoWrapper: {
    position: "relative",
    marginBottom: 24,
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: 20,
    zIndex: 2,
  },
  logoGlow: {
    position: "absolute",
    top: -10,
    left: -10,
    right: -10,
    bottom: -10,
    backgroundColor: "#6366f1",
    borderRadius: 30,
    opacity: 0.2,
    zIndex: 1,
  },
  appName: {
    fontSize: 32,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 8,
    fontFamily: Platform.select({
      ios: "Avenir-Black",
      android: "sans-serif-medium",
    }),
    letterSpacing: -1,
  },
  appSubtitle: {
    fontSize: 16,
    color: "#94a3b8",
    fontWeight: "500",
    letterSpacing: 1,
  },
  formCard: {
    backgroundColor: "rgba(255, 255, 255, 0.95)",
    borderRadius: 24,
    padding: 28,
    marginBottom: 32,
    backdropFilter: "blur(20px)",
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 20,
    },
    shadowOpacity: 0.25,
    shadowRadius: 25,
    elevation: 15,
  },
  cardHeader: {
    alignItems: "center",
    marginBottom: 32,
  },
  headerLine: {
    width: 60,
    height: 4,
    backgroundColor: "#6366f1",
    borderRadius: 2,
    marginBottom: 20,
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 8,
    fontFamily: Platform.select({
      ios: "Avenir-Heavy",
      android: "sans-serif-medium",
    }),
  },
  welcomeSubtitle: {
    fontSize: 16,
    color: "#64748b",
    fontWeight: "400",
    textAlign: "center",
  },
  roleSection: {
    marginBottom: 32,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 16,
    letterSpacing: 0.5,
  },
  roleContainer: {
    flexDirection: "row",
    gap: 12,
  },
  roleCard: {
    flex: 1,
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    padding: 20,
    alignItems: "center",
    borderWidth: 2,
    borderColor: "transparent",
  },
  roleCardActive: {
    backgroundColor: "#6366f1",
    borderColor: "#4f46e5",
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  roleIconContainer: {
    width: 48,
    height: 48,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  roleTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 4,
    textAlign: "center",
  },
  roleTitleActive: {
    color: "#fff",
  },
  roleSubtitle: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
  },
  roleSubtitleActive: {
    color: "rgba(255, 255, 255, 0.8)",
  },
  inputSection: {
    marginBottom: 32,
  },
  inputGroup: {
    marginBottom: 20,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderRadius: 16,
    borderWidth: 2,
    borderColor: "#e2e8f0",
    minHeight: 64,
    paddingHorizontal: 16,
  },
  inputContainerFocused: {
    borderColor: "#6366f1",
    backgroundColor: "#fff",
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  inputIconWrapper: {
    width: 40,
    alignItems: "center",
  },
  inputContent: {
    flex: 1,
    paddingVertical: 8,
  },
  inputLabel: {
    fontSize: 12,
    color: "#94a3b8",
    fontWeight: "500",
    marginBottom: 4,
    letterSpacing: 0.5,
  },
  inputLabelFocused: {
    color: "#6366f1",
  },
  input: {
    fontSize: 16,
    color: "#1e293b",
    fontWeight: "500",
    paddingVertical: 0,
  },
  eyeButton: {
    padding: 8,
  },
  loginButton: {
    backgroundColor: "#6366f1",
    borderRadius: 16,
    height: 56,
    marginBottom: 24,
    shadowColor: "#6366f1",
    shadowOffset: {
      width: 0,
      height: 8,
    },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 8,
  },
  loginButtonDisabled: {
    backgroundColor: "#94a3b8",
    shadowOpacity: 0,
  },
  loginButtonContent: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  loginButtonText: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  cardFooter: {
    alignItems: "center",
  },
  forgotPassword: {
    paddingVertical: 12,
  },
  forgotPasswordText: {
    color: "#6366f1",
    fontSize: 15,
    fontWeight: "600",
  },
  divider: {
    flexDirection: "row",
    alignItems: "center",
    marginVertical: 20,
    width: "100%",
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: "#e2e8f0",
  },
  dividerText: {
    color: "#94a3b8",
    fontSize: 14,
    paddingHorizontal: 16,
    fontWeight: "500",
  },
  helpButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 12,
  },
  helpButtonText: {
    color: "#6366f1",
    fontSize: 15,
    fontWeight: "500",
  },
  bottomInfo: {
    alignItems: "center",
    paddingBottom: 40,
  },
  versionText: {
    color: "#64748b",
    fontSize: 12,
    fontWeight: "500",
    marginBottom: 4,
  },
  copyrightText: {
    color: "#475569",
    fontSize: 11,
    textAlign: "center",
  },
});

export default LoginScreen;
