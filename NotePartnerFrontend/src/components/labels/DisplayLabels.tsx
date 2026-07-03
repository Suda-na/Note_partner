import LabelImportantTwoToneIcon from "@mui/icons-material/LabelImportantTwoTone";
import { Skeleton } from "@mui/material";
import { labelsApi } from "api/labelsApi";
import React from "react";
import UpdateLabelCard from "./UpdateLabelCard";

const DisplayLabels = () => {
  const {
    data: userLabels,
    isLoading,
    isError,
  } = labelsApi.endpoints.getAllLabels.useQuery(undefined);

  if (isLoading) {
    return (
      <div className="container-fluid">
        <div className="d-flex flex-wrap gap-3 p-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} variant="rounded" width={280} height={48} />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="container-fluid">
        <div
          className="d-flex flex-column justify-content-center align-items-center"
          style={{ height: "50vh" }}
        >
          <LabelImportantTwoToneIcon
            style={{ fontSize: "80px", color: "#ccc" }}
          />
          <span style={{ fontSize: "18px", color: "#666", marginTop: "12px" }}>
            加载标签失败
          </span>
          <button
            className="btn btn-outline-primary mt-3"
            onClick={() =>
              labelsApi.util.invalidateTags(["Labels"])
            }
          >
            重试
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container-fluid">
      {userLabels && userLabels.length > 0 ? (
        <div className="d-flex flex-wrap ">
          {userLabels?.map((label, index) => (
            <UpdateLabelCard label={label} key={label.id} index={index} />
          ))}
        </div>
      ) : (
        <div
          className="d-flex flex-column justify-content-center align-items-center"
          style={{ height: "50vh" }}
        >
          <LabelImportantTwoToneIcon
            className=""
            style={{ fontSize: "100px", color: "lightgray" }}
          />
          <span style={{ fontSize: "25px", color: "lightgray" }}>
            您还没有标签
          </span>
          <span style={{ fontSize: "25px", color: "lightgray" }}>
            开始创建吧！
          </span>
        </div>
      )}{" "}
    </div>
  );
};

export default DisplayLabels;
