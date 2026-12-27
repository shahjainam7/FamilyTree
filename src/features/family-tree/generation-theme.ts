export interface GenerationTheme {
  label: string;
  accent: string;
  accentSoft: string;
  border: string;
  badgeBg: string;
  badgeText: string;
  edge: string;
  edgeOnDark: string;
  laneBg: string;
}

/**
 * Harmonious heritage color grading for family tree generations.
 * Cycles cleanly for trees deeper than 6 generations so every horizontal
 * level remains instantly distinguishable when the tree grows wide.
 */
const GENERATION_PALETTE: GenerationTheme[] = [
  {
    label: "Gen 1",
    accent: "#233D35",
    accentSoft: "#EEF3F0",
    border: "#B7C7BF",
    badgeBg: "#E1EAE4",
    badgeText: "#1E362F",
    edge: "#3B594F",
    edgeOnDark: "#8CC7B1",
    laneBg: "rgba(35, 61, 53, 0.035)",
  },
  {
    label: "Gen 2",
    accent: "#2E625B",
    accentSoft: "#EDF4F3",
    border: "#B3CDC9",
    badgeBg: "#DCEBE8",
    badgeText: "#214A45",
    edge: "#3F736B",
    edgeOnDark: "#7CC2BC",
    laneBg: "rgba(46, 98, 91, 0.03)",
  },
  {
    label: "Gen 3",
    accent: "#556E4F",
    accentSoft: "#F0F4EE",
    border: "#C3D0BF",
    badgeBg: "#E3EBDF",
    badgeText: "#3C5237",
    edge: "#627A5C",
    edgeOnDark: "#A9C89D",
    laneBg: "rgba(85, 110, 79, 0.03)",
  },
  {
    label: "Gen 4",
    accent: "#8E6734",
    accentSoft: "#F8F2E8",
    border: "#DFCCA8",
    badgeBg: "#F3E6CE",
    badgeText: "#63461F",
    edge: "#9C7A4A",
    edgeOnDark: "#E4C185",
    laneBg: "rgba(142, 103, 52, 0.035)",
  },
  {
    label: "Gen 5",
    accent: "#8B5440",
    accentSoft: "#F7EFEA",
    border: "#DEC3B8",
    badgeBg: "#F1E1DA",
    badgeText: "#663A2A",
    edge: "#9A6957",
    edgeOnDark: "#DDA58D",
    laneBg: "rgba(139, 84, 64, 0.03)",
  },
  {
    label: "Gen 6",
    accent: "#495C66",
    accentSoft: "#EEF2F4",
    border: "#BCC7CE",
    badgeBg: "#DFE7EB",
    badgeText: "#33434C",
    edge: "#5D717C",
    edgeOnDark: "#9BB8C7",
    laneBg: "rgba(73, 92, 102, 0.035)",
  },
];

export function getGenerationTheme(generation: number): GenerationTheme {
  const safeGen = Math.max(1, Math.floor(generation) || 1);
  const index = (safeGen - 1) % GENERATION_PALETTE.length;
  const base = GENERATION_PALETTE[index];
  return {
    ...base,
    label: `Gen ${safeGen}`,
  };
}

export const MEMORIAL_STYLE = {
  cardBg: "#F2EEE6",
  border: "#C9C0B0",
  badgeBg: "#E6DFD2",
  badgeText: "#5B5347",
  avatarBg: "#DDD5C6",
  avatarText: "#4A4338",
};
