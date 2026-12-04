// Tuning values and catalog data for Lantern Dash.

export const LANE_W = 2.6;
export const LANE_X = [-LANE_W, 0, LANE_W];

// Speed in world units (metres) per second.
export const START_SPEED = 15;
export const MAX_SPEED = 34;
export const ACCEL = 0.0032; // speed gained per metre travelled
export const speedAt = (s) => Math.min(MAX_SPEED, START_SPEED + Math.max(0, s) * ACCEL);

export const GRAVITY = 36;
export const JUMP_V = 12; // apex about 2.0
export const SHOES_JUMP_V = 18; // apex about 4.5
export const SLAM_V = -30;
export const ROLL_TIME = 0.62;
export const PLAYER_H = 1.7;
export const ROLL_H = 0.8;
export const PHW = 0.32; // player half width
export const PHD = 0.35; // player half depth
export const STEP_UP = 0.45;
export const LANE_SWITCH_SPEED = LANE_W / 0.12;
export const FLY_HEIGHT = 8;
export const SPAWN_AHEAD = 175;

export const VAN = { L: 9, W: 2.1, H: 2.5 };
export const RAMP_L = 6;

export const SCOOTER_TIME = 30;
export const MAX_MULTIPLIER = 30;
export const REVIVE_TIME = 5;

export const POWERUPS = {
  magnet: { name: 'Magnet', desc: 'Pulls nearby coins to you.', base: 10, step: 2.5, color: '#e5484d', icon: 'magnet' },
  lantern: { name: 'Sky Lantern', desc: 'Floats you above the street.', base: 7, step: 1.5, color: '#f5a524', icon: 'lantern' },
  shoes: { name: 'Spring Shoes', desc: 'Jump much higher and further.', base: 10, step: 2.5, color: '#3ccf91', icon: 'jump' },
  doubler: { name: 'Score Doubler', desc: 'Doubles the points you earn.', base: 10, step: 2.5, color: '#8b7bff', icon: 'doubler' },
};
export const POWER_KEYS = Object.keys(POWERUPS);
export const UPGRADE_COSTS = [500, 1000, 2000, 4000, 8000];
export const MAX_UPGRADE = UPGRADE_COSTS.length;
export const powerupDuration = (type, level) => POWERUPS[type].base + POWERUPS[type].step * level;

export const CHARACTERS = [
  {
    id: 'mika', name: 'Mika', desc: 'Night courier who knows every shortcut.', price: 0, cur: 'coins',
    skin: '#f1c7a3', top: '#e8742c', pants: '#2d3a5c', shoes: '#f4f4f4', hair: '#2a1a12', accent: '#f5c13a', hat: 'cap', bag: true,
  },
  {
    id: 'tano', name: 'Tano', desc: 'Drums on market crates between shifts.', price: 2500, cur: 'coins',
    skin: '#c98d62', top: '#2f9e6e', pants: '#1f2433', shoes: '#e14b4b', hair: '#14100c', accent: '#f2f2f2', hat: 'headphones', bag: false,
  },
  {
    id: 'rui', name: 'Rui', desc: 'Fastest noodle runner on the block.', price: 6000, cur: 'coins',
    skin: '#e9b98f', top: '#c8323c', pants: '#3a3a44', shoes: '#202020', hair: '#3b2416', accent: '#ffd166', hat: 'bandana', bag: true,
  },
  {
    id: 'bea', name: 'Bea', desc: 'Lantern maker with energy to spare.', price: 10, cur: 'charms',
    skin: '#8d5a3b', top: '#7b52d6', pants: '#2b2f4a', shoes: '#ffd23f', hair: '#120d0a', accent: '#3ccf91', hat: 'beanie', bag: false,
  },
];

export const BOARDS = [
  { id: 'classic', name: 'Teal Folder', desc: 'The trusty starter scooter.', price: 0, cur: 'coins', deck: '#2ab3a6', trim: '#e9eef5', glow: false },
  { id: 'ember', name: 'Ember', desc: 'Orange deck with hot trim.', price: 3000, cur: 'coins', deck: '#e8592c', trim: '#ffd166', glow: false },
  { id: 'neon', name: 'Night Glow', desc: 'Lights up the whole street.', price: 7000, cur: 'coins', deck: '#5b3fd0', trim: '#3cf2c1', glow: true },
];

export const SHOP_ITEMS = [
  { id: 'scooter1', name: 'Scooter', desc: 'One ride. Lasts 30 seconds and takes a crash for you.', price: 300, cur: 'coins', icon: 'scooter' },
  { id: 'scooter5', name: 'Scooter pack', desc: 'Five scooters at a lower price.', price: 1300, cur: 'coins', icon: 'scooter' },
  { id: 'box', name: 'Mystery box', desc: 'Coins, scooters or a jade charm.', price: 600, cur: 'coins', icon: 'box' },
  { id: 'charm', name: 'Jade charm', desc: 'Spend charms to keep running after a crash.', price: 3000, cur: 'coins', icon: 'charm' },
];

export const DAILY_WORDS = [
  'LANTERN', 'NOODLE', 'DUMPLING', 'MARKET', 'SKEWER', 'TEAPOT', 'SCOOTER',
  'NEON', 'MANGO', 'GINGER', 'SESAME', 'BAMBOO', 'LYCHEE', 'WONTON',
];
export const DAILY_REWARD = { charms: 2, coins: 500 };
