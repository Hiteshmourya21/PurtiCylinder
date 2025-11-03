import "./App.css"
import { useQuery } from "@tanstack/react-query"
import { Toaster } from "react-hot-toast"
import { Navigate, Route, Routes, useLocation } from "react-router-dom"

import Layout from "./components/Layout"
import Dashboard from "./pages/Dashboard"
import DeliveryAgents from "./pages/DeliveryAgents"
import Customers from "./pages/Customers"
import Orders from "./pages/Orders"
import Inventory from "./pages/Inventory"
import CustomerDetail from "./pages/CustomerDetail"
import DeliveryAgentDetail from "./pages/DeliveryAgentDetail"
// import { api } from "./api/index"
import { axiosInstance as api   } from "./lib/axios";
import AdminLoginPage from "./pages/auth/AdminLoginPage"
import { useEffect } from "react"

function App() {
  const { data: authAdmin, isLoading } = useQuery({
    queryKey: ["authAdmin"],
    queryFn: async () => {
      const res = await api.get("/auth/me")
      return res.data
    },
    retry: false,
  })

    const location = useLocation()
  
    useEffect(() => {
      if (location.hash) {
        const element = document.getElementById(location.hash.replace("#", ""))
        if (element) {
          element.scrollIntoView({ behavior: "smooth", block: "start" })
        }
      }
    }, [location])

  if (isLoading) {
    return <div className="flex items-center justify-center h-screen">Loading...</div>
  }

  return (
    <>
      <Routes>
        <Route path="/admin/login" element={authAdmin ? <Navigate to="/" replace /> : <AdminLoginPage />} />
        <Route path="/" element={authAdmin ? <Layout /> : <Navigate to="/admin/login" replace />}>
          <Route index element={<Dashboard />} />
          <Route path="delivery-agents" element={<DeliveryAgents />} />
          <Route path="delivery-agent/:id" element={<DeliveryAgentDetail />} />
          <Route path="customers" element={<Customers />} />
          <Route path="customers/:id" element={<CustomerDetail />} />
          <Route path="orders" element={<Orders />} />
          <Route path="inventory" element={<Inventory />} />
        </Route>
      </Routes>
      <Toaster />
    </>
  )
}

export default App
