import CreateNewFolderOutlinedIcon from "@mui/icons-material/CreateNewFolderOutlined";
import DeleteOutlineOutlinedIcon from "@mui/icons-material/DeleteOutlineOutlined";
import DriveFileRenameOutlineOutlinedIcon from "@mui/icons-material/DriveFileRenameOutlineOutlined";
import FolderIcon from "@mui/icons-material/Folder";
import FolderOpenIcon from "@mui/icons-material/FolderOpen";
import KeyboardArrowDownIcon from "@mui/icons-material/KeyboardArrowDown";
import KeyboardArrowRightIcon from "@mui/icons-material/KeyboardArrowRight";
import SubdirectoryArrowRightIcon from "@mui/icons-material/SubdirectoryArrowRight";
import {
  IconButton,
  Popover,
  Tooltip,
} from "@mui/material";
import {
  foldersApi,
  useCreateFolderMutation,
  useDeleteFolderMutation,
  useMoveFolderMutation,
  useUpdateFolderMutation,
} from "api/foldersApi";
import { NoteFolderTreeType, NoteFolderType } from "notetypes";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DragDropContext,
  Draggable,
  Droppable,
  DropResult,
} from "@hello-pangea/dnd";
import { useDispatch } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { AppDispatch } from "redux/store";
import { setCurrentActiveMenu } from "../../redux/global/globalSlice";
import "./FolderTree.scss";

interface FlatFolder {
  id: number;
  name: string;
  parentId: number | null;
  depth: number;
  hasChildren: boolean;
}

interface FolderTreeProps {
  isSideBarCollapsed: boolean;
}

const flattenTree = (
  nodes: NoteFolderTreeType[],
  depth = 0,
  expandedIds: Set<number>,
  result: FlatFolder[] = []
): FlatFolder[] => {
  nodes.forEach((node) => {
    const children = node.children ?? [];
    result.push({
      id: node.id,
      name: node.name,
      parentId: node.parentId ?? null,
      depth,
      hasChildren: children.length > 0,
    });
    if (children.length > 0 && expandedIds.has(node.id)) {
      flattenTree(children, depth + 1, expandedIds, result);
    }
  });
  return result;
};

const getParentIdAtDepth = (
  flatList: FlatFolder[],
  targetIndex: number,
  depth: number
): number | null => {
  if (depth === 0) return null;
  for (let i = targetIndex - 1; i >= 0; i--) {
    const item = flatList[i];
    if (item && item.depth === depth - 1) {
      return item.id;
    }
  }
  return null;
};

const getSiblingsBefore = (
  flatList: FlatFolder[],
  targetIndex: number,
  parentId: number | null
): number => {
  let count = 0;
  for (let i = 0; i < targetIndex; i++) {
    const item = flatList[i];
    if (item && item.parentId === parentId) {
      count++;
    }
  }
  return count;
};

