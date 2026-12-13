// Emberdeep tuning: three temple depths, each a larger maze with a tighter clock.
export const VIEW = { width: 1280, height: 720 };
export const LEVELS = [
  { name: 'Depth I — The Drowned Steps', cols: 17, rows: 11, time: 150, coins: 8, torches: 3, braids: 3 },
  { name: 'Depth II — Hall of Ash', cols: 23, rows: 15, time: 210, coins: 12, torches: 4, braids: 5 },
  { name: 'Depth III — Heart of Emberdeep', cols: 29, rows: 19, time: 270, coins: 16, torches: 5, braids: 8 },
];
export const SCORE = {
  coin: 50, torch: 25, key: 150, levelClear: 500, timeBonusPerSecond: 5, stepPenalty: 1,
  comboWindow: 8, comboMax: 5, // idols grabbed in quick succession multiply: ×1…×5
};
export const PLAYER = { moveCooldown: 0.11, sightRadius: 3.4, torchRadius: 5.2 };
export const COLORS = {
  wall: '#4d3780', wallTop: '#8468c4', floor: '#261b42', floorAlt: '#312257',
  fog: '#090614', gold: '#ffd94d', ember: '#ff8a3d', teal: '#3fe0c5', ink: '#f7efdb',
};
