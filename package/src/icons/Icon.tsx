import { isWebPlatform } from "../shared/isWebPlatform";
import { ICONS, type IconName } from "./icons.generated";

export type { IconName };

interface IconProps {
  name: IconName;
  color: string;
  size?: number;
}

// Icons are single-color bitmaps, so the color comes from tint-color.
// Web has no tint-color, so the icon is used as a mask over a background color
export const Icon = ({ name, color, size = 16 }: IconProps) => {
  const box = { width: `${size}px`, height: `${size}px`, flexShrink: 0 };

  if (isWebPlatform) {
    return (
      <view
        style={{
          ...box,
          backgroundColor: color,
          maskImage: `url(${ICONS[name]})`,
          maskSize: "100% 100%",
          maskRepeat: "no-repeat",
        }}
      />
    );
  }

  return <image src={ICONS[name]} tint-color={color} style={box} />;
};
