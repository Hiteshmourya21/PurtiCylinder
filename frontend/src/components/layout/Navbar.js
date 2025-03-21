import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { axiosInstance } from '../../lib/axios';
import toast from 'react-hot-toast';
import { Search } from 'lucide-react';

const cities = ['Hyderabad', 'Indore', 'Delhi', 'Mumbai', 'Pune'];

const Navbar = () => {
  const [selectedCity, setSelectedCity] = useState(cities[0]);
  const isAdminLoggedIn = localStorage.getItem('accessToken');

  const { data: authPartner } = useQuery({ queryKey: ['authPartner'] });
  const queryClient = useQueryClient();

  const { mutate: LogoutMutation } = useMutation({
    mutationFn: () => axiosInstance.post('/auth/logout'),
    onSuccess: () => {
      queryClient.invalidateQueries(['authPartner']);
      toast.success("Logout Successfully");
      window.location.href = '/login';
    }
  });

  const handleLogout = () => {
    if (isAdminLoggedIn) {
      const token = localStorage.getItem('accessToken'); // Retrieve the token from localStorage
    
      axiosInstance
        .post('/admin/logout', {
          headers: {
            Authorization: `Bearer ${token}`, // Pass the token in the Authorization header
          },
        })
        .then(() => {
          // Clear tokens from storage
          localStorage.removeItem('accessToken');
          localStorage.removeItem('refreshToken');
    
          // Redirect to the admin login page
          window.location.href = '/admin-login';
        })
        .catch((err) => {
          console.error(err);
          toast.error(err.response?.data?.message || 'Failed to logout');
        });
    }    
    else{
      LogoutMutation();
    }
  };

  return (
    <nav className="bg-blue-600 text-white shadow-md">
      <div className="container mx-auto px-6 py-4 flex items-center justify-between">
        {/* Logo Section */}
        <div className="flex-1 flex items-center space-x-4">
          <Link to="/" className="text-2xl font-bold text-white hover:text-blue-200 transition duration-300">MallMart</Link>
        </div>

        {/* Search Bar Section */}
        <div className="flex items-center space-x-4 flex-1 justify-center">
          <div className="relative w-full max-w-lg">
            <input
              type="search"
              placeholder="Search item, Category and products..."
              className="w-full pl-12 pr-10 py-2 rounded-md bg-white text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition duration-200"
            />
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={24} />
          </div>
        </div>

        {/* Select Dropdown & Auth Buttons Section */}
        <div className="flex items-center space-x-6">
          <select
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="w-[180px] bg-white text-blue-600 p-2 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 transition duration-200"
          >
            <option value="">Select a city</option>
            {cities.map((city) => (
              <option key={city} value={city}>
                {city}
              </option>
            ))}
          </select>

          {isAdminLoggedIn || authPartner ? (
            <button 
              className="bg-red-600 text-white px-4 py-2 rounded-md hover:bg-red-700 transition duration-200" 
              onClick={handleLogout}
            >
              Logout
            </button>
          ) : (
            <Link to="/login">
              <button 
                className="bg-blue-600 text-white px-4 py-2 rounded-md hover:bg-blue-700 transition duration-200"
              >
                Login
              </button>
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
