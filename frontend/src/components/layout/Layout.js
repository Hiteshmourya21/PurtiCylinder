import React from "react";
import Navbar from "./Navbar";
import Footer from "./Footer";

const Layout = ({ children }) => {
  return (
    <div className="flex flex-col min-h-screen ">
      <main className="flex-grow">{children}</main>
    </div>
  );
};

export default Layout;
