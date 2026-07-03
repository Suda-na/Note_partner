import React, { useState, useMemo, useCallback } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import { foldersApi } from "api/foldersApi";
import { NoteFolderTreeType } from "notetypes";
import FolderIcon from "@mui/icons-material/Folder";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import HomeIcon from "@mui/icons-material/Home";
import "./FolderSidebar.scss";

interface FlatFolder {
  id: number;
  name: string;
  parentId: number | null;
  depth: number;
  hasChildren: boolean;
  path: number[];
}

interface FolderSidebarProps {
  isOpen?: boolean;
  onToggle?: () => void;
}

const flattenTree = (
  nodes: NoteFolderTreeType[],
  depth = 0,
  expandedIds: Set<number>,
  path: number[] = [],
  result: FlatFolder[] = []
): FlatFolder[] => {
  nodes.forEach((node) => {
    const children = node.children ?? [];
    const currentPath = [...path, node.id];
    result.push({
      id: node.id,
      name: node.name,
      parentId: node.parentId ?? null,
      depth,
      hasChildren: children.length > 0,
      path: currentPath,
    });
    if (children.length > 0 && expandedIds.has(node.id)) {
      flattenTree(children, depth + 1, expandedIds, currentPath, result);
    }
  });
  return result;
};

const FolderSidebar: React.FC<FolderSidebarProps> = ({ isOpen = true, onToggle }) => {
  const { folderId } = useParams<{ folderId?: string }>();
  const location = useLocation();
  const { data: folderTree = [], isLoading } = foldersApi.useGetFolderTreeQuery();
  // 获取文件夹路径（用于面包屑导航，但侧边栏中不需要）

  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [isCollapsed, setIsCollapsed] = useState(false);

  // 自动展开当前文件夹的祖先
  React.useEffect(() => {
    if (!folderId) return;
    const currentFolderId = Number(folderId);
    
    setExpandedIds((prevExpanded) => {
      if (prevExpanded.has(currentFolderId)) return prevExpanded;
      
      const newExpanded = new Set(prevExpanded);
      const findAncestors = (
        nodes: NoteFolderTreeType[],
        targetId: number
      ): number[] | null => {
        for (const node of nodes) {
          if (node.id === targetId) return [];
          if (node.children) {
            const path = findAncestors(node.children, targetId);
            if (path) return [node.id, ...path];
          }
        }
        return null;
      };
      const ancestors = findAncestors(folderTree, currentFolderId);
      if (ancestors && ancestors.length > 0) {
        ancestors.forEach((id) => newExpanded.add(id));
        return newExpanded;
      }
      return prevExpanded;
    });
  }, [folderId, folderTree]);

  const flatList = useMemo(
    () => flattenTree(folderTree, 0, expandedIds),
    [folderTree, expandedIds]
  );

  const activeFolderId = useMemo(() => {
    return folderId ? Number(folderId) : null;
  }, [folderId]);

  const handleToggleExpand = useCallback(
    (e: React.MouseEvent, id: number) => {
      e.stopPropagation();
      e.preventDefault();
      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    },
    []
  );

  const currentFolder = useMemo(() => {
    if (!folderId) return null;
    return flatList.find(f => f.id === Number(folderId));
  }, [folderId, flatList]);

  if (isLoading) {
    return (
      <div className={`folder-sidebar ${isCollapsed ? 'folder-sidebar--collapsed' : ''}`}>
        <div className="folder-sidebar__header">
          <div className="folder-sidebar__title">
            <FolderIcon fontSize="small" />
            {!isCollapsed && <span>目录结构</span>}
          </div>
        </div>
        <div className="folder-sidebar__content">
          <div style={{ padding: '16px', textAlign: 'center', color: '#999' }}>
            加载中...
          </div>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* 移动端遮罩 */}
      <div 
        className={`folder-sidebar-overlay ${isOpen ? 'folder-sidebar-overlay--visible' : ''}`}
        onClick={onToggle}
      />
      
      <div className={`folder-sidebar ${isCollapsed ? 'folder-sidebar--collapsed' : ''} ${isOpen ? 'folder-sidebar--open' : ''}`}>
        {/* 头部 */}
        <div className="folder-sidebar__header">
          <div className="folder-sidebar__title">
            <FolderIcon fontSize="small" />
            {!isCollapsed && <span>目录结构</span>}
          </div>
          <button 
            className="folder-sidebar__toggle"
            onClick={() => setIsCollapsed(!isCollapsed)}
            title={isCollapsed ? '展开侧边栏' : '折叠侧边栏'}
          >
            {isCollapsed ? <KeyboardArrowRightIcon /> : <KeyboardArrowDownIcon />}
          </button>
        </div>

        {/* 当前路径指示 */}
        {currentFolder && !isCollapsed && (
          <div className="folder-sidebar__current-path">
            <div className="folder-sidebar__current-label">当前位置</div>
            <div className="folder-sidebar__current-name">{currentFolder.name}</div>
          </div>
        )}

        {/* 树形结构 */}
        {!isCollapsed && (
          <div className="folder-sidebar__content">
            {/* 首页链接 */}
            <div style={{ padding: '8px 12px', marginBottom: '4px' }}>
              <Link 
                to="/note" 
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  color: location.pathname === '/note' ? '#2F80ED' : '#6B6B6B',
                  textDecoration: 'none',
                  fontSize: '14px',
                  fontWeight: location.pathname === '/note' ? 500 : 400,
                  padding: '6px 8px',
                  borderRadius: '6px',
                  background: location.pathname === '/note' ? 'rgba(47, 128, 237, 0.08)' : 'transparent'
                }}
              >
                <HomeIcon fontSize="small" />
                <span>首页</span>
              </Link>
            </div>

            {/* 文件夹树 */}
            {flatList.map((folder) => {
              const isActive = activeFolderId === folder.id;
              const isExpanded = expandedIds.has(folder.id);
              
              return (
                <div key={folder.id} style={{ paddingLeft: `${12 + folder.depth * 16}px` }}>
                  <div style={{ display: 'flex', alignItems: 'center' }}>
                    {/* 展开/收起按钮 */}
                    {folder.hasChildren ? (
                      <button
                        onClick={(e) => handleToggleExpand(e, folder.id)}
                        style={{
                          width: '20px',
                          height: '20px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: 'none',
                          border: 'none',
                          color: '#9B9B9B',
                          cursor: 'pointer',
                          borderRadius: '4px',
                          transition: 'all 150ms ease'
                        }}
                      >
                        {isExpanded ? (
                          <KeyboardArrowDownIcon fontSize="small" />
                        ) : (
                          <KeyboardArrowRightIcon fontSize="small" />
                        )}
                      </button>
                    ) : (
                      <span style={{ width: '20px' }} />
                    )}
                    
                    {/* 文件夹链接 */}
                    <Link
                      to={`/folder/${folder.id}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        flex: 1,
                        padding: '6px 8px',
                        marginLeft: '4px',
                        color: isActive ? '#2F80ED' : '#6B6B6B',
                        textDecoration: 'none',
                        fontSize: '13px',
                        fontWeight: isActive ? 500 : 400,
                        borderRadius: '6px',
                        background: isActive ? 'rgba(47, 128, 237, 0.08)' : 'transparent',
                        transition: 'all 150ms ease',
                        overflow: 'hidden'
                      }}
                    >
                      <span style={{ color: '#F6BF3B', flexShrink: 0 }}>
                        {isExpanded ? (
                          <FolderOpenIcon fontSize="small" />
                        ) : (
                          <FolderIcon fontSize="small" />
                        )}
                      </span>
                      <span style={{ 
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {folder.name}
                      </span>
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* 快速操作 */}
        {!isCollapsed && (
          <div className="folder-sidebar__actions">
            <Link 
              to="/note" 
              className="folder-sidebar__action-btn"
              style={{ textDecoration: 'none' }}
            >
              <HomeIcon fontSize="small" />
              <span>返回首页</span>
            </Link>
          </div>
        )}
      </div>
    </>
  );
};

export default FolderSidebar;