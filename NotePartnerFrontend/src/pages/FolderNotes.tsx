import { foldersApi } from "api/foldersApi";
import { notesApi } from "api/notesApi";
import EmptyState from "components/common/EmptyState";
import DisplayNotes from "components/notes/shownotes/DisplayNotes";
import FolderOpenOutlinedIcon from "@mui/icons-material/FolderOpenOutlined";
import FolderIcon from "@mui/icons-material/Folder";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import HomeIcon from "@mui/icons-material/Home";
import MenuIcon from "@mui/icons-material/Menu";
import { UpdateNoteType, NoteFolderTreeType } from "notetypes";
import React, { useMemo, useState, useCallback } from "react";
import { useDispatch } from "react-redux";
import { useParams, Link } from "react-router-dom";
import { AppDispatch } from "redux/store";
import { getCategorizedNotes } from "utility/reduxutils/noteUtils";
import withNote from "components/notes/withNote";
import { setLoaderState } from "../redux/global/globalSlice";
import "../components/sidebar/FolderTree.scss";
import "./FolderNotes.scss";
import FolderSidebar from "./FolderSidebar";

/** 从树中按 id 提取子目录 */
const findChildren = (
  tree: NoteFolderTreeType[],
  parentId: number
): NoteFolderTreeType[] => {
  for (const node of tree) {
    if (node.id === parentId) return node.children ?? [];
    if (node.children) {
      const found = findChildren(node.children, parentId);
      if (found) return found;
    }
  }
  return [];
};

const FolderNotes = () => {
  const { folderId } = useParams<{ folderId?: string }>();
  const dispatch = useDispatch<AppDispatch>();
  const numericFolderId = folderId ? Number(folderId) : null;
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  
  const toggleSidebar = useCallback(() => {
    setIsSidebarOpen(prev => !prev);
  }, []);

  const {
    data: notesCache,
    isLoading: notesCacheLoading,
    isFetching: notesCacheFetching,
  } = notesApi.useGetNotesByFolderQuery(
    { folderId: numericFolderId ?? 0 },
    { skip: numericFolderId === null }
  );

  const {
    data: folderPath,
    isLoading: pathLoading,
  } = foldersApi.useGetFolderPathQuery(numericFolderId ?? 0, {
    skip: numericFolderId === null,
  });

  const { data: folderTree = [] } = foldersApi.useGetFolderTreeQuery();

  const subFolders = useMemo<NoteFolderTreeType[]>(() => {
    if (numericFolderId === null || !folderTree.length) return [];
    return findChildren(folderTree, numericFolderId);
  }, [folderTree, numericFolderId]);

  const folderNotes = useMemo<UpdateNoteType[]>(() => {
    if (!notesCache) return [];
    return notesCache.notes;
  }, [notesCache]);

  const categorizedNotes = useMemo(
    () => getCategorizedNotes(folderNotes),
    [folderNotes]
  );

  React.useEffect(() => {
    dispatch(setLoaderState(notesCacheLoading || notesCacheFetching || pathLoading));
  }, [dispatch, notesCacheLoading, notesCacheFetching, pathLoading]);

  if (numericFolderId === null) {
    return (
      <div className="container-fluid">
        <EmptyState
          icon={<FolderOpenOutlinedIcon />}
          title="未选择目录"
          description="请从侧边栏选择一个目录"
        />
      </div>
    );
  }

  return (
    <div className="container-fluid folder-page">
      <div style={{ display: 'flex', gap: '24px', maxWidth: '1400px', margin: '0 auto' }}>
        {/* 侧边栏 */}
        <div className={`folder-page__sidebar ${isSidebarOpen ? 'folder-page__sidebar--open' : ''}`}>
          <FolderSidebar isOpen={isSidebarOpen} onToggle={toggleSidebar} />
        </div>

        {/* 主内容区域 */}
        <div style={{ flex: 1, minWidth: 0 }}>
          {/* 移动端菜单按钮 */}
          <button
            className="folder-page__mobile-menu"
            onClick={toggleSidebar}
          >
            <MenuIcon fontSize="small" />
            <span>目录结构</span>
          </button>

          {/* 面包屑导航 */}
          <nav className="folder-breadcrumb">
            <Link to="/note" className="folder-breadcrumb__link">
              <HomeIcon fontSize="small" />
              <span>首页</span>
            </Link>
            {folderPath?.map((folder, index) => (
              <React.Fragment key={folder.id}>
                <ChevronRightIcon fontSize="small" className="folder-breadcrumb__separator" />
                {index === (folderPath.length - 1) ? (
                  <span className="folder-breadcrumb__current">
                    {folder.name}
                  </span>
                ) : (
                  <Link
                    to={`/folder/${folder.id}`}
                    className="folder-breadcrumb__link"
                  >
                    {folder.name}
                  </Link>
                )}
              </React.Fragment>
            ))}
          </nav>

          {/* 子目录网格 */}
          {subFolders.length > 0 && (
            <div className="folder-subfolder-grid">
              {subFolders.map((sub) => (
                <Link
                  key={sub.id}
                  to={`/folder/${sub.id}`}
                  className="folder-subfolder-card"
                >
                  <FolderIcon className="folder-subfolder-card__icon" />
                  <span className="folder-subfolder-card__name">{sub.name}</span>
                </Link>
              ))}
            </div>
          )}

          {/* 置顶笔记 */}
          {categorizedNotes.pinnedNotes?.length > 0 && (
            <>
              <h6 className="pin-heading">已置顶</h6>
              <DisplayNotes notes={categorizedNotes.pinnedNotes} />
            </>
          )}
          <br />

          {/* 其他笔记 */}
          {categorizedNotes.othersNotes?.length > 0 && (
            <>
              <h6 className="pin-heading">其他</h6>
              <DisplayNotes notes={categorizedNotes.othersNotes} />
            </>
          )}
          <br />

          {/* 归档笔记 */}
          {categorizedNotes.archivedNotes && categorizedNotes.archivedNotes.length > 0 && (
            <>
              <h6 className="pin-heading">归档</h6>
              <DisplayNotes notes={categorizedNotes.archivedNotes} />
            </>
          )}

          {/* 空状态 */}
          {categorizedNotes.pinnedNotes?.length === 0 &&
            categorizedNotes.othersNotes?.length === 0 &&
            categorizedNotes.archivedNotes?.length === 0 &&
            subFolders.length === 0 && (
              <EmptyState
                icon={<FolderOpenOutlinedIcon />}
                title="该目录下还没有笔记"
                description="点击上方「写个笔记...」即可创建，或在侧边栏新建子目录"
              />
            )}
        </div>
      </div>
    </div>
  );
};

export default withNote(FolderNotes);
