// =============================================================================
// RAFT RACE — TEAMS (đọc bởi main.js qua façade raft_race.js)
// =============================================================================

export const RAFT_TEAMS = [
  {
    id: 'red',
    name: 'Rồng Lửa',
    colorHex: 0xef4444,
    accentHex: 0xfca5a5,
    cssColor: '#ef4444',
    bgGradient: 'linear-gradient(135deg, #ef4444, #b91c1c)',
    flagEmoji: '🔥',
    aiSpecies: 'cat',
    aiColor: '#ff9f43',
    laneOffset: -5.1
  },
  {
    id: 'blue',
    name: 'Cá Voi Xanh',
    colorHex: 0x0ea5e9,
    accentHex: 0x7dd3fc,
    cssColor: '#0ea5e9',
    bgGradient: 'linear-gradient(135deg, #0ea5e9, #0369a1)',
    flagEmoji: '🌊',
    aiSpecies: 'penguin',
    aiColor: '#a0c4ff',
    laneOffset: -1.7
  },
  {
    id: 'yellow',
    name: 'Rái Cá Vàng',
    colorHex: 0xf59e0b,
    accentHex: 0xfde68a,
    cssColor: '#f59e0b',
    bgGradient: 'linear-gradient(135deg, #f59e0b, #b45309)',
    flagEmoji: '⚡',
    aiSpecies: 'dog',
    aiColor: '#ffd3b6',
    laneOffset: 1.7
  },
  {
    id: 'green',
    name: 'Ếch Xanh',
    colorHex: 0x10b981,
    accentHex: 0x6ee7b7,
    cssColor: '#10b981',
    bgGradient: 'linear-gradient(135deg, #10b981, #047857)',
    flagEmoji: '🍃',
    aiSpecies: 'frog',
    aiColor: '#a8e6cf',
    laneOffset: 5.1
  }
];

export function getRaftTeam(id) {
  return RAFT_TEAMS.find((t) => t.id === id) || null;
}
