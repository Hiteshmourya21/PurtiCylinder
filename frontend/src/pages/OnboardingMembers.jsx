import { useState, useEffect } from "react";
import { Cross, Trash2 } from "lucide-react";
import { Dialog } from "@headlessui/react"; // Dialog from headlessui
import { Tab } from "@headlessui/react"; // Tab-related components
import { axiosInstance } from "../lib/axios";

export default function OnboardingMembers() {
  const [members, setMembers] = useState([]);
  const [filteredMembers, setFilteredMembers] = useState([]);
  const [city, setCity] = useState("");
  const [selectedMember, setSelectedMember] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", city: "", address: "" });

  useEffect(() => {
    fetchMembers();
  }, []);

  const fetchMembers = async () => {
    const { data } = await axiosInstance.get("/admin/onBoard/members");
    setMembers(data);
    setFilteredMembers(data);
  };

  const handleFilter = (e) => {
    const value = e.target.value;
    setCity(value);
    setFilteredMembers(members.filter((m) => m.city.toLowerCase().includes(value.toLowerCase())));
  };

  const handleDelete = async (id) => {
    await axiosInstance.delete(`/admin/onBoard/members/${id}`);
    fetchMembers();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    await axiosInstance.post("/onboarding/members", form);
    fetchMembers();
    setForm({ name: "", email: "", phone: "", city: "", address: "" });
  };

  return (
    <div className="p-6">
      <h2 className="text-xl font-bold mb-4">Register Onboarding Member</h2>
      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4 mb-6">
        <input
          type="text"
          placeholder="Name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="p-2 border border-gray-300 rounded"
          required
        />
        <input
          type="email"
          placeholder="Email"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          className="p-2 border border-gray-300 rounded"
          required
        />
        <input
          type="tel"
          placeholder="Phone"
          value={form.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
          className="p-2 border border-gray-300 rounded"
          required
        />
        <input
          type="text"
          placeholder="City"
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
          className="p-2 border border-gray-300 rounded"
          required
        />
        <input
          type="text"
          placeholder="Address"
          value={form.address}
          onChange={(e) => setForm({ ...form, address: e.target.value })}
          className="p-2 border border-gray-300 rounded"
          required
        />
        <button type="submit" className="col-span-2 p-2 bg-blue-500 text-white rounded">
          Register
        </button>
      </form>
      
      <h2 className="text-xl font-bold mb-2">Filter Members by City</h2>
      <input
        type="text"
        placeholder="Enter city..."
        value={city}
        onChange={handleFilter}
        className="p-2 border border-gray-300 rounded mb-4"
      />
      
      <div className="grid grid-cols-3 gap-4">
        {filteredMembers.map((member) => (
          <div
            key={member._id}
            className="p-4 relative cursor-pointer border border-gray-300 rounded-lg shadow-md"
            onClick={() => setSelectedMember(member)}
          >
            <button
              onClick={(e) => { e.stopPropagation(); handleDelete(member._id); }}
              className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full"
            >
              <Trash2 className="w-5 h-5" />
            </button>
            <div>
              <h3 className="font-semibold">{member.name}</h3>
              <p className="text-gray-500">{member.city}</p>
            </div>
          </div>
        ))}
      </div>

      {selectedMember && (
        <Dialog open={!!selectedMember} onClose={() => setSelectedMember(null)}>
          <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-50">
            <Cross onClick={() => setSelectedMember(null)} className="absolute top-4 right-4 w-6 h-6 cursor-pointer" />
            <div className="bg-white p-6 rounded-lg w-1/3">
              <Dialog.Title>{selectedMember.name}</Dialog.Title>
              <p>Email: {selectedMember.email}</p>
              <p>Phone: {selectedMember.phone}</p>
              <p>City: {selectedMember.city}</p>
              <p>Address: {selectedMember.address}</p>

              <Tab.Group>
                <Tab.List className="flex space-x-4 mt-4">
                  <Tab className="p-2 bg-gray-200 rounded">Assigned Clients</Tab>
                  <Tab className="p-2 bg-gray-200 rounded">Request History</Tab>
                </Tab.List>

                <Tab.Panels className="mt-4">
                  <Tab.Panel>
                    {selectedMember.assignedClients.length ? (
                      selectedMember.assignedClients.map((client) => (
                        <div key={client._id} className="p-2 border-b">{client.brandName}- {client.city}</div>
                      ))
                    ) : (
                      <p>No assigned clients</p>
                    )}
                  </Tab.Panel>

                  <Tab.Panel>
                    {/* Fetch and display request history */}
                    <p>Request history coming soon...</p>
                  </Tab.Panel>
                </Tab.Panels>
              </Tab.Group>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
