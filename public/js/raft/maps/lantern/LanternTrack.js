// =============================================================================
// REBUILT MAP 2: LỄ HỘI HOA ĐĂNG PHỐ CỔ V2 (Imperial Lantern Festival Canal)
// ~1,440m, 34m wide imperial canal, 58m -> 0m across 3 sculpted Lotus Stone Weirs,
// grand sweeping festival turns (min radius >= 50m), zero obstacle overlaps!
// =============================================================================
export const LANTERN_TRACK = Object.freeze({
  id: 'lantern',
  surface: 'water',
  width: 34.0,
  startU: 0.020,
  finishU: 0.956,
  tension: 0.45,
  sampleCount: 1440,
  bankDesignSpeed: 30,
  weirDrops: [
    { uStart: 0.145, uEnd: 0.195, name: 'Đập Đá Hoa Sen I' },
    { uStart: 0.445, uEnd: 0.495, name: 'Đập Guồng Nước II' },
    { uStart: 0.850, uEnd: 0.900, name: 'Đại Đập Cổng Rồng III' }
  ],
  points: [
    [0, 58.0, 34],
    [0, 57.5, -22],      // Hội An Lantern Harbor Start
    [-6, 56.5, -80],
    [-24, 53.5, -136],   // Approaching Stone Weir #1
    [-54, 42.5, -186],   // Stone Weir Cascade #1 (-13m)!
    [-98, 39.5, -228],   // Sweeping Scenic Turn Left
    [-132, 38.2, -278],
    [-138, 37.2, -338],  // Floating Market Split Island #1
    [-116, 36.2, -396],
    [-72, 35.2, -444],
    [-18, 34.2, -482],   // Imperial Floodgate #1
    [32, 29.5, -522],
    [68, 19.0, -568],    // Stone Weir Cascade #2 (-15m)!
    [88, 16.5, -624],    // Grand Waterwheel Terrace
    [80, 15.6, -684],
    [48, 14.8, -738],    // Lantern Pendulum & Sweeper Open Zone
    [0, 14.0, -784],
    [-46, 13.2, -830],   // Rolling Lantern Barrels Lane
    [-70, 12.4, -886],
    [-56, 11.6, -944],   // Floating Market Split Island #2
    [-18, 10.8, -996],
    [22, 9.8, -1048],    // Approaching Final Dragon Weir #3
    [36, 4.0, -1104],    // Stone Weir Cascade #3 (-10m)!
    [22, 0.8, -1162],
    [4, 0.0, -1220],     // Grand Festival Harbor Finish Plaza
    [0, 0.0, -1280],
    [0, 0.0, -1340]
  ]
});
