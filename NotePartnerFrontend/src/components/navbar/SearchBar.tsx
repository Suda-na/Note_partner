import ClearIcon from "@mui/icons-material/Clear";
import ManageSearchOutlinedIcon from "@mui/icons-material/ManageSearchOutlined";
import React, { useState } from "react";
import { useSearchQuery } from "../../hooks/useSearchQuery";
import { useDebouncedCallback } from "../../hooks/useDebouncedCallback";
import './SearchBar.scss';

const SearchBar = () => {
  const { updateSearchQuery, addToHistory, searchHistory } = useSearchQuery();
  const [inputValue, setInputValue] = useState("");
  const [showHistory, setShowHistory] = useState(false);

  const debouncedSearch = useDebouncedCallback(updateSearchQuery, 300);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setInputValue(value);
    debouncedSearch(value);
  };

  const handleClearClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInputValue("");
    updateSearchQuery("");
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      updateSearchQuery(inputValue);
      if (inputValue.trim()) {
        addToHistory(inputValue.trim());
      }
      setShowHistory(false);
    }
  };

  const handleHistoryClick = (query: string) => {
    setInputValue(query);
    updateSearchQuery(query);
    setShowHistory(false);
  };

  return (
    <div
      className="search-bar-wrapper"
      onFocus={() => setShowHistory(true)}
      onBlur={() => setTimeout(() => setShowHistory(false), 200)}
    >
      <ManageSearchOutlinedIcon className="search-bar-icon" />
      <input
        type="text"
        className="search-bar-input"
        placeholder="搜索标题或内容"
        aria-label="搜索"
        value={inputValue}
        onChange={handleSearchChange}
        onKeyDown={handleKeyDown}
      />
      {inputValue && (
        <button
          className="search-bar-clear"
          onClick={handleClearClick}
          aria-label="清除搜索"
          type="button"
        >
          <ClearIcon fontSize="small" />
        </button>
      )}
      {showHistory && searchHistory.length > 0 && !inputValue && (
        <div className="search-bar-history">
          {searchHistory.map((item) => (
            <button
              key={item}
              className="search-bar-history-item"
              onMouseDown={() => handleHistoryClick(item)}
              type="button"
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

export default SearchBar;
