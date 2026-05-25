import React from "react";
import { useLocation } from "react-router-dom";
import MenuButton from "./MenuButton";
import SearchBar from "./SearchBar";
import ViewSettingsAvatar from "./ViewSettingsAvatar";

const NavBar = () => {
  const location = useLocation();
  const isNotesPage = location.pathname === "/note";

  return (
    <nav className="navbar fixed-top border-bottom bg-white z-1">
      <div className="container-fluid row d-flex">
        <div className="col-sm-8 d-flex justify-content-start">
          {" "}
          <MenuButton />
          {isNotesPage && <SearchBar />}
        </div>

        <ViewSettingsAvatar />
      </div>
    </nav>
  );
};

export default NavBar;
