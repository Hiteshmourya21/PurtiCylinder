import React from 'react';
import { Link } from 'react-router-dom';

const Footer = () => {
  return (
    <footer className="bg-blue-600 text-white py-8">
      <div className="container mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* About Section */}
          <div>
            <h3 className="font-bold text-xl mb-4">About</h3>
            <p className="text-sm text-gray-200">
              MallMart is your one-stop destination for all your shopping needs. We bring the best malls and stores to your fingertips.
            </p>
          </div>
          
          {/* Mail Us Section */}
          <div>
            <h3 className="font-bold text-xl mb-4">Mail Us</h3>
            <p className="text-sm text-gray-200">
              MallMart Internet Private Limited,<br />
              Buildings Alyssa, Begonia &<br />
              Clove Embassy Tech Village,<br />
              Outer Ring Road, Devarabeesanahalli Village,<br />
              Bengaluru, 560103,<br />
              Karnataka, India
            </p>
          </div>
          
          {/* Registered Office Section */}
          <div>
            <h3 className="font-bold text-xl mb-4">Registered Office Address</h3>
            <p className="text-sm text-gray-200">
              MallMart Internet Private Limited,<br />
              Buildings Alyssa, Begonia &<br />
              Clove Embassy Tech Village,<br />
              Outer Ring Road, Devarabeesanahalli Village,<br />
              Bengaluru, 560103,<br />
              Karnataka, India<br />
              CIN : U51109KA2012PTC066107<br />
              Telephone: 1800 202 9898
            </p>
          </div>
          
          {/* Partner SignUp and Copyright */}
          <div className="flex flex-col justify-between">
            <Link to="/partner-register" className="text-blue-200 hover:underline mb-4">
              Partner SignUp
            </Link>
            <p className="text-sm text-center text-gray-200">
              © 2023 MallMart.com
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
