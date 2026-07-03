import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import { ColorCircleProps } from "notetypes";
import React, { useState } from "react";
import "./ColorCircle.scss";

const ColorCircle = (props: ColorCircleProps) => {
  const { colorSelectClass, colorItem, onChangeColor } = props;
  const [isOverColor, setIsOverColor] = useState<boolean>(false);

  const onColorClick = (color: string, event: React.MouseEvent) => {
    onChangeColor(color);
  };

  const handleColorHover = () => {
    setIsOverColor(true);
  };
  const handleColorExit = () => {
    setIsOverColor(false);
  };

  const isSelected = colorSelectClass === "button-click";

  return (
    <button
      className={`color-circle ${isSelected ? "color-circle--selected" : ""}`}
      onMouseEnter={handleColorHover}
      onMouseLeave={handleColorExit}
      style={{
        backgroundColor: colorItem,
        borderColor:
          isSelected ? colorItem
          : isOverColor ? "#333"
          : "#d0d0d0",
      }}
      onClick={(event) => onColorClick(colorItem, event)}
      type="button"
      aria-label={`选择颜色 ${colorItem}`}
    >
      {isSelected && (
        <CheckCircleIcon className="color-circle__check" />
      )}
    </button>
  );
};

export default ColorCircle;
