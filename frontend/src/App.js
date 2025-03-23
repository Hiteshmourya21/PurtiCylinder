import "./App.css";
import { useQuery } from "@tanstack/react-query";
import { Toaster } from "react-hot-toast";
import { Navigate, Route, Routes } from "react-router-dom";

import Layout from "./components/Layout";
import Dashboard from "./pages/Dashboard";
import DeliveryAgents from "./pages/DeliveryAgents";
import Customers from "./pages/Customers";
import Orders from "./pages/Orders";
import Inventory from "./pages/Inventory";
import { axiosInstance } from "./lib/axios";
import AdminLoginPage from "./pages/auth/AdminLoginPage";

function App() {
  const { data: authAdmin, isLoading } = useQuery({
    queryKey: ["authAdmin"],
    queryFn: async () => {
      const res = await axiosInstance.get("/auth/me");
      return res.data;
    },
    retry: false, // Prevent unnecessary retries if the user is not authenticated
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen">
        Loading...
      </div>
    );
  }

  return (
    <>
      <Routes>
        <Route
          path="/admin/login"
          element={authAdmin ? <Navigate to="/" replace /> : <AdminLoginPage />}
        />
        <Route
          path="/"
          element={
            authAdmin ? <Layout authAdmin={authAdmin} /> : <Navigate to="/admin/login" replace />
          }
        >
          <Route index element={<Dashboard />} />
          <Route path="delivery-agents" element={<DeliveryAgents />} />
          <Route path="customers" element={<Customers />} />
          <Route path="orders" element={<Orders />} />
          <Route path="inventory" element={<Inventory />} />
        </Route>
      </Routes>
      <Toaster />
    </>
  );
}

export default App;