# The Reach Universe - agent guidance

This fork contains both the original interactive Universe explorer and the
autonomous Reach presentation used by the Windows screensaver. Read the
relevant code and README.md before editing. Preserve explorer behavior when
changing shared code unless the task explicitly calls for a shared change.

Reach development is independent. Use independent astronomical research and original
implementations. Do not audit, compare against, or synchronize with the historical
upstream project. Do not import upstream code, shaders, assets, catalogue entries,
designs, or other content. Preserve historical licensing obligations, attribution,
and repository ancestry. Existing historical references document provenance.

**Permanent design principle**

> The Reach presents an observational reconstruction of the universe as known from Earth. Destinations outside the Solar System retain fixed astronomical navigation anchors and their observed historical appearance. Local encounter animations are permitted, but speculative evolutionary advancement, cosmological drift and distance-dependent aging are prohibited. Scientific navigation geometry must remain independent of artistic presentation.

Keep changes focused and maintainable. Inspect Git status first, preserve
unrelated work, and make sensible decisions within the requested scope.
Use existing utilities where they fit; justify a different approach when it
improves the result. Investigate problems, challenge weak approaches, and
make routine decisions within the approved scope without unnecessary
permission requests.

Reach's route, camera, and saved journey are connected contracts. For changes
to contracts shared with Screensaver, check both repositories, including
itinerary order, checkpoint shape, migration, and reset behavior when
relevant. If Screensaver is unavailable, report that limitation rather than
claiming compatibility. Validate restoration of existing journeys. Keep
development previews isolated from production journey state. For panorama
changes, preserve one authoritative camera pose across displays and check
both single-monitor and multi-monitor presentation.

Use astronomical sources and procedural approximations accurately. Check
provenance, attribution, offline behavior, and rendering cost when changing
data, imagery, assets, or visual effects. Refer to NOTICE.md and the relevant
source or validation reports for details.

Run relevant focused scripts and typecheck for affected code; use broader
builds or suites when the change warrants them. Inspect the application in a
browser when visual appearance is an acceptance criterion. Automated checks
do not establish owner visual acceptance.

Fullscreen testing policy. Native fullscreen sessions take over the owner's
computer, so headless rendering and automated validation are the default.
Native fullscreen validation needs the owner's explicit authorization for that
testing session. Desktop inactivity alone is not authorization. Plan native
validation as one consolidated batch wherever practical. Do not automatically
retry an interrupted or unsuccessful fullscreen run. Do not launch over games,
fullscreen applications or other owner activity. Do not terminate applications
or ordinary production screensaver sessions to obtain desktop access. Do not
change Windows screensaver settings to make testing easier. Use targeted
regression checks while iterating, and complete regression runs at meaningful
acceptance milestones. This policy governs development tools and agents; it does
not change ordinary Windows screensaver activation or production behavior.

Only the human owner may write to a remote. Agents must never run `git push`,
`git push --tags`, remote merges, `gh release create` or upload, cloud deployment
commands, or any other remote-write action, even if a later request casually
asks to publish. Agents may prepare local commits and checked commands for the
owner to execute manually. This rule has no implied exceptions.

Do not reset owner journey data without explicit authorization.

Report changed files, executed validation and results, remaining risks, and
unverified assumptions. Distinguish observed behavior from code findings
and inference. README.md, NOTICE.md, and the relevant Docs/Reports files
provide details; do not duplicate them here.
