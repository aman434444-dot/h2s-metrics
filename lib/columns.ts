export const COL_KEYS = ["srNo", "channel", "metric", "previous", "current", "how", "range"] as const;
export type ColKey = (typeof COL_KEYS)[number];

export type Col = {
  key: ColKey;
  label: string;
  width: number;   // px (used for min table width and fixed columns)
  flex?: boolean;  // takes the remaining space
  edit?: boolean;  // editable column
};

export const COLUMNS: Col[] = [
  { key: "srNo", label: "Sr.no", width: 70 },
  { key: "channel", label: "Channel", width: 170 },
  { key: "metric", label: "Metric", width: 260 },
  { key: "previous", label: "Previous Week", width: 220, edit: true },
  { key: "current", label: "Current Week", width: 220, edit: true },
  { key: "how", label: "How to calculate", width: 360, flex: true },
  { key: "range", label: "Healthy range", width: 210 },
];
