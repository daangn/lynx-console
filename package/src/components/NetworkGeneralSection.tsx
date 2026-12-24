import type { NetworkEntry } from "../types";
import { getGeneralInfo } from "../utils/networkFormat";
import { NetworkTableRow } from "./NetworkTableRow";
import { Section } from "./Section";
import "./NetworkPanel.css";

export const NetworkGeneralSection = ({
  network,
}: {
  network: NetworkEntry;
}) => (
  <Section title="General" className={"np-table s-col"}>
    {getGeneralInfo(network).map((item) => (
      <NetworkTableRow key={item.key} name={item.key} value={item.value} />
    ))}
  </Section>
);
