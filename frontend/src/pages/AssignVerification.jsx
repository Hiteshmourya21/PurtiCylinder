import { useState, useEffect } from "react";
import axios from "axios";

const AssignVerification = () => {
  const [clients, setClients] = useState([]);
  const [members, setMembers] = useState([]);
  const [selectedClient, setSelectedClient] = useState("");
  const [selectedMember, setSelectedMember] = useState("");

  useEffect(() => {
    axios.get("/api/clients").then((res) => setClients(res.data));
    axios.get("/api/onboarding-members").then((res) => setMembers(res.data));
  }, []);

  const handleAssign = async () => {
    await axios.post(`/api/assign/${selectedMember}`, { clientId: selectedClient });
    alert("Member assigned successfully!");
  };

  return (
    <div className="p-5">
      <h2 className="text-2xl font-bold mb-4">Assign Verification</h2>
      <select onChange={(e) => setSelectedClient(e.target.value)} className="p-2 border rounded w-full mb-2">
        <option value="">Select Client</option>
        {clients.map(client => <option key={client._id} value={client._id}>{client.name}</option>)}
      </select>
      <select onChange={(e) => setSelectedMember(e.target.value)} className="p-2 border rounded w-full mb-2">
        <option value="">Select Member</option>
        {members.map(member => <option key={member._id} value={member._id}>{member.name}</option>)}
      </select>
      <button onClick={handleAssign} className="bg-purple-500 text-white px-4 py-2 rounded">Assign</button>
    </div>
  );
};

export default AssignVerification;
