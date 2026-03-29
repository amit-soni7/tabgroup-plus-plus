import type { GroupColor } from "../../types/models";
import { GROUP_COLORS } from "../../shared/constants";

interface ColorPickerProps {
  currentColor: GroupColor;
  onChange: (color: GroupColor) => void;
  containerClassName?: string;
  buttonClassName?: string;
  ringOffsetClassName?: string;
}

const colorKeys = Object.keys(GROUP_COLORS) as GroupColor[];

export default function ColorPicker({
  currentColor,
  onChange,
  containerClassName,
  buttonClassName,
  ringOffsetClassName = "ring-offset-tg-frame",
}: ColorPickerProps) {
  return (
    <div className={`flex items-center gap-1.5 ${containerClassName ?? ""}`}>
      {colorKeys.map((color) => (
        <button
          key={color}
          onClick={() => onChange(color)}
          className={`w-5 h-5 rounded-full transition-transform hover:scale-110 ${
            buttonClassName ?? ""
          } ${
            color === currentColor
              ? `ring-2 ring-tg-text ring-offset-1 ${ringOffsetClassName}`
              : ""
          }`}
          style={{ backgroundColor: GROUP_COLORS[color].hex }}
          title={GROUP_COLORS[color].label}
        />
      ))}
    </div>
  );
}
