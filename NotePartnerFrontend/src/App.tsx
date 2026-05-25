import MainLayout from "pages/MainLayout";
import React from "react";
import { Route, BrowserRouter as Router, Routes } from "react-router-dom";
import Login from "./pages/Login";
import Register from "./pages/Register";
import { SearchProvider } from "./contexts/SearchContext";

function App() {
  return (
    <Router>
      <SearchProvider>
        <Routes>
          <Route path="/" element={<Login />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Register />} />
          <Route path="/*" element={<MainLayout />} />
        </Routes>
      </SearchProvider>
    </Router>
  );
}

export default App;