const FolderTree: React.FC<FolderTreeProps> = ({ isSideBarCollapsed }) => {
  const { data: folderTree = [], isLoading } =
    foldersApi.useGetFolderTreeQuery();
  const [createFolder] = useCreateFolderMutation();
  const [updateFolder] = useUpdateFolderMutation();
  const [deleteFolder] = useDeleteFolderMutation();
  const [moveFolder] = useMoveFolderMutation();

  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch<AppDispatch>();

  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [addingTarget, setAddingTarget] = useState<{
    parentId: number | null;
    active: boolean;
  }>({ parentId: null, active: false });
  const [addingName, setAddingName] = useState("");
  const [moveMenuAnchor, setMoveMenuAnchor] = useState<{
    el: HTMLElement | null;
    folder: FlatFolder | null;
  }>({ el: null, folder: null });
  const [isOpen, setIsOpen] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const addInputRef = useRef<HTMLInputElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);

  const flatList = useMemo(
    () => flattenTree(folderTree, 0, expandedIds),
    [folderTree, expandedIds]
  );

  const activeFolderId = useMemo(() => {
    const match = location.pathname.match(/^\/folder\/(\d+)$/);
    return match ? Number(match[1]) : null;
  }, [location.pathname]);

  useEffect(() => {
    if (!activeFolderId) return;
    
    setExpandedIds((prevExpanded) => {
      if (prevExpanded.has(activeFolderId)) return prevExpanded;
      
      // Expand ancestors of active folder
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
      const ancestors = findAncestors(folderTree, activeFolderId);
      if (ancestors && ancestors.length > 0) {
        ancestors.forEach((id) => newExpanded.add(id));
        return newExpanded;
      }
      return prevExpanded;
    });
  }, [activeFolderId, folderTree]);

  useEffect(() => {
    if (editingId !== null && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [editingId]);

  useEffect(() => {
    if (addingTarget.active && addInputRef.current) {
      addInputRef.current.focus();
    }
  }, [addingTarget.active]);

  const handleToggleExpand = useCallback(
    (e: React.MouseEvent, id: number) => {
      e.stopPropagation();
      setExpandedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    },
    []
  );

  const handleFolderClick = useCallback(
    (folder: FlatFolder) => {
      dispatch(setCurrentActiveMenu(folder.name));
      navigate(`/folder/${folder.id}`);
      setIsOpen(false);
    },
    [dispatch, navigate]
  );

  const handleStartEdit = useCallback(
    (e: React.MouseEvent<HTMLElement>, folder: FlatFolder) => {
      e.stopPropagation();
      setEditingId(folder.id);
      setEditingName(folder.name);
    },
    []
  );

  const handleSaveEdit = useCallback(async () => {
    if (editingId === null) return;
    const name = editingName.trim();
    if (!name) {
      setEditingId(null);
      return;
    }
    try {
      await updateFolder({ id: editingId, data: { id: editingId, name } }).unwrap();
    } catch {
      // ignore
    } finally {
      setEditingId(null);
    }
  }, [editingId, editingName, updateFolder]);

  const handleDelete = useCallback(
    async (e: React.MouseEvent<HTMLElement>, folder: FlatFolder) => {
      e.stopPropagation();
      if (!window.confirm(`确定删除目录 "${folder.name}" 吗？\n子目录将提升为顶层，笔记将移出目录。`)) {
        return;
      }
      try {
        await deleteFolder(folder.id).unwrap();
        if (activeFolderId === folder.id) {
          navigate("/note");
        }
      } catch {
        // ignore
      }
    },
    [activeFolderId, deleteFolder, navigate]
  );

  const handleStartAdd = useCallback(
    (e: React.MouseEvent<HTMLElement> | null, parentId: number | "root") => {
      e?.stopPropagation();
      setAddingTarget({ parentId: parentId === "root" ? null : parentId, active: true });
      setAddingName("");
    },
    []
  );

  const handleSaveAdd = useCallback(async () => {
    const name = addingName.trim();
    if (!name) {
      setAddingTarget({ parentId: null, active: false });
      return;
    }
    try {
      await createFolder({
        name,
        parentId: addingTarget.parentId ?? null,
        userId: 0,
        sortOrder: 0,
      }).unwrap();
      if (addingTarget.parentId !== null) {
        setExpandedIds((prev) => new Set(prev).add(addingTarget.parentId!));
      }
    } catch {
      // ignore
    } finally {
      setAddingTarget({ parentId: null, active: false });
    }
  }, [addingName, addingTarget, createFolder]);

  const handleDragEnd = useCallback(
    async (result: DropResult) => {
      if (!result.destination) return;
      const sourceIndex = result.source.index;
      const destIndex = result.destination.index;
      if (sourceIndex === destIndex) return;

      const moved = flatList[sourceIndex];
      if (!moved) return;

      const nextList = Array.from(flatList);
      nextList.splice(sourceIndex, 1);
      nextList.splice(destIndex, 0, moved);

      const newParentId = getParentIdAtDepth(nextList, destIndex, moved.depth);
      const sortOrder = getSiblingsBefore(nextList, destIndex, newParentId);

      try {
        await moveFolder({
          id: moved.id,
          parentId: newParentId ?? undefined,
          sortOrder,
        }).unwrap();
      } catch {
        // ignore
      }
    },
    [flatList, moveFolder]
  );

  const handleOpenMoveMenu = useCallback(
    (e: React.MouseEvent<HTMLElement>, folder: FlatFolder) => {
      e.stopPropagation();
      setMoveMenuAnchor({ el: e.currentTarget as HTMLElement, folder });
    },
    []
  );

  const handleMoveTo = useCallback(
    async (targetFolderId: number | null) => {
      const folder = moveMenuAnchor.folder;
      if (!folder) return;
      if (
        targetFolderId !== null &&
        (targetFolderId === folder.id || targetFolderId === folder.parentId)
      ) {
        setMoveMenuAnchor({ el: null, folder: null });
        return;
      }
      try {
        await moveFolder({
          id: folder.id,
          parentId: targetFolderId ?? undefined,
        }).unwrap();
      } catch {
        // ignore
      }
      setMoveMenuAnchor({ el: null, folder: null });
    },
    [moveMenuAnchor.folder, moveFolder]
  );

  const allFolders = useMemo(() => {
    const collect = (
      nodes: NoteFolderTreeType[],
      result: NoteFolderType[] = []
    ) => {
      nodes.forEach((node) => {
        result.push(node);
        if (node.children) collect(node.children, result);
      });
      return result;
    };
    return collect(folderTree);
  }, [folderTree]);

  const renderMoveMenuItems = () => {
    const current = moveMenuAnchor.folder;
    if (!current) return null;
    return (
      <div className="folder-tree__move-menu">
        <button
          className="folder-tree__move-item"
          onClick={() => handleMoveTo(null)}
        >
          <FolderIcon fontSize="small" />
          <span>顶层目录</span>
        </button>
        {allFolders
          .filter(
            (f) => f.id !== current.id && f.id !== current.parentId
          )
          .map((f) => (
            <button
              key={f.id}
              className="folder-tree__move-item"
              onClick={() => handleMoveTo(f.id)}
            >
              <SubdirectoryArrowRightIcon fontSize="small" />
              <span>{f.name}</span>
            </button>
          ))}
      </div>
    );
  };

  const renderTreeItems = () => {
    if (isLoading) {
      return <div className="folder-tree__loading">加载中...</div>;
    }
    if (flatList.length === 0 && !addingTarget.active) {
      return <div className="folder-tree__empty">暂无目录</div>;
    }
    return (
      <DragDropContext onDragEnd={handleDragEnd}>
        <Droppable droppableId="folder-tree">
          {(provided) => (
            <div ref={provided.innerRef} {...provided.droppableProps}>
              {flatList.map((folder, index) => {
                const isActive = activeFolderId === folder.id;
                const isExpanded = expandedIds.has(folder.id);
                return (
                  <Draggable
                    key={folder.id}
                    draggableId={String(folder.id)}
                    index={index}
                  >
                    {(provided, snapshot) => (
                      <div
                        ref={provided.innerRef}
                        {...provided.draggableProps}
                        {...provided.dragHandleProps}
                      >
                        <div
                          className={`folder-tree__item ${
                            isActive ? "folder-tree__item--active" : ""
                          } ${
                            snapshot.isDragging
                              ? "folder-tree__item--dragging"
                              : ""
                          }`}
                          onClick={() => handleFolderClick(folder)}
                          style={{
                            paddingLeft: `${12 + folder.depth * 16}px`,
                          }}
                        >
                          {folder.hasChildren ? (
                            <span
                              className="folder-tree__item-toggle"
                              onClick={(e) =>
                                handleToggleExpand(e, folder.id)
                              }
                            >
                              {isExpanded ? (
                                <KeyboardArrowDownIcon fontSize="small" />
                              ) : (
                                <KeyboardArrowRightIcon fontSize="small" />
                              )}
                            </span>
                          ) : (
                            <span className="folder-tree__item-indent" />
                          )}
                          <span className="folder-tree__item-icon">
                            {isExpanded ? (
                              <FolderOpenIcon fontSize="small" />
                            ) : (
                              <FolderIcon fontSize="small" />
                            )}
                          </span>
                          {editingId === folder.id ? (
                            <input
                              ref={inputRef}
                              className="folder-tree__item-input"
                              value={editingName}
                              onChange={(e) => setEditingName(e.target.value)}
                              onBlur={handleSaveEdit}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") handleSaveEdit();
                                if (e.key === "Escape") setEditingId(null);
                              }}
                              onClick={(e) => e.stopPropagation()}
                            />
                          ) : (
                            <span className="folder-tree__item-label">
                              {folder.name}
                            </span>
                          )}
                          {editingId !== folder.id && (
                            <span className="folder-tree__item-actions">
                              <Tooltip title="新建子目录">
                                <IconButton
                                  size="small"
                                  onClick={(e) =>
                                    handleStartAdd(e, folder.id)
                                  }
                                >
                                  <CreateNewFolderOutlinedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="重命名">
                                <IconButton
                                  size="small"
                                  onClick={(e) =>
                                    handleStartEdit(e, folder)
                                  }
                                >
                                  <DriveFileRenameOutlineOutlinedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="移动">
                                <IconButton
                                  size="small"
                                  onClick={(e) =>
                                    handleOpenMoveMenu(e, folder)
                                  }
                                >
                                  <SubdirectoryArrowRightIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                              <Tooltip title="删除">
                                <IconButton
                                  size="small"
                                  onClick={(e) => handleDelete(e, folder)}
                                >
                                  <DeleteOutlineOutlinedIcon fontSize="small" />
                                </IconButton>
                              </Tooltip>
                            </span>
                          )}
                        </div>
                        {addingTarget.active &&
                          addingTarget.parentId === folder.id && (
                            <div
                              className="folder-tree__item"
                              style={{
                                paddingLeft: `${12 + (folder.depth + 1) * 16}px`,
                              }}
                            >
                              <span className="folder-tree__item-indent" />
                              <span className="folder-tree__item-icon">
                                <FolderIcon fontSize="small" />
                              </span>
                              <input
                                ref={addInputRef}
                                className="folder-tree__item-input"
                                placeholder="新目录名称"
                                value={addingName}
                                onChange={(e) => setAddingName(e.target.value)}
                                onBlur={handleSaveAdd}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleSaveAdd();
                                  if (e.key === "Escape")
                                    setAddingTarget({ parentId: null, active: false });
                                }}
                                onClick={(e) => e.stopPropagation()}
                              />
                            </div>
                          )}
                      </div>
                    )}
                  </Draggable>
                );
              })}
              {provided.placeholder}
            </div>
          )}
        </Droppable>
      </DragDropContext>
    );
  };

  const renderAddRootInput = () => {
    if (!addingTarget.active || addingTarget.parentId !== null) return null;
    return (
      <div className="folder-tree__item" style={{ paddingLeft: 12 }}>
        <span className="folder-tree__item-indent" />
        <span className="folder-tree__item-icon">
          <FolderIcon fontSize="small" />
        </span>
        <input
          ref={addInputRef}
          className="folder-tree__item-input"
          placeholder="新目录名称"
          value={addingName}
          onChange={(e) => setAddingName(e.target.value)}
          onBlur={handleSaveAdd}
          onKeyDown={(e) => {
            if (e.key === "Enter") handleSaveAdd();
            if (e.key === "Escape")
              setAddingTarget({ parentId: null, active: false });
          }}
          onClick={(e) => e.stopPropagation()}
        />
      </div>
    );
  };

  const renderContent = () => (
    <div className="folder-tree__menu">
      {renderTreeItems()}
      {renderAddRootInput()}
    </div>
  );

  const isFolderTreeActive = location.pathname.startsWith("/folder/");

  return (
    <div className="folder-tree">
      <div
        ref={headerRef}
        className={`sidebar-item folder-tree__header ${
          isFolderTreeActive ? "sidebar-item--active" : ""
        }`}
        onClick={() => setIsOpen((prev) => !prev)}
        role="button"
        tabIndex={0}
        aria-expanded={isOpen}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setIsOpen((prev) => !prev);
          }
        }}
      >
        <span className="sidebar-item__icon">
          <FolderIcon fontSize="small" />
        </span>
        {!isSideBarCollapsed && (
          <span className="sidebar-item__label">目录</span>
        )}
        {!isSideBarCollapsed && (
          <span className="folder-tree__header-actions">
            <Tooltip title="新建目录">
              <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStartAdd(null, "root");
                  }}
                >
                  <CreateNewFolderOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
              <span className="folder-tree__arrow">
              {isOpen ? (
                <KeyboardArrowDownIcon fontSize="small" />
              ) : (
                <KeyboardArrowRightIcon fontSize="small" />
              )}
            </span>
          </span>
        )}
      </div>

      {isOpen && !isSideBarCollapsed && renderContent()}

      {isSideBarCollapsed && (
        <Popover
          open={isOpen}
          anchorEl={headerRef.current}
          onClose={() => setIsOpen(false)}
          anchorOrigin={{ vertical: "top", horizontal: "right" }}
          transformOrigin={{ vertical: "top", horizontal: "left" }}
          disableRestoreFocus
        >
          <div className="folder-tree__popover-content">
            <div className="folder-tree__header-actions" style={{ marginBottom: 8, opacity: 1, justifyContent: 'flex-end' }}>
              <Tooltip title="新建目录">
                <IconButton
                  size="small"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleStartAdd(null, "root");
                  }}
                >
                  <CreateNewFolderOutlinedIcon fontSize="small" />
                </IconButton>
              </Tooltip>
            </div>
            {renderContent()}
          </div>
        </Popover>
      )}

      <Popover
        open={Boolean(moveMenuAnchor.el)}
        anchorEl={moveMenuAnchor.el}
        onClose={() => setMoveMenuAnchor({ el: null, folder: null })}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
      >
        <div className="folder-tree__popover-content">
          {renderMoveMenuItems()}
        </div>
      </Popover>
    </div>
  );
};

export default FolderTree;
