import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { axiosInstance } from '../lib/axios';

const VendorRequests = () => {
  const [vendorRequests, setVendorRequests] = useState([]);
  const [onboardingMembers, setOnboardingMembers] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [selectedMember, setSelectedMember] = useState('');
  const [cityFilter, setCityFilter] = useState('');

  // Fetch Vendor Requests and Onboarding Members
  useEffect(() => {
    const fetchData = async () => {
      const vendorResponse = await axiosInstance.get('/admin/request/vendor-requests');
      const membersResponse = await axiosInstance.get('/admin/onBoard/members');
      
      setVendorRequests(vendorResponse.data);
      setOnboardingMembers(membersResponse.data);
    };

    fetchData();
  }, []);

  const handleAssign = async (requestId) => {
    if (selectedMember) {
      await axiosInstance.post(`/admin/onBoard/assign-member`, {vendorRequestId:requestId, memberId: selectedMember });
      alert('Vendor Assigned!');
      setSelectedRequest(null);  // Close dialog
    } else {
      alert('Please select a member to assign.');
    }
  };

  const handleCityFilter = (e) => {
    setCityFilter(e.target.value);
  };

  const filteredMembers = onboardingMembers.filter((member) =>
    member.city.toLowerCase().includes(cityFilter.toLowerCase())
  );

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
            <h3 className="font-semibold">{request.name}</h3>
            <p>{request.brandName}</p>
            <p>{request.city}</p>
            <p>{request.status}</p>
            <button
              onClick={(e) => { e.stopPropagation(); setSelectedRequest(request); }}
              className="absolute top-7 right-2 p-2 bg-blue-500 text-white rounded"
            >
              Assign
            </button>
          </div>
        ))}
      </div>

      {selectedRequest && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-10">
          <div className="bg-white p-6 rounded-lg w-1/3">
            <h3 className="font-bold text-xl mb-4">{selectedRequest.brandName}</h3>
            <h2 className="font-bold text-l mb-4">{selectedRequest.ownerName}</h2>
            <p>Email: {selectedRequest.email}</p>
            <p>Phone: {selectedRequest.phone}</p>
            <p>City: {selectedRequest.city}</p>
            <p>Address: {selectedRequest.address}</p>

            <div className="mt-4">
              <input
                type="text"
                placeholder="Filter by City"
                value={cityFilter}
                onChange={handleCityFilter}
                className="p-2 border border-gray-300 rounded mb-4 w-full"
              />

              <select
                value={selectedMember}
                onChange={(e) => setSelectedMember(e.target.value)}
                className="p-2 border border-gray-300 rounded w-full"
              >
                <option value="">Select Onboarding Member</option>
                {filteredMembers.map((member) => (
                  <option key={member._id} value={member._id}>
                    {member.name} - {member.city}
                  </option>
                ))}
              </select>
            </div>

            <button
              onClick={() => handleAssign(selectedRequest._id)}
              className="mt-4 p-2 bg-green-500 text-white rounded w-full"
            >
              Assign to Member
            </button>

            <button
              onClick={() => setSelectedRequest(null)}
              className="mt-2 p-2 bg-red-500 text-white rounded w-full"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default VendorRequests;
