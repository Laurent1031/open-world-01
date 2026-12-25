// dialogue.js — what the vale's nine villagers say when the courier
// stops to talk (E beside them). Lines are route knowledge first:
// bridges, shortcuts, where glow-stars hide, what the weather does to
// the roads. Talking is how the world teaches its geography, and each
// villager cycles three lines so a second visit still pays.

export const VILLAGER_LINES = {
  Mira: [
    'Every lantern lit is a road home. Start with the tower, courier.',
    'The cart flies on roads and crawls in fields — choose like it matters.',
    'Glow-stars hide off the roads. Eighteen of them. I counted twice.',
  ],
  'Old Tam': [
    'North Bridge for the lighthouse, South Bridge for the pagoda. Both creak honest.',
    'Rain makes the fields soup. In a shower, keep the cart on the road.',
    'I walked to Starfall once. The stones hum when a glow-star is near.',
  ],
  Pell: [
    'Forest cut past Pinewatch saves ten minutes — if your stamina holds.',
    'Sprint the straights, walk the hills. Your legs will thank you.',
    'Butterflies mean flowers, flowers mean no cart ruts. Soft ground, slow wheels.',
  ],
  Sanna: [
    'The compass diamond never lies. The dots are the other landmarks.',
    'Click the map to flag a waypoint. Blue flag, no arguments.',
    'At dusk the lantern posts light the way home. Follow them, not the dark.',
  ],
  'Miller Bram': [
    'North Bridge, then the coast road — and mind the gulls at Beacon Point.',
    'Windmill sails turn faster before rain. Watch them, plan your road.',
    'Cloud shadows race the meadow when the wind is up. So should you.',
  ],
  'Keeper Wren': [
    'Light my lamp and its beam will sweep the whole coast road for you.',
    'The coast road south is long but flat. The highland cut is neither.',
    'Gulls nest by the rocks east of here. A glow-star glints among them.',
  ],
  'Sister Lio': [
    'Five roofs, five eaves of light. Climb when you are ready, courier.',
    'The highland path is rocky — the cart slows, your feet do not.',
    'Fireflies gather where the road bends south. Pretty, and a landmark.',
  ],
  'Farmer June': [
    'Wheat first, festival after. Bring my lantern and the harvest sings.',
    'Sheep know every shortcut through the fields. Watch where they graze.',
    'South Bridge road floods its ruts in rain. The farm track stays firm.',
  ],
  'Warden Ash': [
    'Pinewatch sees the whole vale. Hang a lantern and I will keep the watch.',
    'Deer paths through the pinewood are real paths. Follow one sometime.',
    'A discovered landmark is marked on your map forever. Go and see them all.',
  ],
};

// The line a villager says on the courier's nth conversation with them.
export function talkLine(name, nthTalk) {
  const lines = VILLAGER_LINES[name];
  if (!lines || lines.length === 0) return 'Fine day for the roads, courier.';
  return lines[((nthTalk % lines.length) + lines.length) % lines.length];
}

export function villagerNames() {
  return Object.keys(VILLAGER_LINES);
}
