import React from "react";
import { useLocation } from "react-router-dom";
import DarkModeOutlinedIcon from "@mui/icons-material/DarkModeOutlined";
import LightModeOutlinedIcon from "@mui/icons-material/LightModeOutlined";
import { IconButton, Tooltip } from "@mui/material";
import { useTheme } from "contexts/hooks/useTheme";
import MenuButton from "./MenuButton";
import SearchBar from "./SearchBar";
import ViewSettingsAvatar from "./ViewSettingsAvatar";
import './NavBar.scss';

const NavBar = () => {
  const location = useLocation();
  const { isDarkMode, toggleTheme } = useTheme();
  const showSearchBar = ["/note", "/archive", "/trash", "/reminder", "/labellednotes", "/label"].some(
    path => location.pathname.startsWith(path)
  );

  return (
    <nav className="navbar-custom">
      <div className="navbar-inner">
        <div className="navbar-left">
          <MenuButton />
          {showSearchBar && <SearchBar />}
        </div>
        <div className="navbar-right">
          <Tooltip title={isDarkMode ? "切换亮色模式" : "切换暗黑模式"} arrow>
            <IconButton onClick={toggleTheme} size="small" className="theme-toggle-btn">
              {isDarkMode ? <LightModeOutlinedIcon /> : <DarkModeOutlinedIcon />}
            </IconButton>
          </Tooltip>
          <ViewSettingsAvatar />
        </div>
      </div>
    </nav>
  );
};

export default NavBar;
