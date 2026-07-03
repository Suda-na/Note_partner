import BrokenImageOutlinedIcon from "@mui/icons-material/BrokenImageOutlined";
import CloseIcon from "@mui/icons-material/Close";
import { IconButton } from "@mui/material";
import React, { useState } from "react";
import ImageLightbox from "./ImageLightbox";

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
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState(0);
  const [errorImages, setErrorImages] = useState<Set<number>>(new Set());

  if (!images || images.length === 0) return null;

  const validImages = images.filter((_, i) => !errorImages.has(i));

  const handleImageClick = (index: number) => {
    if (errorImages.has(index)) return;
    const validIndex = images.slice(0, index).filter((_, i) => !errorImages.has(i)).length;
    setLightboxIndex(validIndex);
    setLightboxOpen(true);
  };

  const handleImageError = (index: number) => {
    setErrorImages((prev) => new Set(prev).add(index));
  };

  return (
    <>
      <div
        className="d-flex flex-wrap gap-1 mb-2"
        style={{ padding: "4px 0" }}
        data-image-preview
      >
        {images.map((imageUrl, index) => {
          const hasError = errorImages.has(index);
          return (
            <div
              key={`${imageUrl || 'img'}-${index}`}
              style={{
                position: "relative",
                display: "inline-block",
                maxWidth: editable ? "150px" : "100%",
                width: editable ? "150px" : "100%",
                borderRadius: "4px",
                overflow: "hidden",
                cursor: hasError ? "not-allowed" : "pointer",
              }}
              onClick={() => handleImageClick(index)}
            >
              {hasError ? (
                <div
                  style={{
                    width: "100%",
                    height: editable ? "120px" : "80px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor: "#f5f5f5",
                    borderRadius: "4px",
                    color: "#9e9e9e",
                    gap: "4px",
                  }}
                >
                  <BrokenImageOutlinedIcon style={{ fontSize: "24px" }} />
                  <span style={{ fontSize: "10px" }}>加载失败</span>
                </div>
              ) : (
                <img
                  src={imageUrl}
                  alt={`note-image-${index}`}
                  style={{
                    width: "100%",
                    height: editable ? "120px" : "auto",
                    objectFit: "cover",
                    display: "block",
                    borderRadius: "4px",
                    backgroundColor: color,
                    transition: "opacity 0.2s",
                  }}
                  onError={() => handleImageError(index)}
                />
              )}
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
          );
        })}
      </div>
      <ImageLightbox
        images={validImages}
        currentIndex={lightboxIndex}
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
      />
    </>
  );
};

export default ImagePreview;
