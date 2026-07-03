import React from "react";
import { useNavigate } from "react-router-dom";
import { MenuItemPropsType } from "sidebartypes";

const MenuItem = (props: MenuItemPropsType) => {
  const { itemProps, active, onMenuItemClick } = props;
  const navigate = useNavigate();

  const handleClick = () => {
    onMenuItemClick();
    navigate(itemProps.path);
  };

  return (
    <button
      className={`sidebar-item ${active ? 'sidebar-item--active' : ''}`}
      onClick={handleClick}
      aria-label={itemProps.name}
    >
      <span className="sidebar-item__icon">{itemProps.iconSrc && React.createElement(itemProps.iconSrc)}</span>
      <span className="sidebar-item__label">{itemProps.name}</span>
    </button>
  );
};

export default MenuItem;
