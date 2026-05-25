import ManageSearchOutlinedIcon from "@mui/icons-material/ManageSearchOutlined";
import { IconButton } from "@mui/material";
import React, { useState } from "react";
import { useSearch } from "contexts/SearchContext";

const SearchBar = () => {
  const { setSearchQuery } = useSearch();
  const [inputValue, setInputValue] = useState("");

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    setSearchQuery(value);
  };

  const handleSearchClick = () => {
    setSearchQuery(inputValue);
  };

  const handleKeyPress = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleSearchClick();
    }
  };

  return (
    <div className="col-sm-8 d-flex justify-content-end px-1 py-1 ">
      <div className="input-group">
        <input
          type="text"
          className="form-control"
          placeholder="搜索"
          aria-label="搜索"
          aria-describedby="addon-wrapping"
          value={inputValue}
          onChange={handleSearchChange}
          onKeyPress={handleKeyPress}
        />
        <span
          className="input-group-text bg-light bg-opacity-75"
          id="basic-addon1"
          onClick={handleSearchClick}
          style={{ cursor: 'pointer' }}
        >
          <IconButton style={{ margin: "-6px" }}>
            <ManageSearchOutlinedIcon style={{ fontSize: "25px" }} />
          </IconButton>
        </span>
      </div>
    </div>
  );
};

export default SearchBar;
