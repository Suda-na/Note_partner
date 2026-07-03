import BrokenImageOutlinedIcon from "@mui/icons-material/BrokenImageOutlined";
import CloseIcon from "@mui/icons-material/Close";
import NavigateBeforeIcon from "@mui/icons-material/NavigateBefore";
import NavigateNextIcon from "@mui/icons-material/NavigateNext";
import Dialog from "@mui/material/Dialog";
import IconButton from "@mui/material/IconButton";
import Button from "@mui/material/Button";
import React, { useCallback, useEffect } from "react";

type ImageLightboxProps = {
  images: string[];
  currentIndex: number;
  open: boolean;
  onClose: () => void;
};

const ImageLightbox = ({
  images,
  currentIndex,
  open,
  onClose,
}: ImageLightboxProps) => {
  const [index, setIndex] = React.useState(currentIndex);
  const [imgError, setImgError] = React.useState(false);

  useEffect(() => {
    setIndex(currentIndex);
    setImgError(false);
  }, [currentIndex]);

  const handlePrev = useCallback(() => {
    setImgError(false);
    setIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
  }, [images.length]);

  const handleNext = useCallback(() => {
    setImgError(false);
    setIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
  }, [images.length]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") handlePrev();
      else if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, onClose, handlePrev, handleNext]);

  if (!open || images.length === 0) return null;

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth={false}
      PaperProps={{
        style: {
          backgroundColor: "rgba(0, 0, 0, 0.9)",
          boxShadow: "none",
          overflow: "hidden",
          position: "relative",
          maxWidth: "95vw",
          maxHeight: "95vh",
        },
      }}
    >
      {/* 关闭按钮 */}
      <IconButton
        onClick={onClose}
        style={{
          position: "absolute",
          top: "8px",
          right: "8px",
          color: "#fff",
          zIndex: 10,
        }}
      >
        <CloseIcon />
      </IconButton>

      {/* 图片 */}
      {imgError ? (
        <div
          style={{
            width: "400px",
            height: "300px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            color: "#fff",
            gap: "8px",
          }}
        >
          <BrokenImageOutlinedIcon style={{ fontSize: "48px", opacity: 0.5 }} />
          <span style={{ fontSize: "14px", opacity: 0.7 }}>图片加载失败</span>
          <Button
            size="small"
            variant="outlined"
            sx={{ color: "#fff", borderColor: "rgba(255,255,255,0.3)", mt: 1 }}
            onClick={() => setImgError(false)}
          >
            重试
          </Button>
        </div>
      ) : (
        <img
          src={images[index]}
          alt={`preview-${index}`}
          onError={() => setImgError(true)}
          style={{
            maxWidth: "95vw",
            maxHeight: "90vh",
            objectFit: "contain",
            display: "block",
          }}
        />
      )}

      {/* 左右切换 */}
      {images.length > 1 && (
        <>
          <IconButton
            onClick={handlePrev}
            style={{
              position: "absolute",
              top: "50%",
              left: "8px",
              transform: "translateY(-50%)",
              color: "#fff",
              backgroundColor: "rgba(255,255,255,0.15)",
            }}
          >
            <NavigateBeforeIcon />
          </IconButton>
          <IconButton
            onClick={handleNext}
            style={{
              position: "absolute",
              top: "50%",
              right: "8px",
              transform: "translateY(-50%)",
              color: "#fff",
              backgroundColor: "rgba(255,255,255,0.15)",
            }}
          >
            <NavigateNextIcon />
          </IconButton>
          {/* 指示器 */}
          <div
            style={{
              position: "absolute",
              bottom: "12px",
              left: "50%",
              transform: "translateX(-50%)",
              color: "#fff",
              fontSize: "14px",
              opacity: 0.7,
            }}
          >
            {index + 1} / {images.length}
          </div>
        </>
      )}
    </Dialog>
  );
};

export default ImageLightbox;
