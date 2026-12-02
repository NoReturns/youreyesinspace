import { REACH_V15_STOPS } from './ReachV15Preview';
import type { ReachStop } from './ReachDestinations';

const stopsById = new Map(REACH_V15_STOPS.map(stop => [stop.id, stop]));

// Outbound insertions anchored to the retained V14 order. Numeric jump tokens
// use the accepted encounter registry order independently of these placements.
const insertionIds = new Map<string, readonly string[]>([
  ['galaxy:g16', ['l-v15-ngc55']],
  ['l-v14-df2', ['l-v15-leda074886']],
  ['l-v13-ngc4522', ['l-v15-ngc4651']],
  ['l-markarian-chain', ['l-v15-ic3418']],
  ['galaxy:g36', ['l-v15-ngc4490']],
  ['galaxy:g33', ['l-v15-cloud9']],
  ['l-v12-ngc4449', ['l-v15-ngc4214']],
  ['galaxy:g20', ['l-v15-holmberg2x1']],
  ['l-v13-mrk71', ['l-v15-ngc1569']],
  ['l-v12-ngc404', ['l-v15-n6946bh1']],
  ['l-v12-ngc6946', ['l-v15-ngc3079']],
  ['galaxy:g56', ['l-v15-jo206']],
  ['galaxy:g55', ['l-v15-am0644', 'l-v15-pictora']],
  ['l-v14-at2022tsd', ['l-v15-rbh1']],
  ['l-v14-bullet', ['l-v15-orc1']],
  ['l-v14-sunburst', ['l-v15-infinity', 'l-v15-at2022cmc']],
  ['l-v14-hannysvoorwerp', ['l-v15-arp194', 'l-v15-ngc4676']],
  ['l-v14-abell1367', ['l-v15-ngc3314']],
  ['l-v14-ngc5291', ['l-v15-at2018cow']],
]);

export function insertReachV15Stops(previous: readonly ReachStop[]): ReachStop[] {
  return previous.flatMap(stop => [
    stop,
    ...(insertionIds.get(stop.id) ?? []).map(id => stopsById.get(id)!),
  ]);
}
