"use client";

import { useState, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Dimensions,
  TouchableOpacity,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";

const { width } = Dimensions.get("window");

let notificationId = 0;

class NotificationManager {
  static instance = null;

  static getInstance() {
    if (!NotificationManager.instance) {
      NotificationManager.instance = new NotificationManager();
    }
    return NotificationManager.instance;
  }

  constructor() {
    this.notifications = [];
    this.listeners = [];
  }

  addListener(callback) {
    this.listeners.push(callback);
  }

  removeListener(callback) {
    this.listeners = this.listeners.filter((listener) => listener !== callback);
  }

  notify() {
    this.listeners.forEach((callback) => callback(this.notifications));
  }

  show(type, title, message, duration = 4000) {
    const id = ++notificationId;
    const notification = { id, type, title, message, duration };

    this.notifications.push(notification);
    this.notify();

    setTimeout(() => {
      this.hide(id);
    }, duration);

    return id;
  }

  hide(id) {
    this.notifications = this.notifications.filter((n) => n.id !== id);
    this.notify();
  }

  success(title, message) {
    return this.show("success", title, message);
  }

  error(title, message) {
    return this.show("error", title, message);
  }

  info(title, message) {
    return this.show("info", title, message);
  }

  warning(title, message) {
    return this.show("warning", title, message);
  }
}

const NotificationItem = ({ notification, onHide }) => {
  const slideAnim = new Animated.Value(-width);
  const opacityAnim = new Animated.Value(0);

  useEffect(() => {
    // Slide in animation
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleHide = () => {
    Animated.parallel([
      Animated.timing(slideAnim, {
        toValue: -width,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onHide(notification.id);
    });
  };

  const getNotificationStyle = () => {
    switch (notification.type) {
      case "success":
        return {
          backgroundColor: "rgba(34, 197, 94, 0.95)",
          borderLeftColor: "#22c55e",
        };
      case "error":
        return {
          backgroundColor: "rgba(239, 68, 68, 0.95)",
          borderLeftColor: "#ef4444",
        };
      case "warning":
        return {
          backgroundColor: "rgba(245, 158, 11, 0.95)",
          borderLeftColor: "#f59e0b",
        };
      case "info":
      default:
        return {
          backgroundColor: "rgba(99, 102, 241, 0.95)",
          borderLeftColor: "#6366f1",
        };
    }
  };

  const getIcon = () => {
    switch (notification.type) {
      case "success":
        return "checkmark-circle";
      case "error":
        return "close-circle";
      case "warning":
        return "warning";
      case "info":
      default:
        return "information-circle";
    }
  };

  return (
    <Animated.View
      style={[
        styles.notificationContainer,
        getNotificationStyle(),
        {
          transform: [{ translateX: slideAnim }],
          opacity: opacityAnim,
        },
      ]}
    >
      <View style={styles.notificationContent}>
        <Ionicons
          name={getIcon()}
          size={24}
          color="#fff"
          style={styles.notificationIcon}
        />
        <View style={styles.notificationText}>
          <Text style={styles.notificationTitle}>{notification.title}</Text>
          {notification.message && (
            <Text style={styles.notificationMessage}>
              {notification.message}
            </Text>
          )}
        </View>
        <TouchableOpacity onPress={handleHide} style={styles.closeButton}>
          <Ionicons name="close" size={20} color="#fff" />
        </TouchableOpacity>
      </View>
    </Animated.View>
  );
};

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    const manager = NotificationManager.getInstance();

    const handleNotifications = (newNotifications) => {
      setNotifications([...newNotifications]);
    };

    manager.addListener(handleNotifications);

    return () => {
      manager.removeListener(handleNotifications);
    };
  }, []);

  const handleHide = (id) => {
    const manager = NotificationManager.getInstance();
    manager.hide(id);
  };

  return (
    <View style={styles.container}>
      {children}
      <View style={styles.notificationsContainer}>
        {notifications.map((notification) => (
          <NotificationItem
            key={notification.id}
            notification={notification}
            onHide={handleHide}
          />
        ))}
      </View>
    </View>
  );
};

export const useNotification = () => {
  const manager = NotificationManager.getInstance();

  return {
    success: (title, message) => manager.success(title, message),
    error: (title, message) => manager.error(title, message),
    info: (title, message) => manager.info(title, message),
    warning: (title, message) => manager.warning(title, message),
  };
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  notificationsContainer: {
    position: "absolute",
    top: 60,
    left: 0,
    right: 0,
    zIndex: 9999,
    paddingHorizontal: 16,
  },
  notificationContainer: {
    borderRadius: 12,
    marginBottom: 8,
    borderLeftWidth: 4,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  notificationContent: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
  },
  notificationIcon: {
    marginRight: 12,
  },
  notificationText: {
    flex: 1,
  },
  notificationTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    marginBottom: 2,
  },
  notificationMessage: {
    color: "rgba(255, 255, 255, 0.9)",
    fontSize: 14,
  },
  closeButton: {
    padding: 4,
  },
});
