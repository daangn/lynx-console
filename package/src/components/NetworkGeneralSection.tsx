import { useThemeColors } from "../styles/ThemeContext";
import { fontWeight } from "../styles/theme";
import type { NetworkEntry } from "../types";
import { getGeneralInfo } from "../utils/networkFormat";
import { NetworkTableRow } from "./NetworkTableRow";
import "./NetworkPanel.css";

export const NetworkGeneralSection = ({
  network,
}: {
  network: NetworkEntry;
}) => {
  const colors = useThemeColors();
  return (
    <view>
      <view className={"np-detailSectionHeader"}>
        <text
          className={"t3"}
          style={{ fontWeight: fontWeight.bold, color: colors.fg.neutral }}
        >
          General
        </text>
      </view>
      <view
        className={"np-dataBox np-table"}
        style={{ backgroundColor: colors.palette.gray100 }}
      >
        {getGeneralInfo(network).map((item) => (
          <NetworkTableRow key={item.key} name={item.key} value={item.value} />
        ))}
      </view>
    </view>
  );
};
