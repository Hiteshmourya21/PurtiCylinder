import './App.css';
import { useQuery } from "@tanstack/react-query";
import  { Toaster } from "react-hot-toast";
import { Navigate, Route, Routes } from "react-router-dom";


import Layout from "./components/layout/Layout";
import AdminLoginPage from "./pages/auth/AdminLoginPage";
import AdminDashboard from './pages/admin/AdminDashboard';
import { axiosInstance } from './lib/axios';

function App() {
  const { data: authAdmin } = useQuery({
    queryKey: ['authAdmin'],
    queryFn: async () => {
      const res = await axiosInstance.get('/admin/me');
      return res.data;
    },
    initialData: null,
  });
 
  

  return (
    <Layout>
      <Routes>
        <Route
          path="/"
          element={
            authAdmin
              ? <Navigate to="/admin-dashboard" />
              : <Navigate to="/admin-login" />
          }
        />
        <Route
          path="/admin-login"
          element={
            authAdmin ? <Navigate to="/admin-dashboard" /> : <AdminLoginPage />
          }
        />
        <Route
          path="/admin-dashboard/*"
          element={
            authAdmin ? <AdminDashboard /> : <Navigate to="/admin-login" />
          }
        />
      </Routes>
      <Toaster />
    </Layout>
  );
}

export default App;
