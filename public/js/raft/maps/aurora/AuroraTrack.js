// Extended Aurora track data (~1,680m Alpine Rollercoaster + Split Glacier Ridge)
// Points are [x, y, z] in world metres.
export const AURORA_TRACK = Object.freeze({
  id: 'aurora',
  surface: 'snow',
  width: 22.5,
  startU: 0.020,
  finishU: 0.958,
  tension: 0.48,
  sampleCount: 1680,
  bankDesignSpeed: 22,
  points: [
    [0, 72.0, 32],
    [0, 70.0, -28],
    [-26, 56.0, -94],   // Opening drop sweeping HARD LEFT 90°
    [-96, 42.0, -134],
    [-170, 37.0, -150],
    [-222, 44.0, -200], // 95° Hairpin RIGHT + climbing Ridge 1
    [-228, 58.0, -274],
    [-172, 66.0, -336], // Peak 1 crest
    [-88, 54.0, -368],
    [-2, 38.0, -384],   // Fast straight East chute (Split Glacier Island #1)
    [80, 26.0, -414],
    [136, 22.0, -476],  // 100° Hairpin WEST + climbing Ridge 2
    [126, 32.0, -554],
    [68, 46.0, -610],
    [-8, 52.0, -636],   // Peak 2 crest
    [-80, 40.0, -668],
    [-130, 24.0, -726], // Sharp turn SOUTH-EAST into Deep Gorge
    [-120, 15.0, -802],
    [-62, 15.0, -864],
    [14, 28.0, -898],   // Climbing Ridge 3 & curving RIGHT (Split Glacier Island #2)
    [82, 39.0, -938],
    [98, 42.0, -1010],
    [54, 28.0, -1074],  // Downhill S-curve finale
    [-16, 18.0, -1126],
    [-58, 25.0, -1192], // Peak 4 crest
    [-32, 28.0, -1264],
    [0, 12.0, -1332],
    [0, 1.0, -1398],
    [0, 0.0, -1464]
  ]
});
