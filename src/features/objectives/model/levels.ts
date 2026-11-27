import type { Level } from '../../../shared/levels';

export const levels: Level[] = [
  { id: 1, name: '浅层晶脉', seed: 37917, moves: 18,
    objectives: [{ color: 'emerald', count: 12 }, { color: 'amber', count: 10 }], armor: [] },
  { id: 2, name: '凝霜断层', seed: 10832, moves: 20,
    objectives: [{ armor: 8 }, { color: 'sapphire', count: 18 }],
    armor: [[19, 1], [20, 1], [27, 2], [28, 2], [35, 1], [36, 1]],
    starters: [[27, 'row'], [28, 'column']] },
  { id: 3, name: '棱镜矿心', seed: 62859, moves: 23,
    objectives: [{ armor: 14 }, { color: 'violet', count: 22 }, { color: 'ruby', count: 18 }],
    armor: [[18, 2], [19, 1], [20, 1], [26, 2], [27, 2], [28, 2], [34, 1], [35, 1], [36, 2]],
    starters: [[27, 'prism'], [28, 'burst']] },
  { id: 4, name: '双层共振试炼', seed: 90417, moves: 26, dual: true,
    ports: [18, 42, 21, 45],
    objectives: [{ armor: 14 }, { color: 'sapphire', count: 18 }, { color: 'amber', count: 14 }],
    armor: [[10, 1], [11, 2], [17, 1], [18, 2], [19, 1], [21, 1], [25, 2], [26, 1], [27, 1], [33, 1], [34, 2], [42, 2], [43, 1], [45, 1]],
    backArmor: [[12, 2], [13, 1], [18, 1], [20, 1], [21, 2], [22, 1], [28, 1], [29, 2], [35, 1], [36, 1], [37, 2], [42, 1], [44, 1], [45, 2]] },
];
