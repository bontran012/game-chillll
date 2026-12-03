// =============================================================================
// REBUILT MAP 1: HẺM NÚI HOÀNG HÔN V2 (Sunset Waterfall Canyon)
// ~1,320m, 32m wide river, 72m -> 0m across 3 dramatic roaring waterfall plunges
// + Crystal Lantern Cavern (0.66..0.77, roof +12.5m), min curve radius >= 48m!
// =============================================================================
export const CANYON_TRACK = Object.freeze({
  id: 'canyon',
  surface: 'water',
  width: 32.0,
  startU: 0.022,
  finishU: 0.955,
  tension: 0.45,
  sampleCount: 1320,
  bankDesignSpeed: 28,
  caveSpan: [0.66, 0.77],
  caveCeilingOffset: 12.5,
  waterfallDrops: [
    { uStart: 0.125, uEnd: 0.175, name: 'Thác Hoàng Hôn I' },
    { uStart: 0.415, uEnd: 0.465, name: 'Thác Đập Gỗ II' },
    { uStart: 0.805, uEnd: 0.860, name: 'Đại Thác Vực Sâu III' }
  ],
  points: [
    [0, 72.0, 34],
    [0, 71.5, -18],
    [-4, 70.5, -72],
    [-14, 65.5, -124],   // Approaching Plunge #1
    [-26, 54.0, -174],   // Waterfall Plunge #1 (-15m)!
    [-34, 51.0, -228],
    [-26, 49.5, -284],   // Split Emerald Island Zone
    [-4, 48.2, -338],
    [22, 47.0, -390],
    [40, 45.8, -444],    // Floodgate #1 approach
    [36, 41.0, -498],
    [16, 28.0, -548],    // Waterfall Plunge #2 (-18m)!
    [-12, 24.5, -600],
    [-36, 23.2, -654],   // Red-Rock Rapids & Pendulum #1
    [-34, 22.2, -710],
    [-10, 21.2, -764],   // Water Spout Slalom
    [20, 20.4, -818],
    [38, 19.6, -872],    // Entering Crystal Cavern (u ~ 0.66)
    [32, 18.6, -928],    // Deep Crystal Cavern
    [10, 17.4, -982],    // Glowing Underground Stream
    [-12, 16.0, -1036],  // Exiting Crystal Cavern (u ~ 0.77)
    [-20, 11.5, -1088],  // Approaching Grand Plunge #3
    [-10, 2.5, -1140],   // Grand Sunset Waterfall Plunge #3 (-14m)!
    [4, 0.5, -1194],
    [0, 0.0, -1250],     // Sunset Finish Lagoon
    [0, 0.0, -1306]
  ]
});
