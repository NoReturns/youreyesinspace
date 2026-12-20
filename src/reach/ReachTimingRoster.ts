import { reachNavigationAnchorId } from './ReachV18Saturn';
import catalogue from './ReachTimingCatalogue.json';
import { REACH_V17_INFO, type ReachV17Encounter } from './ReachV17';
import { V18_PLACEMENTS, V18_STOPS } from './ReachV18Registry';

/** The accepted timing catalogue, plus the V18 stops and their new neighbours in an isolated batch build. */
const ordinary = ['ordinary', [240, 900], [240, 900], [240, 900], [120, 220]];
const added = V18_PLACEMENTS.flatMap(({ ids, before, after }) => {
  const chain = [before, ...ids, after];
  return chain.slice(1).flatMap((id, i) => {
    const from = chain[i];
    const leg = reachNavigationAnchorId(from) === reachNavigationAnchorId(id)
      ? ['coincident', ...ordinary.slice(1)] : ordinary;
    return [[from + '|' + id, leg], [id + '|' + from, leg]] as [string, unknown][];
  });
});
export const REACH_TIMING_ROSTER: typeof catalogue = !V18_STOPS.length ? catalogue : {
  ...catalogue,
  destinations: { ...catalogue.destinations, ...Object.fromEntries(V18_STOPS.map(({ id, developerEncounter }) => {
    if (developerEncounter === 'coma-inside-crowd') {
      const hold = [480, 480] as const;
      return [id, ['other authored field', 'observation', 46, hold, hold, hold, hold]];
    }
    const seconds = REACH_V17_INFO[developerEncounter as ReachV17Encounter].hold, hold = [seconds, seconds];
    return [id, ['other authored field', 'observation', hold[0], hold, hold, hold, hold]];
  })) },
  legs: { ...catalogue.legs, ...Object.fromEntries(added) },
  authoredEncounters: { ...catalogue.authoredEncounters, ...Object.fromEntries(V18_STOPS.map(stop => [stop.id, stop.developerEncounter])) },
} as typeof catalogue;
