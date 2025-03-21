import React, { useEffect, useState } from "react";
import { axiosInstance } from "../lib/axios";
import {useMutation} from "@tanstack/react-query";
import { toast } from "react-hot-toast";

const ApproveVendors = () => {
  const [vendorRequests, setVendorRequests] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);

  // Fetch Vendor Requests and Onboarding Members
  useEffect(() => {
    const fetchData = async () => {
      const vendorResponse = await axiosInstance.get("/admin/request/verified");
      setVendorRequests(vendorResponse.data);
    };

    fetchData();
  }, []);

  const{mutate:approveRequest,isLoading} = useMutation({
    mutationFn: async (vendorId) => {
      const res = await axiosInstance.post(`/admin/request/approve/${vendorId}`);
      return res.data;
    },
    onSuccess: () => {
      toast.success("Vendor Approved Successfully!");
      setVendorRequests((prev) =>
        prev.filter((request) => request._id !== selectedRequest._id)
      );
      setSelectedRequest(null);
    },
    onError: (err) => {
      toast.error(err.response.data.message || "Something went wrong");
    },
  });

  const { mutate:rejectRequest, isLoading: rejectLoading } = useMutation({
    mutationFn: async (vendorId) => {
      const res = await axiosInstance.put(`/admin/request/reject/${vendorId}`);
      return res.data;
    },
    onSuccess: () => {
      toast.success("Vendor Rejected Successfully!");
      setVendorRequests((prev) =>
        prev.filter((request) => request._id !== selectedRequest._id)
      );
      setSelectedRequest(null);
    },
    onError: (err) => {
      toast.error(err.response.data.message || "Something went wrong");
    },
  });

  const handleApprove = async () => {
    if(!isLoading){
      window.confirm("Are you sure you want to approve this vendor?") && approveRequest(selectedRequest._id);
    }
  };

  const handleReject = async () => {
    if(!rejectLoading){
      window.confirm("Are you sure you want to reject this vendor?") && rejectRequest(selectedRequest._id);
    }
  };

  return (
    <div className="p-6">
      <h2 className="text-xl font-bold mb-4">Vendor Requests</h2>

      <div className="grid grid-cols-3 gap-4">
        {vendorRequests.map((request) => (
          <div
            key={request._id}
            className="bg-white p-4 rounded-lg shadow-md cursor-pointer relative"
            onClick={() => setSelectedRequest(request)}
          >
            <h3 className="font-semibold">{request.brandName}</h3>
            <p><strong>Owner:</strong> {request.ownerName}</p>
            <p><strong>City:</strong> {request.city}</p>
            <p><strong>Status:</strong> {request.status}</p>
            <p>
              <strong>Date:</strong> {request.createdAt.slice(0, 10)} ||{" "}
              <strong>Time:</strong> {request.createdAt.slice(11, 16)}
            </p>
            <button
              onClick={(e) => {
                e.stopPropagation();
                setSelectedRequest(request);
              }}
              className="absolute top-7 right-2 p-2 bg-blue-500 text-white rounded"
            >
              See Details
            </button>
          </div>
        ))}
      </div>

      {selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-10">
          <div className="bg-white p-6 rounded-lg w-1/3">
            <h3 className="font-bold text-xl mb-4">{selectedRequest.brandName}</h3>
            <img
              src={selectedRequest.logo}
              alt="Brand Logo"
              className="w-24 h-24 rounded mx-auto mb-4"
            />
            <h2 className="font-bold text-lg mb-4">{selectedRequest.ownerName}</h2>
            <p><strong>Email:</strong> {selectedRequest.email}</p>
            <p><strong>Phone:</strong> {selectedRequest.phone}</p>
            <p><strong>City:</strong> {selectedRequest.city}</p>
            <p><strong>Address:</strong> {selectedRequest.address}</p>
            <p><strong>Category ID:</strong> {selectedRequest.category}</p>
            <p><strong>Type:</strong> {selectedRequest.type === "mallBrand" ? "Mall Brand" : "Retail Store"}</p>

            {selectedRequest.type === "mallBrand" && (
              <>
                <p><strong>Mall ID:</strong> {selectedRequest.mall.name}</p>
                <p><strong>Floor:</strong> {selectedRequest.floor}</p>
                <p><strong>Store No:</strong> {selectedRequest.storeNo}</p>
              </>
            )}

            {/* Location Details */}
            <p>
              <strong>Latitude:</strong> {selectedRequest.location.latitude} |
              <strong> Longitude:</strong> {selectedRequest.location.longitude}
            </p>

            {/* Action Buttons */}
            <button
              onClick={handleApprove}
              className="mt-4 p-2 bg-green-500 text-white rounded w-full"
            >
              Approve Vendor
            </button>
            <button
              onClick={handleReject}
              className="mt-4 p-2 bg-red-500 text-white rounded w-full"
            >
              Reject Vendor
            </button>
            <button
              onClick={() => setSelectedRequest(null)}
              className="mt-2 p-2 bg-yellow-500 text-white rounded w-full"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ApproveVendors;
