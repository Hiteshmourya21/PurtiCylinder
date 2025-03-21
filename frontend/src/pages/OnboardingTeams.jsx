import { useState } from "react";
import { axiosInstance } from "../lib/axios";
import { useQuery } from "@tanstack/react-query";
import { set } from "mongoose";

const OnboardingTeams = () => {
  const [teamName, setTeamName] = useState("");
  const [city, setCity] = useState("");
  const [teams, setTeams] = useState([]);

  const {data:teamsData,isLoading} = useQuery({
    queryKey:["teamsData"],
    queryFn: async () => {
      const response = await axiosInstance.get("/onboarding/teams");
      setTeams(response.data);
      return response.data;
    },
    initialData: [],
  })

  const handleCreateTeam = async () => {
    try {
      const response = await axiosInstance.post("/onboarding/teams", {
        teamName,
        city
      });
      setTeams([...teams, response.data]); // Add new team to the list
      setTeamName("");
      setCity("");
    } catch (error) {
      console.error("Error creating team:", error);
    }
  };

  return (
    <div className="p-5">
      <h2 className="text-2xl font-bold mb-4">Onboarding Teams</h2>

      {/* Form */}
      <div className="mb-4">
        <input
          type="text"
          placeholder="Team Name"
          value={teamName}
          onChange={(e) => setTeamName(e.target.value)}
          className="p-2 border rounded w-full mb-2"
        />
        <input
          type="text"
          placeholder="City"
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="p-2 border rounded w-full mb-2"
        />
        <button
          onClick={handleCreateTeam}
          className="bg-blue-500 text-white px-4 py-2 rounded"
        >
          Create Team
        </button>
      </div>

      {/* Teams List */}
      <h3 className="text-xl font-semibold mt-4">Existing Teams</h3>
      <ul className="mt-2">
        {teams.map((team) => (
          <li key={team._id} className="p-2 border-b">
            {team.teamName} - {team.city}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default OnboardingTeams;
