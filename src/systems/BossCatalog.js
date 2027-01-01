// Boss names, catchphrases, clues, portraits. Plain English, no brand names.
export const BOSSES = {
  red: {
    id: 'kev', zone: 'red', name: 'BIG KEV',
    phrase: 'This road is mine.',
    clue: 'Grab oil on the dirt, jump the crossroads, and splat his windshield. Strip carriages, then shoot.',
    portrait: 'port-kev', music: 'kev', hp: 28, score: 4000,
  },
  topend: {
    id: 'swoop', zone: 'topend', name: 'SERGEANT SWOOP',
    phrase: 'Eyes up. The sky is watching.',
    clue: 'Hit the jumps to get a clear shot at the chopper. Watch the bouncing pipe bombs.',
    portrait: 'port-swoop', music: 'swoop', hp: 30, score: 4200,
  },
  kimberley: {
    id: 'ronnie', zone: 'kimberley', name: 'RONNIE THE ROO',
    phrase: 'Stand still and take the hit.',
    clue: 'Watch the landing shadow. He crouches, then slams down on your lane.',
    portrait: 'port-ronnie', music: 'ronnie', hp: 32, score: 4400,
  },
  pilbara: {
    id: 'duke', zone: 'pilbara', name: 'DUKE AND THE DINGO RIDERS',
    phrase: 'Ride or get run down.',
    clue: 'Oil the pack when they flash, then take Duke. Watch the flying chains.',
    portrait: 'port-duke', music: 'duke', hp: 34, score: 4600,
  },
  nullarbor: {
    id: 'warlord', zone: 'nullarbor', name: 'THE WARLORD',
    phrase: 'Burn the highway.',
    clue: 'Molotovs burst into burning puddles. Steer around the fire and shoot the tanks.',
    portrait: 'port-warlord', music: 'warlord', hp: 36, score: 4800,
  },
  coastal: {
    id: 'barry', zone: 'coastal', name: 'BARRY AND BERYL',
    phrase: 'Holiday traffic. Our rules.',
    clue: 'They chuck the holiday gear first. Drift-ram the caravan after the flash.',
    portrait: 'port-barry', music: 'barry', hp: 38, score: 5000,
  },
  snowy: {
    id: 'reg', zone: 'snowy', name: 'RAGE REG',
    phrase: 'Get off my road.',
    clue: 'Spin him out three times. Drift, pin, oil, or shoot after the flash.',
    portrait: 'port-reg', music: 'reg', hp: 3, score: 5200, spins: true,
  },
  queensland: {
    id: 'roadhog', zone: 'queensland', name: 'ROAD HOG',
    phrase: 'This highway is my wallow.',
    clue: 'He snorts, then charges. Drift-ram or shoot after the flash.',
    portrait: 'port-roadhog', music: 'clive', hp: 40, score: 5400,
  },
};

export function bossForZone(zoneId) {
  return BOSSES[zoneId] || BOSSES.red;
}
