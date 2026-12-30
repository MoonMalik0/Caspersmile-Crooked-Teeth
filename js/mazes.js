/* The six levels of Mint Run. Which of them win something is set in offer.js.
   map: # is wall, a dot is a lane with a mint in it, B is the bowl the sweets jump out of, and - is a tunnel: out on one side, in on the other.
     Lanes are one square wide and never end, so there is always another way out. Both halves of a map are the same.
   foes: [kind, speed as a part of yours]. rest, hunt: how many seconds the sweets wander about, then how many they come after you.
   putty: how many seconds an impression kit holds them still. To make a level easier, lower the speeds, or raise rest and putty.
   floor: [middle, edge]. wall: [foot, top]. glow: how much the walls shine. dark: 1 for a level played at night. */
window.CS = window.CS || {};
CS.MAZES = [
  { floor: ['#FF9FA8', '#F58A97'], wall: ['#E8D6E2', '#FFFFFF'], table: '#5CBCFF', bowl: '#0092FF', sweets: ['#0092FF', '#FFFFFF', '#FFD84D', '#F0528E'],
    foes: [['bug', 0.74], ['jelly', 0.7], ['gum', 0.66]], rest: 4.5, hunt: 12, putty: 6,
    map: [
      '###############',
      '#.............#',
      '#.###.###.###.#',
      '#.............#',
      '#.###.BBB.###.#',
      '#...#.BBB.#...#',
      '#.#.#.BBB.#.#.#',
      '#.#.........#.#',
      '#.#.###.###.#.#',
      '#.............#',
      '###############'
    ] },
  { floor: ['#B7B4FF', '#A29DF5'], wall: ['#2B49C9', '#5C86FF'], table: '#E9E4FF', bowl: '#FFFFFF', sweets: ['#F0528E', '#FFD84D', '#5FE0C4', '#787FF9'],
    foes: [['bug', 0.79], ['jelly', 0.77], ['jaw', 0.72], ['gum', 0.68]], rest: 4, hunt: 13, putty: 5.5,
    map: [
      '###################',
      '#.................#',
      '#.###.###.###.###.#',
      '#.....#.....#.....#',
      '#.###.#.BBB.#.###.#',
      '-.......BBB.......-',
      '#.###.#.BBB.#.###.#',
      '#.....#.....#.....#',
      '#.###.#.###.#.###.#',
      '#.................#',
      '###################'
    ] },
  { floor: ['#FFDF9E', '#FFCF84'], wall: ['#C22C68', '#FF7FAE'], table: '#FFB3CF', bowl: '#FFFFFF', sweets: ['#EE3E57', '#FFFFFF', '#9A6BF2', '#5FE0C4'],
    foes: [['bug', 0.83], ['jelly', 0.81], ['jaw', 0.77], ['toffee', 0.74]], rest: 4, hunt: 15, putty: 5.2,
    map: [
      '###################',
      '#.................#',
      '#.#####.###.#####.#',
      '#.................#',
      '#.#.###.BBB.###.#.#',
      '-.#.#...BBB...#.#.-',
      '#.#.#.#.BBB.#.#.#.#',
      '#.#...#.....#...#.#',
      '#.#.#####.#####.#.#',
      '#.................#',
      '###################'
    ] },
  { floor: ['#3A2788', '#2A1B6C'], wall: ['#6A35E0', '#C9A5FF'], glow: 0.5, dark: 1, table: '#1D1350', bowl: '#5FE0C4', sweets: ['#9A6BF2', '#F0528E', '#FFD84D', '#5FE0C4'],
    foes: [['bug', 0.85], ['jelly', 0.83], ['toffee', 0.79], ['gum', 0.76]], rest: 3.5, hunt: 15, putty: 5,
    map: [
      '###################',
      '#.................#',
      '#.###.###.###.###.#',
      '#.................#',
      '#.###.#.###.#.###.#',
      '#.#...#.....#...#.#',
      '#.#.#.#.BBB.#.#.#.#',
      '-...#.#.BBB.#.#...-',
      '#.###.#.BBB.#.###.#',
      '#...#.........#...#',
      '#.#.#.#######.#.#.#',
      '#.#...#.....#...#.#',
      '#.###.#.###.#.###.#',
      '#.................#',
      '###################'
    ] },
  { floor: ['#0F6B8C', '#0B5472'], wall: ['#2FB6CC', '#C8F7FF'], table: '#0A7FA6', bowl: '#FFD84D', sweets: ['#FFD84D', '#FF8FB5', '#FFFFFF', '#F0528E'],
    foes: [['bug', 0.87], ['jelly', 0.84], ['jaw', 0.8], ['gum', 0.77]], rest: 3.5, hunt: 15, putty: 4.8,
    map: [
      '###################',
      '#.................#',
      '#.#.###.#.#.###.#.#',
      '#.#...#.#.#.#...#.#',
      '#.#.#.#.#.#.#.#.#.#',
      '#...#.#.....#.#...#',
      '#.###.#.BBB.#.###.#',
      '-.......BBB.......-',
      '#.#.###.BBB.###.#.#',
      '#.#.............#.#',
      '#.#.#.#.#.#.#.#.#.#',
      '#...#.#.#.#.#.#...#',
      '#.###.#.#.#.#.###.#',
      '#.................#',
      '###################'
    ] },
  { floor: ['#1B2566', '#131A4E'], wall: ['#006FD6', '#7CD0FF'], glow: 0.65, dark: 1, table: '#0D1440', bowl: '#EE3E57', sweets: ['#EE3E57', '#FFD84D', '#787FF9', '#FFFFFF'],
    foes: [['bug', 0.88], ['jelly', 0.85], ['jaw', 0.81], ['toffee', 0.79], ['gum', 0.76]], rest: 3.5, hunt: 15, putty: 4.6,
    map: [
      '#######################',
      '#.....................#',
      '#.###.###.#.#.###.###.#',
      '#...#.....#.#.....#...#',
      '#.#.#.###.#.#.###.#.#.#',
      '-.#...#.........#...#.-',
      '#.#.#.#.#.BBB.#.#.#.#.#',
      '#...#...#.BBB.#...#...#',
      '#.#.###.#.BBB.#.###.#.#',
      '-.#.#...#.....#...#.#.-',
      '#.#.#.#.#.#.#.#.#.#.#.#',
      '#.#...#...#.#...#...#.#',
      '#.#.#####.#.#.#####.#.#',
      '#.....................#',
      '#######################'
    ] }
];
