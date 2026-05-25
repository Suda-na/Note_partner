import CloseIcon from "@mui/icons-material/Close";
import { IconButton } from "@mui/material";
import React from "react";

type ImagePreviewProps = {
  images: string[];
  onRemove?: (index: number) => void;
  editable?: boolean;
  color?: string;
};

const ImagePreview = ({
  images,
  onRemove,
  editable = false,
  color = "#fff",
}: ImagePreviewProps) => {
  if (!images || images.length === 0) return null;

  return (
    <div
      className="d-flex flex-wrap gap-1 mb-2"
      style={{ padding: "4px 0" }}
    >
      {images.map((imageUrl, index) => (
        <div
          key={index}
          style={{
            position: "relative",
            display: "inline-block",
            maxWidth: editable ? "100px" : "100%",
            width: editable ? "100px" : "100%",
            borderRadius: "4px",
            overflow: "hidden",
          }}
        >
          <img
            src={imageUrl}
            alt={`note-image-${index}`}
            style={{
              width: "100%",
              height: editable ? "80px" : "auto",
              objectFit: "cover",
              display: "block",
              borderRadius: "4px",
              backgroundColor: color,
            }}
          />
          {editable && onRemove && (
            <IconButton
              size="small"
              onClick={(e) => {
                e.stopPropagation();
                onRemove(index);
              }}
              style={{
                position: "absolute",
                top: "2px",
                right: "2px",
                backgroundColor: "rgba(0, 0, 0, 0.5)",
                color: "#fff",
                padding: "2px",
                width: "20px",
                height: "20px",
              }}
            >
              <CloseIcon style={{ fontSize: "14px" }} />
            </IconButton>
          )}
        </div>
      ))}
    </div>
  );
};

export default ImagePreview;
