/* Lagoon Frenzy: Gone Fishing — Static Game Data, Recipes, Upgrades & 36-Island Campaign */
(function (root) {
  'use strict';

  const SPRITE_URLS = {
    pond_bg: 'assets/pond_bg.webp',
    salmon: 'assets/spr_salmon.webp',
    sturgeon: 'assets/spr_sturgeon.webp',
    shellfish: 'assets/spr_shellfish.webp',
    shark: 'assets/spr_shark.webp',
    seahorse: 'assets/spr_seahorse.webp',
    dolphin: 'assets/spr_dolphin.webp',
    bear_swim: 'assets/spr_bear_swim.webp',
    bear_caged: 'assets/spr_bear_caged.webp',
    boat: 'assets/spr_boat.webp',
    heli: 'assets/spr_heli.webp',
    warehouse: 'assets/spr_warehouse.webp',
    factory: 'assets/spr_factory.webp'
  };

  const ANIMALS_DATA = {
    salmon: {
      id: 'salmon',
      name: 'Salmon',
      hotkey: '1',
      emoji: '🐟',
      spriteKey: 'salmon',
      cost: 100,
      sellPrice: 60,
      foodType: 'pellet',
      dropItem: 'red_caviar',
      dropInterval: 10.5,
      hungerRate: 3.6,
      speed: 58,
      color: '#60a5fa',
      accent: '#1d4ed8',
      size: 32,
      role: 'producer',
      desc: 'Eats pond pellets & drops Red Caviar. [Hotkey: 1]'
    },
    sturgeon: {
      id: 'sturgeon',
      name: 'Sturgeon',
      hotkey: '2',
      emoji: '🐡',
      spriteKey: 'sturgeon',
      cost: 1000,
      sellPrice: 600,
      foodType: 'pellet',
      dropItem: 'black_caviar',
      dropInterval: 12.5,
      hungerRate: 3.3,
      speed: 48,
      color: '#a3a380',
      accent: '#4b5563',
      size: 38,
      role: 'producer',
      desc: 'Royal bottom-dweller that produces Black Caviar. [Hotkey: 2]'
    },
    shellfish: {
      id: 'shellfish',
      name: 'Pearl Clam',
      hotkey: '3',
      emoji: '🦪',
      spriteKey: 'shellfish',
      cost: 3000,
      sellPrice: 1800,
      foodType: 'pellet',
      dropItem: 'pearl',
      dropInterval: 14.5,
      hungerRate: 3.0,
      speed: 32,
      color: '#f472b6',
      accent: '#be185d',
      size: 34,
      role: 'producer',
      desc: 'Rare giant clam that produces lustrous Ocean Pearls. [Hotkey: 3]'
    },
    shark: {
      id: 'shark',
      name: 'Guard Shark',
      hotkey: '4',
      emoji: '🦈',
      spriteKey: 'shark',
      cost: 1000,
      sellPrice: 600,
      foodType: 'none',
      dropItem: null,
      dropInterval: 999,
      hungerRate: 0,
      speed: 98,
      color: '#38bdf8',
      accent: '#0369a1',
      size: 40,
      role: 'guard',
      desc: 'Patrols the pond and automatically cages Swimming Bears! [Hotkey: 4]'
    },
    seahorse: {
      id: 'seahorse',
      name: 'Seahorse',
      hotkey: '5',
      emoji: '🐴',
      spriteKey: 'seahorse',
      cost: 1500,
      sellPrice: 900,
      foodType: 'none',
      dropItem: null,
      dropInterval: 999,
      hungerRate: 0,
      speed: 90,
      color: '#fb923c',
      accent: '#c2410c',
      size: 30,
      role: 'collector',
      desc: 'Helpful swimmer that automatically collects floating products! [Hotkey: 5]'
    },
    dolphin: {
      id: 'dolphin',
      name: 'Dolphin',
      hotkey: '6',
      emoji: '🐬',
      spriteKey: 'dolphin',
      cost: 5000,
      sellPrice: 3000,
      foodType: 'mackerel',
      dropItem: 'treasure_chest',
      dropInterval: 13.5,
      hungerRate: 3.4,
      speed: 74,
      color: '#818cf8',
      accent: '#4338ca',
      size: 42,
      role: 'producer',
      desc: 'Eats Mackerel ($60) and dives for Sunken Treasure Chests! [Hotkey: 6]'
    }
  };

  const ITEMS_DATA = {
    // Raw pond products
    red_caviar: { id: 'red_caviar', name: 'Red Caviar', emoji: '🔴', color: '#ef4444', rim: '#fecaca', price: 45, size: 1 },
    black_caviar: { id: 'black_caviar', name: 'Black Caviar', emoji: '⚫', color: '#1e293b', rim: '#94a3b8', price: 220, size: 1 },
    pearl: { id: 'pearl', name: 'Ocean Pearl', emoji: '⚪', color: '#fdf4ff', rim: '#f0abfc', price: 650, size: 1 },
    treasure_chest: { id: 'treasure_chest', name: 'Buried Treasure', emoji: '🧰', color: '#d97706', rim: '#fef08a', price: 1400, size: 2 },
    caged_bear: { id: 'caged_bear', name: 'Caged Bear', emoji: '🐻', color: '#78350f', rim: '#fde047', price: 120, size: 2, spriteKey: 'bear_caged' },

    // Helicopter Imported Goods
    butter: { id: 'butter', name: 'Dairy Butter', emoji: '🧈', color: '#facc15', rim: '#fef9c3', price: 30, importCost: 40, size: 1 },
    jar: { id: 'jar', name: 'Glass Jar', emoji: '🫙', color: '#38bdf8', rim: '#e0f2fe', price: 60, importCost: 80, size: 1 },
    gold_bar: { id: 'gold_bar', name: 'Gold Bullion', emoji: '🪙', color: '#eab308', rim: '#fef08a', price: 240, importCost: 300, size: 1 },
    sushi_supply: { id: 'sushi_supply', name: 'Sushi Rice & Nori', emoji: '🍙', color: '#10b981', rim: '#d1fae5', price: 280, importCost: 350, size: 1 },
    chemical: { id: 'chemical', name: 'Restoration Vial', emoji: '🧪', color: '#a855f7', rim: '#f3e8ff', price: 320, importCost: 400, size: 1 },

    // Processed Factory Products
    refined_red: { id: 'refined_red', name: 'Refined Red Caviar', emoji: '🥣', color: '#f97316', rim: '#ffedd5', price: 110, size: 1 },
    salted_barrel: { id: 'salted_barrel', name: 'Salted Caviar Barrel', emoji: '🛢️', color: '#b45309', rim: '#fde68a', price: 210, size: 1 },
    caviar_butter: { id: 'caviar_butter', name: 'Caviar Sandwich', emoji: '🥪', color: '#ea580c', rim: '#fed7aa', price: 380, size: 1 },
    pickled_black: { id: 'pickled_black', name: 'Pickled Black Caviar', emoji: '🥫', color: '#334155', rim: '#cbd5e1', price: 480, size: 1 },
    packaged_caviar: { id: 'packaged_caviar', name: 'Luxury Caviar Jar', emoji: '🏺', color: '#0284c7', rim: '#bae6fd', price: 890, size: 1 },
    polished_pearl: { id: 'polished_pearl', name: 'Polished Pearl', emoji: '✨', color: '#ec4899', rim: '#fce7f3', price: 1250, size: 1 },
    fine_jewelry: { id: 'fine_jewelry', name: 'Pearl Necklace', emoji: '📿', color: '#9333ea', rim: '#e9d5ff', price: 2400, size: 1 },
    sushi_platter: { id: 'sushi_platter', name: 'Royal Sushi Roll', emoji: '🍣', color: '#16a34a', rim: '#bbf7d0', price: 1850, size: 1 },
    museum_ticket: { id: 'museum_ticket', name: 'Relic & Ticket', emoji: '🎟️', color: '#ca8a04', rim: '#fef08a', price: 3600, size: 1 }
  };

  // 7 Bank Building Pads aligned with the 7 sandy stone-ringed pads in pond_bg.webp
  const BUILDINGS_CONFIG = [
    {
      slotIndex: 0,
      id: 'incubator',
      name: 'Fish Incubator',
      shortName: 'Incubator',
      recipeBadge: '🔴→🐟',
      emoji: '⚙️',
      xRatio: 0.50,
      yRatio: 0.185,
      baseCost: 250,
      input: ['red_caviar'],
      output: 'SPAWN_SALMON',
      processTime: 8.5,
      roofColor: '#3b82f6',
      desc: 'Hatches Red Caviar directly into a live Salmon in the pond!'
    },
    {
      slotIndex: 1,
      id: 'red_refinery',
      name: 'Red Caviar Refinery',
      shortName: 'Refinery',
      recipeBadge: '🔴→🥣',
      emoji: '🏭',
      xRatio: 0.172,
      yRatio: 0.285,
      baseCost: 180,
      input: ['red_caviar'],
      output: 'refined_red',
      processTime: 7.5,
      roofColor: '#22c55e',
      desc: 'Refines raw Red Caviar into Refined Red Caviar.'
    },
    {
      slotIndex: 2,
      id: 'salting_plant',
      name: 'Salting Barrel Plant',
      shortName: 'Salting Plant',
      recipeBadge: '🥣→🛢️',
      emoji: '🛢️',
      xRatio: 0.108,
      yRatio: 0.505,
      baseCost: 320,
      input: ['refined_red'],
      output: 'salted_barrel',
      processTime: 8.5,
      roofColor: '#eab308',
      desc: 'Packs Refined Red Caviar into Salted Caviar Barrels.'
    },
    {
      slotIndex: 3,
      id: 'mixing_plant',
      name: 'Caviar Butter Bakery',
      shortName: 'Bakery',
      recipeBadge: '🛢️+🧈→🥪',
      emoji: '🥪',
      xRatio: 0.145,
      yRatio: 0.72,
      baseCost: 500,
      input: ['salted_barrel', 'butter'],
      output: 'caviar_butter',
      processTime: 9.5,
      roofColor: '#ef4444',
      desc: 'Blends Salted Barrel + Imported Butter into Caviar Sandwiches.'
    },
    {
      slotIndex: 4,
      id: 'black_pack',
      name: 'Black Caviar Cannery',
      shortName: 'Cannery',
      recipeBadge: '⚫+🫙→🏺',
      emoji: '🏺',
      xRatio: 0.828,
      yRatio: 0.285,
      baseCost: 850,
      input: ['black_caviar', 'jar'],
      output: 'packaged_caviar',
      processTime: 9.5,
      roofColor: '#06b6d4',
      desc: 'Packs Sturgeon Black Caviar + Imported Jar into Luxury Caviar Jars.'
    },
    {
      slotIndex: 5,
      id: 'jewelry_works',
      name: 'Pearl & Jewelry Studio',
      shortName: 'Jewelry Studio',
      recipeBadge: '⚪+🪙→📿',
      emoji: '📿',
      xRatio: 0.892,
      yRatio: 0.505,
      baseCost: 1600,
      input: ['pearl', 'gold_bar'],
      output: 'fine_jewelry',
      processTime: 10.5,
      roofColor: '#a855f7',
      desc: 'Crafts Clam Pearls + Imported Gold Bar into Pearl Necklaces.'
    },
    {
      slotIndex: 6,
      id: 'sushi_archive',
      name: 'Royal Sushi & Relic Kitchen',
      shortName: 'Sushi & Relics',
      recipeBadge: '🔴+🍙→🍣 | 🧰+🧪→🎟️',
      emoji: '🍣',
      xRatio: 0.855,
      yRatio: 0.72,
      baseCost: 1200,
      input: ['red_caviar', 'sushi_supply'],
      altInput: ['treasure_chest', 'chemical'],
      output: 'sushi_platter',
      altOutput: 'museum_ticket',
      processTime: 9.5,
      roofColor: '#84cc16',
      desc: 'Makes Royal Sushi (Caviar + Sushi Rice) OR restores Treasure (Chest + Vial)!'
    }
  ];

  const UPGRADE_DEFS = {
    boatLevel: {
      key: 'boatLevel',
      name: 'Speedboat Twin-Turbo & Market VIP',
      shortLabel: 'Boat',
      desc: 'Cuts market sailing time and adds up to +50% VIP bonus coins on every cargo sale.',
      levels: [
        '9.0s Trip (+0% Sale Bonus)',
        '6.5s Trip (+10% Sale Bonus)',
        '4.5s Trip (+20% Sale Bonus)',
        '3.0s Trip (+35% Sale Bonus)',
        '1.8s Trip (+50% Sale Bonus)'
      ],
      durations: [9.0, 6.5, 4.5, 3.0, 1.8],
      saleBonusMult: [1.0, 1.10, 1.20, 1.35, 1.50],
      coinCosts: [0, 250, 600, 1400, 3000],
      starCosts: [0, 2, 4, 6, 8]
    },
    warehouseLevel: {
      key: 'warehouseLevel',
      name: 'Bamboo Pier Warehouse Capacity',
      shortLabel: 'Shed',
      desc: 'Expands pier storage slots so you can stockpile more Caviar, Pearls, Imports & Caged Bears.',
      levels: [
        '15 Crate Slots',
        '28 Crate Slots',
        '45 Crate Slots',
        '70 Crate Slots',
        '110 Crate Slots'
      ],
      caps: [15, 28, 45, 70, 110],
      coinCosts: [0, 200, 500, 1200, 2500],
      starCosts: [0, 2, 4, 6, 8]
    },
    heliLevel: {
      key: 'heliLevel',
      name: 'Cargo Helicopter Rotor & Bulk Contract',
      shortLabel: 'Heli',
      desc: 'Speeds up ingredient imports (Butter, Jars, Gold, Sushi Rice) and discounts import prices up to 25%.',
      levels: [
        '7.0s Flight (0% Discount)',
        '5.0s Flight (-5% Import Cost)',
        '3.5s Flight (-10% Import Cost)',
        '2.4s Flight (-18% Import Cost)',
        '1.5s Flight (-25% Import Cost)'
      ],
      durations: [7.0, 5.0, 3.5, 2.4, 1.5],
      costMult: [1.0, 0.95, 0.90, 0.82, 0.75],
      coinCosts: [0, 220, 550, 1300, 2800],
      starCosts: [0, 2, 4, 6, 8]
    },
    feederLevel: {
      key: 'feederLevel',
      name: 'Auto-Pellet Feeder Spread',
      shortLabel: 'Feeder',
      desc: 'Drops more nutritious fish pellets per click so large schools stay well-fed.',
      levels: [
        '3 Pellets / Click',
        '5 Pellets / Click',
        '8 Pellets / Click',
        '12 Pellets / Click',
        '16 Pellets / Click'
      ],
      counts: [3, 5, 8, 12, 16],
      coinCosts: [0, 180, 450, 1000, 2200],
      starCosts: [0, 2, 4, 6, 8]
    }
  };

  const ACT_NAMES = {
    1: 'Act I: Salmon Cove',
    2: 'Act II: Pearl Reefs',
    3: 'Act III: Grizzly Atolls',
    4: 'Act IV: Royal Masters',
    5: 'Act V: Sunken Atlantis',
    6: "Act VI: Poseidon's Odyssey"
  };

  const CAREER_LEVELS = [
    // ACT I: SALMON COVE (Levels 1 - 6)
    { level: 1, act: 1, title: 'Lagoon Awakening', subtitle: 'Feed Salmon & harvest Red Caviar', startCoins: 250, startAnimals: { salmon: 2 }, startBuildings: [], bearInterval: 28, goldTime: 110, silverTime: 160, rewardStars: 3, goals: { red_caviar: 6, salmon: 4, coins: 350 } },
    { level: 2, act: 1, title: 'Refinery Rapids', subtitle: 'Run the Red Caviar Refinery & cage Bears', startCoins: 300, startAnimals: { salmon: 3 }, startBuildings: ['red_refinery'], bearInterval: 22, goldTime: 135, silverTime: 190, rewardStars: 3, goals: { refined_red: 5, caged_bear: 2, coins: 600 } },
    { level: 3, act: 1, title: 'Barrel & Incubator Bay', subtitle: 'Hatch new Salmon & pack Salted Caviar Barrels', startCoins: 380, startAnimals: { salmon: 2 }, startBuildings: ['incubator', 'red_refinery'], bearInterval: 20, goldTime: 150, silverTime: 210, rewardStars: 4, goals: { salted_barrel: 4, salmon: 5, coins: 900 } },
    { level: 4, act: 1, title: 'Caviar Butter Feast', subtitle: 'Import Butter via Helicopter & bake Caviar Sandwiches', startCoins: 580, startAnimals: { salmon: 4 }, startBuildings: ['red_refinery', 'salting_plant'], bearInterval: 19, goldTime: 165, silverTime: 230, rewardStars: 4, goals: { caviar_butter: 4, red_caviar: 8, coins: 1400 } },
    { level: 5, act: 1, title: 'Shark Patrol Waters', subtitle: 'Hire a Guard Shark & raise your first Sturgeon', startCoins: 1200, startAnimals: { salmon: 3, shark: 1 }, startBuildings: ['red_refinery', 'salting_plant', 'mixing_plant'], bearInterval: 16, goldTime: 175, silverTime: 240, rewardStars: 5, goals: { black_caviar: 4, caviar_butter: 3, sturgeon: 1 } },
    { level: 6, act: 1, title: 'Imperial Black Caviar', subtitle: 'Import Glass Jars & bottle Luxury Black Caviar', startCoins: 1450, startAnimals: { sturgeon: 2, salmon: 2 }, startBuildings: ['black_pack'], bearInterval: 17, goldTime: 175, silverTime: 240, rewardStars: 5, goals: { packaged_caviar: 4, black_caviar: 6, coins: 2600 } },

    // ACT II: PEARL REEFS (Levels 7 - 12)
    { level: 7, act: 2, title: 'Seahorse Helper Cove', subtitle: 'Let the Seahorse gather drops while you make Sushi', startCoins: 2200, startAnimals: { salmon: 4, sturgeon: 1, seahorse: 1 }, startBuildings: ['sushi_archive', 'black_pack'], bearInterval: 16, goldTime: 180, silverTime: 250, rewardStars: 6, goals: { sushi_platter: 4, packaged_caviar: 3, coins: 4200 } },
    { level: 8, act: 2, title: 'Pearl Clam Sanctuary', subtitle: 'Harvest Ocean Pearls & craft Pearl Necklaces', startCoins: 3600, startAnimals: { shellfish: 1, salmon: 3, seahorse: 1 }, startBuildings: ['jewelry_works'], bearInterval: 15, goldTime: 185, silverTime: 260, rewardStars: 6, goals: { pearl: 4, fine_jewelry: 3, coins: 6500 } },
    { level: 9, act: 2, title: 'Bear Grizzly Invasion', subtitle: 'Defend your Pearls and Caviar from waves of Bears!', startCoins: 4200, startAnimals: { shellfish: 2, sturgeon: 2, shark: 1 }, startBuildings: ['jewelry_works', 'black_pack', 'sushi_archive'], bearInterval: 12, goldTime: 190, silverTime: 260, rewardStars: 7, goals: { fine_jewelry: 4, sushi_platter: 4, caged_bear: 5 } },
    { level: 10, act: 2, title: 'Dolphin Treasure Dive', subtitle: 'Toss Mackerel to Dolphins to uncover Buried Treasure', startCoins: 6200, startAnimals: { dolphin: 1, shellfish: 1, seahorse: 1 }, startBuildings: ['jewelry_works', 'sushi_archive'], bearInterval: 15, goldTime: 195, silverTime: 270, rewardStars: 7, goals: { treasure_chest: 3, museum_ticket: 2, coins: 10000 } },
    { level: 11, act: 2, title: 'Archipelago Tycoon', subtitle: 'Run a full Caviar, Jewelry & Relic empire', startCoins: 7500, startAnimals: { dolphin: 1, shellfish: 2, sturgeon: 2, seahorse: 1, shark: 1 }, startBuildings: ['red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'jewelry_works', 'sushi_archive'], bearInterval: 13, goldTime: 210, silverTime: 290, rewardStars: 8, goals: { caviar_butter: 4, fine_jewelry: 4, museum_ticket: 3, coins: 15000 } },
    { level: 12, act: 2, title: 'Coral Reef Finale', subtitle: 'Master all 7 shore factories for the Reef Trophy!', startCoins: 9500, startAnimals: { dolphin: 2, shellfish: 2, sturgeon: 2, salmon: 4, seahorse: 1, shark: 2 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'jewelry_works', 'sushi_archive'], bearInterval: 11, goldTime: 230, silverTime: 320, rewardStars: 8, goals: { sushi_platter: 5, fine_jewelry: 5, museum_ticket: 4, coins: 22000 } },

    // ACT III: GRIZZLY ATOLLS (Levels 13 - 18)
    { level: 13, act: 3, title: 'Emerald Atoll Express', subtitle: 'Upgrade your Speedboat to ship Caviar Barrels at lightning speed', startCoins: 1100, startAnimals: { salmon: 5, seahorse: 1 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant'], bearInterval: 14, goldTime: 165, silverTime: 230, rewardStars: 6, goals: { salted_barrel: 8, caviar_butter: 5, coins: 5500 } },
    { level: 14, act: 3, title: 'Grizzly Whirlpool Siege', subtitle: 'Heavy Bear ambush! Deploy Guard Sharks & cage 8 Grizzlies', startCoins: 2400, startAnimals: { sturgeon: 2, salmon: 4, shark: 1 }, startBuildings: ['black_pack', 'red_refinery'], bearInterval: 9.5, goldTime: 175, silverTime: 245, rewardStars: 7, goals: { caged_bear: 8, packaged_caviar: 5, coins: 7500 } },
    { level: 15, act: 3, title: 'Golden Caviar Regatta', subtitle: 'Import Jars & Butter in bulk with an upgraded Helicopter', startCoins: 3200, startAnimals: { sturgeon: 3, salmon: 4, seahorse: 1 }, startBuildings: ['red_refinery', 'salting_plant', 'mixing_plant', 'black_pack'], bearInterval: 13, goldTime: 185, silverTime: 260, rewardStars: 7, goals: { packaged_caviar: 6, caviar_butter: 6, coins: 11000 } },
    { level: 16, act: 3, title: 'Oyster Pearl Blitz', subtitle: 'Cultivate a school of 4 Giant Pearl Clams & craft Jewelry', startCoins: 5400, startAnimals: { shellfish: 2, seahorse: 1, shark: 1 }, startBuildings: ['jewelry_works'], bearInterval: 13, goldTime: 190, silverTime: 265, rewardStars: 8, goals: { shellfish: 4, pearl: 8, fine_jewelry: 5, coins: 14000 } },
    { level: 17, act: 3, title: 'Dolphin Armada Cove', subtitle: 'Feed 3 Dolphins Mackerel & restore Sunken Relics', startCoins: 7800, startAnimals: { dolphin: 2, salmon: 3, seahorse: 1 }, startBuildings: ['sushi_archive'], bearInterval: 12, goldTime: 200, silverTime: 275, rewardStars: 8, goals: { dolphin: 3, treasure_chest: 6, museum_ticket: 4, coins: 18000 } },
    { level: 18, act: 3, title: 'Grand Cannery Archipelago', subtitle: 'Coordinate Sushi Rolls, Luxury Black Caviar & Sandwiches', startCoins: 6800, startAnimals: { sturgeon: 3, salmon: 5, seahorse: 2, shark: 1 }, startBuildings: ['red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'sushi_archive'], bearInterval: 11, goldTime: 210, silverTime: 290, rewardStars: 9, goals: { sushi_platter: 6, packaged_caviar: 6, caviar_butter: 6, coins: 24000 } },

    // ACT IV: ROYAL OCEAN MASTERS (Levels 19 - 24)
    { level: 19, act: 4, title: 'Sunken Galleon Trench', subtitle: 'Deep-sea treasure hunt with Dolphins & Pearl Clams', startCoins: 8500, startAnimals: { dolphin: 2, shellfish: 2, seahorse: 2, shark: 1 }, startBuildings: ['jewelry_works', 'sushi_archive'], bearInterval: 11, goldTime: 210, silverTime: 290, rewardStars: 9, goals: { museum_ticket: 5, fine_jewelry: 5, treasure_chest: 6, coins: 28000 } },
    { level: 20, act: 4, title: "Poseidon's Banquet", subtitle: 'Prepare a royal feast of Sushi Platters, Luxury Jars & Sandwiches', startCoins: 7200, startAnimals: { salmon: 6, sturgeon: 3, seahorse: 2, shark: 1 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'sushi_archive'], bearInterval: 10.5, goldTime: 215, silverTime: 300, rewardStars: 9, goals: { sushi_platter: 8, packaged_caviar: 7, caviar_butter: 7, coins: 32000 } },
    { level: 21, act: 4, title: 'Diamond Reef Syndicate', subtitle: 'High-stakes Pearl Necklace & Relic export marathon', startCoins: 9800, startAnimals: { shellfish: 3, dolphin: 2, seahorse: 2, shark: 2 }, startBuildings: ['jewelry_works', 'sushi_archive', 'black_pack'], bearInterval: 10, goldTime: 220, silverTime: 305, rewardStars: 10, goals: { fine_jewelry: 8, museum_ticket: 6, caged_bear: 6, coins: 38000 } },
    { level: 22, act: 4, title: "Kraken's Grizzly Storm", subtitle: 'Non-stop Grizzly Bear raids while building a fortune from scratch!', startCoins: 5000, startAnimals: { salmon: 4, sturgeon: 2, shellfish: 1, shark: 2, seahorse: 1 }, startBuildings: ['red_refinery', 'black_pack', 'jewelry_works'], bearInterval: 8.5, goldTime: 225, silverTime: 310, rewardStars: 10, goals: { caged_bear: 12, fine_jewelry: 5, packaged_caviar: 6, coins: 35000 } },
    { level: 23, act: 4, title: 'Imperial Marina Metropolis', subtitle: 'Operate all 7 factories at peak capacity with upgraded transport', startCoins: 11000, startAnimals: { dolphin: 2, shellfish: 3, sturgeon: 3, salmon: 5, seahorse: 2, shark: 2 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'jewelry_works', 'sushi_archive'], bearInterval: 9.5, goldTime: 235, silverTime: 320, rewardStars: 11, goals: { sushi_platter: 8, fine_jewelry: 7, museum_ticket: 6, coins: 45000 } },
    { level: 24, act: 4, title: 'Crown of the Seven Seas', subtitle: 'Claim the Royal Masters Trophy before entering Sunken Atlantis!', startCoins: 14000, startAnimals: { dolphin: 3, shellfish: 3, sturgeon: 3, salmon: 6, seahorse: 2, shark: 2 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'jewelry_works', 'sushi_archive'], bearInterval: 9.0, goldTime: 250, silverTime: 340, rewardStars: 12, goals: { sushi_platter: 10, fine_jewelry: 10, museum_ticket: 8, coins: 60000 } },

    // ACT V: SUNKEN ATLANTIS (Levels 25 - 30)
    { level: 25, act: 5, title: 'Gates of Sunken Atlantis', subtitle: 'Dive into bioluminescent waters & recover Ancient Relics', startCoins: 10500, startAnimals: { dolphin: 2, shellfish: 2, seahorse: 2, shark: 1 }, startBuildings: ['jewelry_works', 'sushi_archive'], bearInterval: 9.0, goldTime: 210, silverTime: 295, rewardStars: 12, goals: { treasure_chest: 8, museum_ticket: 6, fine_jewelry: 6, coins: 48000 } },
    { level: 26, act: 5, title: 'Sapphire Clam Sanctuary', subtitle: 'Raise 5 Giant Pearl Clams & export 10 Pearl Necklaces', startCoins: 12000, startAnimals: { shellfish: 3, sturgeon: 2, seahorse: 2, shark: 2 }, startBuildings: ['jewelry_works', 'black_pack'], bearInterval: 8.8, goldTime: 220, silverTime: 305, rewardStars: 12, goals: { shellfish: 5, fine_jewelry: 10, packaged_caviar: 8, coins: 55000 } },
    { level: 27, act: 5, title: 'Atlantean Sushi Symposium', subtitle: 'Rapid-fire Sushi Rolls & Caviar Sandwiches for the Sea Council', startCoins: 9200, startAnimals: { salmon: 7, sturgeon: 3, seahorse: 2, shark: 2 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant', 'mixing_plant', 'sushi_archive'], bearInterval: 8.5, goldTime: 220, silverTime: 310, rewardStars: 13, goals: { sushi_platter: 12, caviar_butter: 10, salted_barrel: 10, coins: 52000 } },
    { level: 28, act: 5, title: 'Polar Bear Armada Blitz', subtitle: 'Fierce Grizzly & Polar Bear tempest! Cage 15 Bears while crafting!', startCoins: 11500, startAnimals: { dolphin: 2, sturgeon: 3, salmon: 5, shark: 2, seahorse: 2 }, startBuildings: ['black_pack', 'sushi_archive', 'red_refinery'], bearInterval: 7.5, goldTime: 225, silverTime: 315, rewardStars: 13, goals: { caged_bear: 15, museum_ticket: 7, packaged_caviar: 8, coins: 58000 } },
    { level: 29, act: 5, title: 'Trident Treasury Vault', subtitle: 'Command a pod of 4 Dolphins & restore 10 Sunken Relics', startCoins: 15000, startAnimals: { dolphin: 3, shellfish: 3, seahorse: 2, shark: 2 }, startBuildings: ['jewelry_works', 'sushi_archive', 'black_pack'], bearInterval: 8.2, goldTime: 235, silverTime: 325, rewardStars: 14, goals: { dolphin: 4, museum_ticket: 10, fine_jewelry: 9, coins: 68000 } },
    { level: 30, act: 5, title: 'Heart of Atlantis Citadel', subtitle: 'Conquer Act V with all 7 shore factories running in harmony!', startCoins: 16500, startAnimals: { dolphin: 3, shellfish: 4, sturgeon: 3, salmon: 6, seahorse: 3, shark: 2 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'jewelry_works', 'sushi_archive'], bearInterval: 8.0, goldTime: 245, silverTime: 335, rewardStars: 15, goals: { sushi_platter: 12, fine_jewelry: 11, museum_ticket: 10, coins: 78000 } },

    // ACT VI: POSEIDON'S ODYSSEY (Levels 31 - 36)
    { level: 31, act: 6, title: 'Maelstrom Pioneer', subtitle: 'Start from a bare island with zero factories and build an empire!', startCoins: 6500, startAnimals: { salmon: 4, sturgeon: 2, seahorse: 1 }, startBuildings: [], bearInterval: 9.0, goldTime: 240, silverTime: 330, rewardStars: 15, goals: { caviar_butter: 8, packaged_caviar: 8, fine_jewelry: 6, coins: 65000 } },
    { level: 32, act: 6, title: 'Golden Fleet Regatta', subtitle: 'Put your Lv.5 Speedboat & Helicopter to the ultimate speed test!', startCoins: 14500, startAnimals: { dolphin: 3, shellfish: 3, sturgeon: 4, seahorse: 2, shark: 2 }, startBuildings: ['black_pack', 'jewelry_works', 'sushi_archive'], bearInterval: 8.0, goldTime: 230, silverTime: 320, rewardStars: 16, goals: { packaged_caviar: 12, fine_jewelry: 12, museum_ticket: 10, coins: 85000 } },
    { level: 33, act: 6, title: 'Abyssal Pearl Dynasty', subtitle: 'Maintain 6 Pearl Clams and 4 Dolphins under heavy Bear siege', startCoins: 18000, startAnimals: { shellfish: 4, dolphin: 3, seahorse: 3, shark: 2 }, startBuildings: ['jewelry_works', 'sushi_archive'], bearInterval: 7.2, goldTime: 240, silverTime: 330, rewardStars: 16, goals: { shellfish: 6, dolphin: 4, fine_jewelry: 14, museum_ticket: 11, coins: 95000 } },
    { level: 34, act: 6, title: 'Imperial Shogun Feast', subtitle: 'Deliver 15 Royal Sushi Rolls, 12 Luxury Jars & 12 Caviar Sandwiches', startCoins: 16000, startAnimals: { salmon: 8, sturgeon: 4, seahorse: 3, shark: 2 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'sushi_archive'], bearInterval: 7.5, goldTime: 245, silverTime: 340, rewardStars: 18, goals: { sushi_platter: 15, packaged_caviar: 12, caviar_butter: 12, coins: 92000 } },
    { level: 35, act: 6, title: 'Wrath of the Grizzly Titan', subtitle: 'Cage 20 Swimming Bears while amassing a 110,000 Coin Treasury!', startCoins: 19000, startAnimals: { dolphin: 3, shellfish: 4, sturgeon: 4, salmon: 6, seahorse: 3, shark: 3 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'jewelry_works', 'sushi_archive'], bearInterval: 6.5, goldTime: 255, silverTime: 350, rewardStars: 18, goals: { caged_bear: 20, fine_jewelry: 12, museum_ticket: 12, coins: 110000 } },
    { level: 36, act: 6, title: 'Legend of Gone Fishing', subtitle: 'The 36th Island Ultimate Finale! Become Immortal Lord of the Seven Seas!', startCoins: 24000, startAnimals: { dolphin: 4, shellfish: 4, sturgeon: 4, salmon: 8, seahorse: 3, shark: 3 }, startBuildings: ['incubator', 'red_refinery', 'salting_plant', 'mixing_plant', 'black_pack', 'jewelry_works', 'sushi_archive'], bearInterval: 6.8, goldTime: 270, silverTime: 370, rewardStars: 25, goals: { sushi_platter: 16, fine_jewelry: 16, museum_ticket: 14, coins: 150000 } }
  ];

  const AWARDS_LIST = [
    { id: 'first_catch', title: 'First Splash', icon: '🐟', desc: 'Complete your first Pond Level.' },
    { id: 'bear_wrangler', title: 'Grizzly Wrangler', icon: '🐻', desc: 'Cage 10 Swimming Bears across your career.' },
    { id: 'caviar_chef', title: 'Caviar Connoisseur', icon: '🥪', desc: 'Produce 10 Caviar Sandwiches or Luxury Jars.' },
    { id: 'pearl_jeweler', title: 'Royal Jeweler', icon: '📿', desc: 'Craft 5 Pearl Necklaces from Ocean Pearls.' },
    { id: 'dolphin_diver', title: 'Sunken Archaeologist', icon: '🐬', desc: 'Recover 5 Buried Treasures with Dolphins.' },
    { id: 'gold_angler', title: 'Gold Medal Angler', icon: '🥇', desc: 'Beat any level within Gold Medal target time.' },
    { id: 'fleet_admiral', title: 'Fleet Admiral', icon: '🚤', desc: 'Upgrade your Speedboat or Helicopter to Level 3+.' },
    { id: 'combo_master', title: 'Combo Virtuoso', icon: '🔥', desc: 'Reach a 5x rapid pickup swipe combo.' },
    { id: 'sea_emperor', title: 'Archipelago Emperor', icon: '👑', desc: 'Complete Act IV (Island 24) or Act VI (Island 36).' }
  ];

  const DEFAULT_PROFILE = {
    playerName: "Captain Marina's Cove",
    stars: 6,
    unlockedLevel: 1,
    levelMedals: {},
    totalBearsCaged: 0,
    totalCaviarCrafted: 0,
    totalJewelryCrafted: 0,
    totalTreasureFound: 0,
    ambience: 'day',
    audio: {
      sfxEnabled: true,
      bgmEnabled: true,
      volume: 0.75
    },
    graphics: {
      webglWater: true
    },
    awards: {},
    upgrades: {
      warehouseLevel: 1,
      boatLevel: 1,
      heliLevel: 1,
      feederLevel: 1
    }
  };

  const exportsObj = {
    SPRITE_URLS,
    ANIMALS_DATA,
    ITEMS_DATA,
    BUILDINGS_CONFIG,
    UPGRADE_DEFS,
    ACT_NAMES,
    CAREER_LEVELS,
    AWARDS_LIST,
    DEFAULT_PROFILE
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = exportsObj;
  } else {
    root.LagoonData = exportsObj;
  }
})(typeof window !== 'undefined' ? window : globalThis);
