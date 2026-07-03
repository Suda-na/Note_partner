import { ColorPaletteProps } from "notetypes";
import React from "react";
import { colorList } from "utility/miscsUtils";
import ColorCircle from "./ColorCircle";
import "./ColorPalette.scss";

const ColorPalette = (props: ColorPaletteProps) => {
  const { color, onChangeColor } = props;
  return (
    <div className="color-palette">
      {colorList.map((colorItem) => (
        <ColorCircle
          key={colorItem}
          colorSelectClass={color === colorItem ? "button-click" : ""}
          onChangeColor={onChangeColor}
          colorItem={colorItem}
        />
      ))}
    </div>
  );
};

export default ColorPalette;
