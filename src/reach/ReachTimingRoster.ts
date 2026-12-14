import catalogue from './ReachTimingCatalogue.json';
import { REACH_V18_BATCH1_IDS, REACH_V18_BATCH1_INFO, v18Placements } from './ReachV18Batch1';
import { REACH_V18_BATCH1 } from './ReachV18Batch1Flag';

/** The accepted timing catalogue, plus the Batch 1 stops and their new neighbours in an isolated batch build. */
const ordinary = ['ordinary', [240, 900], [240, 900], [240, 900], [120, 220]];
const added = v18Placements.flatMap(({ ids, before, after }) => {
  const chain = [before, ...ids, after];
  return chain.slice(1).flatMap((id, i) => [[`${chain[i]}|${id}`, ordinary], [`${id}|${chain[i]}`, ordinary]] as [string, unknown][]);
});
export const REACH_TIMING_ROSTER: typeof catalogue = !REACH_V18_BATCH1 ? catalogue : {
  ...catalogue,
  destinations: { ...catalogue.destinations, ...Object.fromEntries(REACH_V18_BATCH1_IDS.map(id => {
    const hold = [REACH_V18_BATCH1_INFO[id].hold, REACH_V18_BATCH1_INFO[id].hold];
    return ['l-v18-' + id, ['other authored field', 'observation', hold[0], hold, hold, hold, hold]];
  })) },
  legs: { ...catalogue.legs, ...Object.fromEntries(added) },
  authoredEncounters: { ...catalogue.authoredEncounters, ...Object.fromEntries(REACH_V18_BATCH1_IDS.map(id => ['l-v18-' + id, id])) },
} as typeof catalogue;
