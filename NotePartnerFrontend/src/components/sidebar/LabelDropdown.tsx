import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import LabelImportantTwoToneIcon from "@mui/icons-material/LabelImportantTwoTone";
import LabelledNotesMenuIcon from "components/icons/LabelledNotesMenuIcon";
import { Popover } from "@mui/material";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "redux/store";
import { setCurrentActiveMenu } from "../../redux/global/globalSlice";
import { SidebarMenus } from "utility/miscsUtils";
import { UpdateLabelType } from "labeltypes";
import "./LabelDropdown.scss";

interface LabelDropdownProps {
  userLabels: UpdateLabelType[] | undefined;
  isLabelsLoading: boolean;
  isSideBarCollapsed: boolean;
}

const LabelDropdown: React.FC<LabelDropdownProps> = ({
  userLabels,
  isLabelsLoading,
  isSideBarCollapsed,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [focusedIndex, setFocusedIndex] = useState(-1);
  const headerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const activeMenu = useSelector((state: RootState) => state.menus.activeMenu);
  const dispatch = useDispatch<AppDispatch>();
  const location = useLocation();
  const navigate = useNavigate();

  const isLabelNotesActive =
    activeMenu === SidebarMenus.LabelledNotes ||
    location.pathname.startsWith("/label/");

  // 折叠状态变化时重置 isOpen
  useEffect(() => {
    setIsOpen(false);
  }, [isSideBarCollapsed]);

  const handleToggle = () => {
    setIsOpen((prev) => !prev);
    setFocusedIndex(-1);
  };

  const handleAllLabelledNotesClick = useCallback(() => {
    dispatch(setCurrentActiveMenu(SidebarMenus.LabelledNotes));
    navigate("/labellednotes");
    setIsOpen(false);
  }, [dispatch, navigate]);

  const handleLabelClick = useCallback((label: UpdateLabelType) => {
    dispatch(setCurrentActiveMenu(label.labelName));
    navigate(`/label/${label.id}`);
    setIsOpen(false);
  }, [dispatch, navigate]);

  // 键盘导航
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const totalItems = (userLabels?.length ?? 0) + 1; // +1 for "全部带标签笔记"
      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setFocusedIndex((prev) => (prev + 1) % totalItems);
          break;
        case "ArrowUp":
          e.preventDefault();
          setFocusedIndex((prev) => (prev - 1 + totalItems) % totalItems);
          break;
        case "Enter":
          e.preventDefault();
          if (focusedIndex === 0) {
            handleAllLabelledNotesClick();
          } else if (focusedIndex > 0 && userLabels) {
            const label = userLabels[focusedIndex - 1];
            if (label) handleLabelClick(label);
          }
          break;
        case "Escape":
          setIsOpen(false);
          setFocusedIndex(-1);
          break;
      }
    },
    [focusedIndex, userLabels, handleAllLabelledNotesClick, handleLabelClick]
  );

  // 聚焦到当前高亮项
  useEffect(() => {
    if (isOpen && focusedIndex >= 0 && menuRef.current) {
      const items = menuRef.current.querySelectorAll<HTMLElement>(
        ".label-dropdown__item"
      );
      items[focusedIndex]?.focus();
    }
  }, [isOpen, focusedIndex]);

  const renderMenuItems = () => (
    <div
      className="label-dropdown__menu"
      ref={menuRef}
      role="listbox"
      onKeyDown={handleKeyDown}
      style={{ maxHeight: "320px", overflowY: "auto" }}
    >
      <button
        className={`label-dropdown__item ${
          location.pathname === "/labellednotes"
            ? "label-dropdown__item--active"
            : ""
        } ${focusedIndex === 0 ? "label-dropdown__item--focused" : ""}`}
        onClick={handleAllLabelledNotesClick}
        role="option"
        aria-selected={location.pathname === "/labellednotes"}
        tabIndex={focusedIndex === 0 ? 0 : -1}
      >
        <span className="label-dropdown__item-icon">
          <LabelledNotesMenuIcon />
        </span>
        <span className="label-dropdown__item-label">全部带标签笔记</span>
      </button>

      {userLabels && userLabels.length > 0 && (
        <div className="label-dropdown__divider" />
      )}

      {isLabelsLoading ? (
        <div className="label-dropdown__loading">加载中...</div>
      ) : userLabels && userLabels.length > 0 ? (
        userLabels.map((label, index) => {
          const isActive = location.pathname === `/label/${label.id}`;
          const itemIndex = index + 1;
          return (
            <button
              key={label.id}
              className={`label-dropdown__item ${
                isActive ? "label-dropdown__item--active" : ""
              } ${focusedIndex === itemIndex ? "label-dropdown__item--focused" : ""}`}
              onClick={() => handleLabelClick(label)}
              role="option"
              aria-selected={isActive}
              tabIndex={focusedIndex === itemIndex ? 0 : -1}
            >
              <span className="label-dropdown__item-icon">
                <LabelImportantTwoToneIcon
                  style={{
                    color: label.important ? "#ffc61a" : undefined,
                    fontSize: "18px",
                  }}
                />
              </span>
              <span className="label-dropdown__item-label">
                {label.labelName}
              </span>
            </button>
          );
        })
      ) : (
        <div className="label-dropdown__empty">暂无标签</div>
      )}
    </div>
  );

  return (
    <div className="label-dropdown">
      {/* 主按钮：带标签的笔记 */}
      <button
        ref={headerRef}
        className={`sidebar-item label-dropdown__header ${
          isLabelNotesActive ? "sidebar-item--active" : ""
        }`}
        onClick={handleToggle}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <span className="sidebar-item__icon">
          <LabelledNotesMenuIcon />
        </span>
        {!isSideBarCollapsed && (
          <span className="sidebar-item__label">带标签的笔记</span>
        )}
        {!isSideBarCollapsed && (
          <span className="label-dropdown__arrow">
            {isOpen ? (
              <KeyboardArrowDownIcon fontSize="small" />
            ) : (
              <KeyboardArrowRightIcon fontSize="small" />
            )}
          </span>
        )}
      </button>

      {/* 展开状态：内嵌下拉列表 */}
      {isOpen && !isSideBarCollapsed && renderMenuItems()}

      {/* 折叠状态：Popover 浮层 */}
      {isSideBarCollapsed && (
        <Popover
          open={isOpen}
          anchorEl={headerRef.current}
          onClose={() => {
            setIsOpen(false);
            setFocusedIndex(-1);
          }}
          anchorOrigin={{ vertical: "top", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "left" }}
          disableRestoreFocus
        >
          {renderMenuItems()}
        </Popover>
      )}
    </div>
  );
};

export default LabelDropdown;
