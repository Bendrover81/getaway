// Boss names, catchphrases, portraits. Plain English, no brand names.
export const BOSSES = {
  red: {
    id: 'kev', zone: 'red', name: 'BIG KEV',
    phrase: 'This road is mine.',
    portrait: 'port-kev', music: 'kev', hp: 16, score: 4000,
  },
  topend: {
    id: 'swoop', zone: 'topend', name: 'SERGEANT SWOOP',
    phrase: 'Eyes up. The sky is watching.',
    portrait: 'port-swoop', music: 'swoop', hp: 14, score: 4200,
  },
  kimberley: {
    id: 'ronnie', zone: 'kimberley', name: 'RONNIE THE ROO',
    phrase: 'Stand still and take the hit.',
    portrait: 'port-ronnie', music: 'ronnie', hp: 14, score: 4400,
  },
  pilbara: {
    id: 'duke', zone: 'pilbara', name: 'DUKE AND THE DINGO RIDERS',
    phrase: 'Ride or get run down.',
    portrait: 'port-duke', music: 'duke', hp: 18, score: 4600,
  },
  nullarbor: {
    id: 'warlord', zone: 'nullarbor', name: 'THE WARLORD',
    phrase: 'Burn the highway.',
    portrait: 'port-warlord', music: 'warlord', hp: 16, score: 4800,
  },
  coastal: {
    id: 'barry', zone: 'coastal', name: 'BARRY AND BERYL',
    phrase: 'Holiday traffic. Our rules.',
    portrait: 'port-barry', music: 'barry', hp: 15, score: 5000,
  },
  snowy: {
    id: 'reg', zone: 'snowy', name: 'RAGE REG',
    phrase: 'Get off my road.',
    portrait: 'port-reg', music: 'reg', hp: 3, score: 5200, spins: true,
  },
  queensland: {
    id: 'clive', zone: 'queensland', name: 'CATTLE BARON CLIVE',
    phrase: 'The herd owns this highway.',
    portrait: 'port-clive', music: 'clive', hp: 16, score: 5400,
  },
};

export function bossForZone(zoneId) {
  return BOSSES[zoneId] || BOSSES.red;
}
