// quests.js — the Festival of Lanterns: one long errand that crosses the
// whole vale, so finishing it means having seen the world. Each step
// sends the courier to a landmark; the route line and the map always
// point at the current step, and every delivery lights that place up.

export const QUEST_TITLE = 'The Festival of Lanterns';

export const QUEST_STEPS = [
  {
    landmark: 'emberwick',
    title: 'Collect the festival lanterns',
    detail: 'Mira waits by the Emberwick well with a crate of unlit lanterns.',
    action: 'Talk to Mira',
    done: 'Crate secured. Six lanterns, six landmarks, one dusk.',
    carry: 'Lantern crate',
  },
  {
    landmark: 'pinewatch',
    title: 'Hang a lantern at Pinewatch Tower',
    detail: 'North through the pines. The forest road is slower; the cut is shorter.',
    action: 'Hang the lantern',
    done: 'Pinewatch glows above the trees.',
    carry: 'Lantern crate',
  },
  {
    landmark: 'windmill',
    title: 'Light the Windmill Crossroads',
    detail: 'Back south-east to where every road meets. Mind the turning sails.',
    action: 'Light the crossroads',
    done: 'Travellers will find the crossroads tonight.',
    carry: 'Lantern crate',
  },
  {
    landmark: 'beacon',
    title: 'Carry a lantern to Beacon Point',
    detail: 'Cross the River Liss by the North Bridge, then ride the coast road east.',
    action: 'Light the lighthouse lamp',
    done: 'The Beacon Point lamp sweeps the sea again.',
    carry: 'Lantern crate',
  },
  {
    landmark: 'pagoda',
    title: 'Climb to the Lantern Pagoda',
    detail: 'South down the coast road, or back over the bridges — your choice of route.',
    action: 'Light the pagoda',
    done: 'Five roofs of light over the highland.',
    carry: 'Lantern crate',
  },
  {
    landmark: 'sunfield',
    title: 'Deliver the last lantern to Sunfield Farm',
    detail: 'West across the South Bridge to the wheat fields.',
    action: 'Deliver the lantern',
    done: 'Sunfield hangs its lantern over the barn door.',
    carry: 'One lantern',
  },
  {
    landmark: 'emberwick',
    title: 'Return to Emberwick for the festival',
    detail: 'Home again. Every light you hung is visible from the village green.',
    action: 'Begin the festival',
    done: 'The vale is lit, end to end. Happy festival, courier.',
    carry: 'Empty crate',
  },
];

// The step the courier is on, or null once the festival has begun.
export function currentStep(state) {
  return state.questIndex < QUEST_STEPS.length ? QUEST_STEPS[state.questIndex] : null;
}

// Places already lit, for the map's golden markers.
export function litLandmarks(state) {
  const lit = new Set();
  for (let i = 0; i < Math.min(state.questIndex, QUEST_STEPS.length); i++) {
    lit.add(QUEST_STEPS[i].landmark);
  }
  return lit;
}
