import useTransformedMenuList from "hooks/useTransformedMenuList";
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { AppDispatch, RootState } from "redux/store";
import { MenuItemType } from "sidebartypes";
import { setCurrentActiveMenu } from "../../redux/global/globalSlice";
import { menuList, SidebarMenus } from "utility/miscsUtils";
import FolderTree from "./FolderTree";
import LabelDropdown from "./LabelDropdown";
import MenuItem from "./MenuItem";
import './SideBar.scss';
import { KeyboardShortcutsDialog } from "components/common/KeyboardShortcutsDialog";
import KeyboardIcon from '@mui/icons-material/Keyboard';
import { IconButton, Tooltip } from "@mui/material";
import { getAvatarUrl } from "api/serviceUtils";

// 角色映射
const roleLabelMap: Record<number, string> = {
  1: '超级管理员',
  2: '管理员',
  3: '普通用户',
};

const roleColorMap: Record<number, string> = {
  1: 'role--super-admin',
  2: 'role--admin',
  3: 'role--user',
};

const SideBar = () => {
  const activeMenu = useSelector((state: RootState) => state.menus.activeMenu);
  const isSideBarCollapsed = useSelector((state: RootState) => state.menus.isSideBarCollapsed);
  const authUserData = useSelector((state: RootState) => state.auth.authUserData);

  const dispatch = useDispatch<AppDispatch>();
  const location = useLocation();
  const navigate = useNavigate();

  const [isScrollOn, setIsScrollOn] = useState<boolean>(false);
  const [showShortcuts, setShowShortcuts] = useState(false);

  const { menuList: baseMenuList, userLabels, isLabelsLoading } = useTransformedMenuList();

  // 监听快捷键 ? 触发的自定义事件
  useEffect(() => {
    const handleToggleShortcuts = () => {
      setShowShortcuts((prev) => !prev);
    };
    window.addEventListener('toggle-shortcuts-dialog', handleToggleShortcuts);
    return () => window.removeEventListener('toggle-shortcuts-dialog', handleToggleShortcuts);
  }, []);

  // 根据当前 URL 同步菜单高亮状态（处理页面刷新和直接 URL 访问）
  useEffect(() => {
    const currentPath = location.pathname;
    // 匹配静态菜单项
    const matchedItem = menuList.find((item) => item.path === currentPath);
    if (matchedItem && matchedItem.name !== activeMenu) {
      dispatch(setCurrentActiveMenu(matchedItem.name));
    }
    // 匹配标签路由 /label/:labelId
    if (currentPath.startsWith("/label/") && userLabels) {
      const labelId = currentPath.split("/label/")[1];
      const matchedLabel = userLabels.find((l) => String(l.id) === labelId);
      if (matchedLabel && activeMenu !== matchedLabel.labelName) {
        dispatch(setCurrentActiveMenu(matchedLabel.labelName));
      }
    }
  }, [location.pathname, activeMenu, dispatch, userLabels]);

  const onMenuItemClick = (menuItem: MenuItemType) => {
    const { name, path } = menuItem;
    dispatch(setCurrentActiveMenu(name));
    navigate(path);
  };

  // 将菜单列表分为三部分：带标签的笔记之前、带标签的笔记（用下拉替代）、之后
  const labelledNotesIndex = baseMenuList.findIndex(
    (item) => item.name === SidebarMenus.LabelledNotes
  );
  const menuBeforeLabels = baseMenuList.slice(0, labelledNotesIndex);
  const menuAfterLabels = baseMenuList.slice(labelledNotesIndex + 1);
  const firstMenu = menuBeforeLabels[0];

  const showScrollHandle = () => {
    setIsScrollOn(true);
  };

  const hideScrollHandle = () => {
    setIsScrollOn(false);
  };

  // 获取用户名首字母作为头像
  const getInitials = (name: string) => {
    if (!name) return "?";
    return name.charAt(0).toUpperCase();
  };

  return (
    <div className={`sidebar ${isSideBarCollapsed ? 'sidebar--collapsed' : ''}`}>
      <div className={`sidebar-content ${isScrollOn ? 'sidebar-content--scrollable' : ''}`} onMouseEnter={showScrollHandle} onMouseLeave={hideScrollHandle}>
        <ul className="sidebar-menu">
          {/* 第一个菜单项（笔记） */}
          {firstMenu ? (
            <MenuItem key={firstMenu.name} itemProps={firstMenu}
              onMenuItemClick={() => onMenuItemClick(firstMenu)}
              active={activeMenu === firstMenu.name} />
          ) : null}

          {/* 目录树 - 放在笔记下面 */}
          <li>
            <FolderTree isSideBarCollapsed={!!isSideBarCollapsed} />
          </li>

          {/* 剩余的带标签的笔记之前的菜单项（提醒、归档、回收站） */}
          {menuBeforeLabels.slice(1).map((menuItem) => (
            <MenuItem key={menuItem.name} itemProps={menuItem}
              onMenuItemClick={() => onMenuItemClick(menuItem)}
              active={activeMenu === menuItem.name} />
          ))}

          {/* 带标签的笔记 - 下拉选 */}
          <li>
            <LabelDropdown
              userLabels={userLabels}
              isLabelsLoading={isLabelsLoading}
              isSideBarCollapsed={!!isSideBarCollapsed}
            />
          </li>

          {/* 带标签的笔记之后的菜单项 */}
          {menuAfterLabels.map((menuItem) => (
            <MenuItem key={menuItem.name} itemProps={menuItem}
              onMenuItemClick={() => onMenuItemClick(menuItem)}
              active={activeMenu === menuItem.name} />
          ))}
        </ul>
      </div>
      
      {/* 用户信息区域 - 底部 */}
      {authUserData?.fullName && (
        <div className="sidebar-user" title={isSideBarCollapsed ? authUserData.fullName : ''}>
          <div className="sidebar-user__avatar">
            {authUserData.profilePicture ? (
              <img
                src={getAvatarUrl(authUserData.profilePicture)}
                alt="avatar"
                onError={(e) => {
                  // 图片加载失败时隐藏img，显示首字母
                  (e.target as HTMLImageElement).style.display = 'none';
                  const parent = (e.target as HTMLImageElement).parentElement;
                  if (parent && !parent.querySelector('.avatar-fallback')) {
                    const fallback = document.createElement('span');
                    fallback.className = 'avatar-fallback';
                    fallback.textContent = getInitials(authUserData.fullName);
                    parent.appendChild(fallback);
                  }
                }}
              />
            ) : (
              <span>{getInitials(authUserData.fullName)}</span>
            )}
          </div>
          {!isSideBarCollapsed && (
            <div className="sidebar-user__info">
              <div className="sidebar-user__name" title={authUserData.fullName}>
                {authUserData.fullName}
              </div>
              <span className={`sidebar-user__role ${roleColorMap[authUserData.role] || 'role--user'}`}>
                {roleLabelMap[authUserData.role] || '普通用户'}
              </span>
            </div>
          )}
          <Tooltip title="键盘快捷键 (?)" placement="right">
            <IconButton
              className="sidebar-user__shortcuts-btn"
              onClick={() => setShowShortcuts(true)}
              size="small"
            >
              <KeyboardIcon fontSize="small" />
            </IconButton>
          </Tooltip>
        </div>
      )}
      
      {/* 快捷键帮助弹窗 */}
      <KeyboardShortcutsDialog
        open={showShortcuts}
        onClose={() => setShowShortcuts(false)}
      />
    </div>
  );
};

export default SideBar;
