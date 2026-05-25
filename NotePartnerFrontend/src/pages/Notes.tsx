import EditNoteOutlinedIcon from "@mui/icons-material/EditNoteOutlined";
import { notesApi } from "api/notesApi";
import React, { useEffect, useMemo } from "react";
import { useDispatch } from "react-redux";
import { AppDispatch } from "redux/store";
import { getOthersNotes, getPinnedNotes } from "utility/reduxutils/noteUtils";
import DisplayNotes from "../components/notes/shownotes/DisplayNotes";
import withNote from "../components/notes/withNote";
import { setLoaderState } from "../redux/global/globalSlice";
import { useSearch } from "../contexts/SearchContext";

const Notes = () => {
  const {
    data: notesCache,
    isLoading,
    isSuccess,
    isError,
  } = notesApi.endpoints.getAllNotes.useQueryState(undefined);

  const dispatch = useDispatch<AppDispatch>();
  
  const { searchQuery } = useSearch();

  const { pinnedNotes: allPinnedNotes } = notesApi.endpoints.getAllNotes.useQueryState(
    undefined,
    {
      selectFromResult: ({ data }) => {
        return {
          pinnedNotes: data && getPinnedNotes(data.notes),
        };
      },
    }
  );

  const { othersNotes: allOthersNotes } = notesApi.endpoints.getAllNotes.useQueryState(
    undefined,
    {
      selectFromResult: ({ data }) => {
        return {
          othersNotes: data && getOthersNotes(data.notes),
        };
      },
    }
  );

  useEffect(() => {
    dispatch(setLoaderState(isLoading));
  }, [notesCache, dispatch, isLoading]);

  const filteredPinnedNotes = useMemo(() => {
    if (!allPinnedNotes) return [];
    
    if (!searchQuery.trim()) return allPinnedNotes;
    
    const query = searchQuery.toLowerCase();
    return allPinnedNotes.filter(note => 
      note.title?.toLowerCase().includes(query) || 
      note.content?.toLowerCase().includes(query)
    );
  }, [allPinnedNotes, searchQuery]);

  const filteredOthersNotes = useMemo(() => {
    if (!allOthersNotes) return [];
    
    if (!searchQuery.trim()) return allOthersNotes;
    
    const query = searchQuery.toLowerCase();
    return allOthersNotes.filter(note => 
      note.title?.toLowerCase().includes(query) || 
      note.content?.toLowerCase().includes(query)
    );
  }, [allOthersNotes, searchQuery]);

  return (
    <div className="container-fluid">
      {filteredPinnedNotes && filteredPinnedNotes?.length > 0 && (
        <>
          <h6 className="pin-heading">已置顶</h6>
          <DisplayNotes notes={filteredPinnedNotes} />
        </>
      )}
      <br />
      {filteredOthersNotes && filteredOthersNotes?.length > 0 && (
        <>
          <h6 className="pin-heading">其他笔记</h6>
          <DisplayNotes notes={filteredOthersNotes} />
        </>
      )}
      {filteredPinnedNotes &&
        filteredPinnedNotes?.length === 0 &&
        filteredOthersNotes &&
        filteredOthersNotes?.length === 0 &&
        (allPinnedNotes || allOthersNotes) && (
          <div
            className="d-flex flex-column justify-content-center align-items-center"
            style={{ height: "50vh" }}
          >
            <EditNoteOutlinedIcon
              className=""
              style={{ fontSize: "100px", color: "lightgray" }}
            />
            <span style={{ fontSize: "25px", color: "lightgray" }}>
              {searchQuery ? '未找到匹配的笔记' : '您还没有笔记'}
            </span>
            <span style={{ fontSize: "25px", color: "lightgray" }}>
              {searchQuery ? '尝试使用其他关键词搜索' : '开始创建吧！'}
            </span>
          </div>
        )}
    </div>
  );
};

export default withNote(Notes);
