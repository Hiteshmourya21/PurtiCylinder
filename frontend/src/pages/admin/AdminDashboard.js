import { Route, Link, Routes } from "react-router-dom";

import Dashboard from "../Dashboard";
import VendorRequests from "../VendorRequests";
import OnboardingMembers from "../OnboardingMembers";
import ApproveVendors from "../ApproveVendors";
import {useMutation} from "@tanstack/react-query";
import { axiosInstance } from "../../lib/axios";
import {toast} from "react-hot-toast";

const AdminDashboard = () => {
  const { mutate : logOut} = useMutation({
    mutationFn: async () => {
      const res = await axiosInstance.post("/admin/logout");
      return res.data;
    },
    onSuccess: () => {
      toast.success("Logged out successfully");
      window.location.href = "/";
    },
    onError: (err) => {
      toast.error(err.response.data.message || "Something went wrong");
    },
  });

  const handleLogout = () =>{
    window.confirm("Are you sure you want to log out?") && logOut();
  }
  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <div className="w-1/4 bg-gray-800 text-white p-5">
        <h2 className="text-xl font-bold mb-4">Admin Dashboard</h2>
        <ul>
          <li className="mb-2">
            <Link to="/admin-dashboard/dashboard" className="block p-2 hover:bg-gray-700">
              Dashboard
            </Link>
          </li>
          <li className="mb-2">
            <Link to="/admin-dashboard/vendors" className="block p-2 hover:bg-gray-700">
              Vendor Requests
            </Link>
          </li>
          <li className="mb-2">
            <Link to="/admin-dashboard/onboarding-members" className="block p-2 hover:bg-gray-700">
              Onboarding Members
            </Link>
          </li>
          <li className="mb-2">
            <Link to="/admin-dashboard/approve" className="block p-2 hover:bg-gray-700">
              Approve Vendors
            </Link>
          </li>
          <li className="mb-2 ">
              <span onClick={handleLogout} className="block p-2 mt-10 bg-error">
                LogOut 
              </span>
          </li>
        </ul>
      </div>

      {/* Main Content */}
      <div className="w-3/4 p-5 bg-gray-100">
        <Routes>
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="vendors" element={<VendorRequests />} />
          <Route path="onboarding-members" element={<OnboardingMembers />} />
          <Route path="approve" element={<ApproveVendors />} />
        </Routes>
      </div>
    </div>
  );
};

export default AdminDashboard;
