# MicrobiomeSimulator

[**Open the simulator**](https://inquilinekea.github.io/MicrobiomeSimulator/)

An offline gut microbiome simulator for education and exploratory research.
Explore the colon at different scales, follow bacterial families, compare diets
and examine simulated samples. The model is illustrative, not a clinical prediction.

Open `index.html` in a modern browser. There is no installer, server, or
internet requirement. The model guide contains links to the supporting studies.

**Written with AI assistance.** The code and this README were produced by an AI
coding assistant on 2026-12-25: 12,229 lines across 37 files arrived in the first
commit at 18:17 local time, with two further feature commits at 19:25 and 19:40.
The commit history is all under one human name and does not distinguish any
hand-written part, so take the whole of it as assisted work unless you know
otherwise. The human contribution was the specification and the direction, and
the Seed1337 sample described below came from a person, not from the assistant.
The 68 checks in `check.cjs` are the assistant's own; nothing here has been
independently validated.

## Public data

**Classic** uses illustrative starting shares. **Seed1337** is a historical
snapshot of one voluntarily shared microbiome sample, not a random seed or
a description of someone's current health. Microbiomes change over time.
Only positive relative abundances are included: 37 genus entries and 55
species entries, indexed separately in `Seed1337.js`. The dataset contains
no spreadsheet, other participant profiles or raw reads. Diet and metabolite
settings are scenario assumptions, not sequencing measurements.

Do not commit personal reports, exports or screenshots, or attach them to
issues. Local file imports stay in the browser. To try the simulator, download
and extract the full repository, then open `index.html`.

## Starting distributions

Select **Classic** in the header, then choose Seed1337 and the
Genus or Species resolution. Start the run, inspect the paused starting values, and
press Play or +1 day. A new start replaces the in-memory history.

- Classic uses 120 bacteria and one methane-producing archaeon, with seven
  simulated days of history. **Species > Live** can filter to 55 additional
  Classic taxa. Their model roles and starting shares are illustrative,
  not detections in a particular sample.
- Each workbook start uses only one column of one sheet. Genus and species
  rows are never pooled. The library shows the unnormalized source percentage
  and flags approximate role assignments.
- Workbook distributions are normalized for rounding error. An initial zero is
  never seeded. Taxonomic labels alone do not establish metabolic capability.
- Both Seed1337 starts default to **Vegetarian**. High butyrate and very low TMAO
  were reported separately, not measured in the workbook. Starting indices
  of 160 and 2 are illustrative. The Seed1337 TMAO readout scales the reference
  signal by 0.04 throughout the run, not a fitted clearance or production
  rate. Compare `tmao` with `unscaledTmao` in exported history. The scaling
  is specific to this scenario, not to the Vegetarian preset in general.
- For Seed1337, `Roseburia sp900542495` is the positive species row. Choose
  **Inputs & trends** and select Roseburia to track the genus total, or open
  a library row and select Track abundance.

## Lab results

**Species > Workbook** browses the starting fractions without restarting the
run. They are not raw reads and the assay is unspecified. Genus versus
species is not 16S versus 26S.

### Simulated marker pairs

Open **Species > 16S > Simulated**. Choose lumen fluid or outer mucus in a
region, or sample the last rectal evacuation. **Sample
both markers** takes a new draw. Switching to **26S** keeps the same sample,
even as the simulation advances. Starting a new run clears the generated pair.
Select 1,000, 10,000 or 50,000 reads per marker. Download each marker as a
separate simulated CSV. These are read-count tables, not DNA sequences.

- The 16S view groups the active modeled bacterial and archaeal labels by
  genus, preserving workbook suffixes and excluding Blastocystis. Unknown
  assignments remain proxies. Live mass is weighted by regional guild
  occupancy and representative attachment. Fluid samples underrepresent
  cells bound to particles or entrained in the stool matrix. A stool sample
  uses the actual model loss at the last exit, not the current community.
- The yeast 26S view uses five **illustrative** genus signals, not workbook
  detections. Meal inputs, regional transport, exchange with a wall reservoir
  and clearance change those signals. A passing portion exchanges signal
  with the fluid on its route. These indices do not feed back into biomass.
- An arbitrary, fixed label-dependent recovery factor and seeded draws with
  replacement model uneven recovery and finite sampling. Rare labels may be
  missed. Each marker has a separate denominator: equal library sizes say
  nothing about the relative biomass of bacteria and fungi. Neither assay
  predicts an individual's test result or identifies an active protein.

### Lab > Sequencing

Enter **Lab** to pause the main run. Collect a new simulated pair or use
**Save to lab** in Species to copy the displayed pair without drawing again.
**All available** collects fluid and mucus in the chosen region plus the
last evacuation, if any. The latter uses its actual exit time, not the time
of the button press. Library depth applies independently to each marker.

- Schedule draws every 6 or 24 hours from the time you enable the schedule,
  or choose **At evacuation** for a stool pair per new release. The main
  clock drives the schedule, including time jumps. Interval sampling does
  not redraw unchanged stool. **+1 day** advances the main run, not trials.
- Select a stacked column to inspect the pair. Colors represent the six
  most abundant labels across the displayed libraries, with remaining
  reads grouped as Other. The table retains individual labels, including
  those with sampling weight but no reads. The 16S starting column groups
  original workbook fractions or Classic initial shares by genus. It is
  not a measured marker result or an expected read distribution.
- Shannon uses natural logs; Simpson is 1 minus the sum of squared shares.
  Bray-Curtis compares the inspected and reference **relative** read
  distributions, from 0 (identical) to 1 (disjoint). Empty libraries have
  no diversity or distance estimate. Different sampling sites, times and
  read depths can all influence the result. Pre-draw 16S sampling mass and
  26S signal are separate model quantities, not absolute concentrations.
- Samples and comparisons stay in memory for this run. **Export marker CSV**
  saves a long table for one marker, not a single-sample import file. Export
  each marker before reloading or resetting. Keep all exports private.

### Lab > Dairy & immunity

Open **Dairy & immunity** from the Colon meal controls or Lab. Start with
milk, 12 g lactose and 10% lactase. **Serve & advance 1 h**, then **+6 h**.
Look for lactose arriving in the ascending colon, local fermentation, water
retention and gas clearance. Switch to **Virtual breath test**. Return to
**Colon > Gradients > Lactose** for the same stock on the moving grid, or
filter **Species > Live > Lactose users**. The segment history also shows
regulatory signals, inflammatory signals and dissolved gases.

- Dairy is a discrete addition, even with scheduled meals off. It does not
  replace the background diet. Milk, live or heat-treated yogurt, ice cream,
  aged cheese and lactose-free milk are examples, not nutritional analyses.
  Only lactose and starter activity are varied, not fat, protein, liquid
  volume, allergy or the rest of a food. The zero-lactose control adds no
  substrate. Serving grams are scenario inputs, not recommended amounts.
- Each serving travels through three upper-GI stores. At the second transfer
  the host fraction is digested and assumed absorbed; a supplement removes
  80% of the remainder. For live yogurt only, the illustrative enzyme
  contributions of *Streptococcus thermophilus* and *Lactobacillus delbrueckii*
  subsp. *bulgaricus* remove 36% and 27% of what remains in sequence. Changing
  controls affects future servings only. Neither starter is seeded by a meal.
  Classic also has a resident *S. thermophilus* representative independent of
  this transient activity; *bulgaricus* is food-associated only.
- Ingested grams equal upstream residual + digested + current colon stock +
  fermented + unfermented outlet loss. Only the undigested inflow enters
  turnover (`v`, 0.65 model carbon units per gram). It moves between eight
  volumes and leaves by uptake or outflow, not a second generic sugar pool.
  Lactose has its own balance, not the dry-residue or ordinary meal tracer.
  Selected bacterial representatives compete for it locally. Uptake can
  temporarily raise their subsequent capacity. Abundance alone does not
  establish a lactase gene or strain phenotype. Genus-only roles are proxies.
- Uptake supports biomass, acetate/lactate or mixed fermentation, with
  carbon and reducing equivalents accounted for. Products also inform
  regional activity indices, not a second carbon inventory. Lactate and
  acetate can feed butyrate production. The previous hour's residual sugar
  reduces water absorption, affecting flow, pore drainage and stool hydration.
  Gas pockets follow the usual dissolution/transfer and venting model.
  Smoothed hydrogen and methane clearance represents **all** fermentation,
  not just dairy. Methane requires a represented methanogen. These are
  indices, not ppm. Distension combines retained water and gas, not pain.
  Malabsorption does not imply symptoms or inflammation.
- Host signals depend on local barrier exposure, the previous hour's
  bifidobacterial acetate output and regional butyrate. Treg and IL-10
  proxies moderate inflammation. TNF-alpha, IL-1 beta, IL-6, junction
  integrity and secretory IgA feed back on exposure and barrier status.
  Disable **Include bifidobacterial signaling** to remove just the proposed
  extra regulatory input, not acetate production or cross-feeding. This
  is a hypothesis, not a benefit assigned to every strain. No immune cells
  or measured cytokine concentrations are simulated.

All coefficients and timescales are illustrative. Background:
[NIDDK on malabsorption](https://www.niddk.nih.gov/health-information/digestive-diseases/lactose-intolerance/symptoms-causes),
[EFSA on live yogurt](https://doi.org/10.2903/j.efsa.2010.1763),
[bifidobacterial cross-feeding](https://pubmed.ncbi.nlm.nih.gov/16672507/)
and [butyrate and regulatory T cells in mice](https://doi.org/10.1038/nature12721).

### Lab > Longevity

**Longevity & bile acid ecology** tests hypotheses about barrier aging and
microbial metabolism. It does not simulate years of aging or estimate a
person's health, biological age or lifespan. All settings and coefficients
are illustrative. A simulation hour is the same hour used in Colon.

Start in Classic. Set **LCA spread** to 80 and advance 24 h. Select a
region in the bar chart to inspect its secondary bile composition and
barrier history. **Whole colon** gives pooled bile amounts and mean host
signals. Open **Colon > Segment history** for local bile, LCA derivative
and barrier stress trajectories. **Reset settings** restores the default
rules for future hours without erasing history or restoring old stocks.

**Community shifts.** The [M116 case](https://doi.org/10.1016/j.xcrm.2025.102368)
reported high *Bifidobacterium* and *Faecalibacterium* at age 116. A separate
[Italian study](https://doi.org/10.1016/j.cub.2016.04.016) including people
aged 105 to 109 reported enrichment or higher prevalence of groups including
*Akkermansia*, *Bifidobacterium* and Christensenellaceae. The Italian option
uses *Christensenella* as a partial proxy for that family. Neither study
establishes a universal community of long-lived people. These settings
increase modeled access to existing food by a factor of 1.25 for the
selected groups. They never add missing residents, force a target abundance
or edit the measured starting fractions. The table compares live shares
with the **original starting distribution**, before Classic's first week.

**Bile accounting.** The existing meal and transport model delivers a
single primary bile pool. The bile guild transforms it to secondary bile,
retaining 86% in model equivalents. Of that, 55% enters deoxycholic acid
(DCA) and 45% lithocholic acid (LCA). These illustrative proportions also
split the initial secondary stock. Conjugation, separate primary species
and enterohepatic recirculation are not modeled. See the
[bile acid review](https://doi.org/10.1038/s41579-022-00805-x).

- The original secondary total is now a readout, not another transported
  stock. Each of five components undergoes the same regional transport.
  The model checks that initial stock plus delivered bile equals remaining
  primary and secondary bile, outlet loss and the 14% conversion loss.
  This is a separate balance in arbitrary pool units, not carbon mass.
  **Formed / h** counts only new secondary bile from primary during the
  last hour. Redistribution within the pool does not count as production.
- Classic has a mapped bile guild. A profile without a mapped guild can
  still start with residual secondary bile. **Assume unobserved bile
  conversion** adds hypothetical activity proportional to local community
  activity only for such profiles. It is off by default. Neither its absence
  nor its presence establishes a function from taxonomic sequencing.
- **LCA spread** redistributes existing LCA into illustrative isoLCA,
  3-oxoLCA and isoalloLCA pools (50:32:18 of redistributed stock). The rate
  varies with regional activity. This is a lumped composition model, not
  a biochemical pathway or strain attribution. The
  [Japanese centenarian study](https://doi.org/10.1038/s41586-021-03832-5)
  reported unusual LCA derivatives and studied particular Odoribacteraceae
  isolates. Classic's *Odoribacter splanchnicus* is not a confirmed isolate.
- **Effective types** is `exp(-sum(p * ln(p)))` for positive secondary
  shares `p`. One type gives 1; five equal shares give 5. Below 1e-9 model
  units the chart shows no pool (0 in comparisons). This is not taxonomic
  diversity. Greater chemical diversity does not imply a benefit.

**Host hypotheses.** Repair stress reduces mucus renewal by up to 20%
and the junction target by up to 0.08. Inflammatory background raises a
separate basal drive toward at most 0.12 with a 36-hour response time,
including when a setting is reduced. Both use existing local barrier,
cytokine and exposure feedback. Age is not an input: barrier change and
inflammation may occur in different orders. See
[inflammation and barrier function](https://doi.org/10.1186/s12979-024-00469-6).
An optional [mouse-inspired](https://doi.org/10.1038/s41586-019-1785-z)
isoalloLCA input adds at most 0.08 to the regulatory T cell target. It is
zero without isoalloLCA. Switching it off removes that input, not bile
metabolism, prior immune state or the existing bile resistance proxy.

### Lab > Compare runs

**Repair & inflammation** and **Community & bile** are two-factor experiments.
Each starts four matched copies of the current run: A neither, B first
factor, C second factor, D both. A is the reference for these factors only;
every branch inherits prior exposures, substrate, diet, transit and resident
history. Nonzero settings in Longevity supply the test levels. With zero
settings the examples use repair stress 60, inflammatory background 60,
M116-inspired food competition and LCA spread 80. The other controls,
including assumed conversion and the Treg link, stay fixed. Compare
the hourly trajectories or export the CSV for all settings, pooled bile
amounts, host means and genus percentages. An unrepresented genus has
zero share in the simulation, not a measured absence in a person.

**Dairy challenge** starts four copies with the same background, transit
and prior servings. A = milk at 95% host lactase, B = milk at 10%, C =
lactose-free at 10%, D = live yogurt at 10%. A, B and D have equal lactose
grams to isolate the modeled mechanisms; none adds a supplement. For a
clean comparison, start before serving anything on the main clock. Use
the hour slider to inspect peaks; cumulative digestion, delivery, fermentation
and outlet loss count all servings since the fork, including any pending
digestion. The comparison CSV records the intervention and hourly results.

For **Diet & transit**:

Choose a diet and transit for A, B and C. **Start comparison** copies the
live state three times, including delayed meals, contact and pressure memory,
and any stored rectal material. A defaults to current inputs. The schedule
is inherited: with Auto off, new meals do not appear simply by changing diet.
Queued food retains its original composition. Host mucin is a separate input.

The browser steps the CPU models in lockstep over 24 h, 7 days or
30 days. These are parallel scenarios, not a requirement for multiple CPU
cores. Each point represents one simulated hour. Pause to inspect earlier
points or export a partial series. Changing the displayed metric or scrubber
does not rerun the physics. Leaving the comparison pauses it. A new comparison
replaces the old one and starts from the then-current main run. Branches do
not advance the main run or trigger its sampling schedule.

Mucus, colony and matrix values average the four regions. Evacuation counts
and dry residue out are cumulative since the comparison start. CSV includes
the starting point, actual inputs and hourly values for all scenarios.
The comparison shows what this model does, not an estimate of treatment
effect, uncertainty or an individual's clinical response.

### Local reports

Use **Local file** for a marker, or open **Proteins** directly. Supply
**one sample per UTF-8 CSV or TSV**, with a
header. Use a summarized results table, not a raw sequence file.

| View | What it represents | Required columns |
| --- | --- | --- |
| 16S | Bacterial/archaeal small-subunit rRNA gene marker | `taxon,reads` |
| 26S | Large-subunit rRNA gene marker used for yeast/fungal identification | `taxon,reads` |
| Proteins | Reported protein signals, such as metaproteomics | `protein,intensity` |

For either marker, replace `reads` with `fraction` (0 to 1) or `percent`
(0 to 100 without a percent sign). For proteins, `spectral_count` can replace
`intensity`; `taxon` is optional. Optional `sample` and `assay` columns, if
present, must specify one sample and the selected assay (`16S`, `26S` or
`proteins`). Use one numeric measure per file. The views keep the reported
values separate and sort rows by that measure. Bar widths are relative to
the largest row in that file, not a common scale across assays.

16S and 26S are not protein assays. Marker counts are not direct cell counts,
and protein abundance alone does not establish activity. The simulator does
not infer missing measurements or pool signals across these views. Imported
reports remain independent of the active profile, do not affect simulated
biomass or interactions, and are excluded from exports. Clear a report with
**Clear report**, or reload the page to release all imported tables.

## Colon atlas

**Lumen** opens on the whole colon. Choose a region, then use the wheel,
pinch or magnification slider to move continuously from the whole organ
to individual representatives. Drag to pan. **Microscope** gives the
same camera more room. From the whole-organ overview it zooms into
liquid in the selected region; from a close-up it keeps the current
position, rotation, magnification and tracking target.

- **Pocket** goes to a haustral recess. **Mucus** seeks a live anchored
  representative, or a densely occupied wall site if none is attached.
  **Biofilm > Zoom to this site** opens a specific axial bin and sector.
- **Stool** focuses the nearest moving portion. **Liquid** seeks an open
  gap. These camera actions do not advance time. To start playback and
  stop at evacuation, use **Follow #** on the passage strip.
- **Cell** follows a nearby individual. Click its body or label to pause,
  compare it with other cells of that taxon and choose which one to follow.
- **Families** opens the live family browser. **Next division** advances
  the same run by up to 24 hours, then shows a division and its daughters.
  **+1 h** steps the current run while keeping the chosen family in view.
- **Rotate** moves the cut around the local tube axis. The near half of
  the wall is cut away. Opaque stool hides cells behind or inside it. A
  followed cell may be obscured; rotation cannot see through a solid.
  **Whole colon** returns to the overview.

WebGL 2 draws the curved wall, moving solid surfaces and mucus bands,
using a depth buffer and instanced sprites. Zoom increases surface and
colony detail. **Canvas 2D** uses the same camera, positions and surface
profiles with simpler shading and approximate center-point occlusion. It
also takes over if WebGL is unavailable or lost. Rendering, labels and
selection do not change the model or sample contents.

Point or tap to inspect the lumen. Diameter is relative to the reference
caliber. Local EPS is an index of extracellular polymer coverage, not a
measured thickness. Phase percentages are segment averages. Liquid includes
pore water inside the stool; the entire brown silhouette is **not** dry
solid. Biofilm cover is a separate surface index, not a fourth volume.
Symbols, folds and bubble sizes are schematic.

The thin strip shows all four regions at once. **Follow #** plays the run,
tracks the nearest portion as it moves forward or back and pauses at exit.
Select a region or another layer to stop following. **Next stool** advances
up to 72 simulated hours with normal meals and disturbances, then pauses.
If nothing passes, it does not invent a sample. **Sample 16S + 26S** uses
the most recent exit. Classic already has a week of history; workbook runs
begin at hour zero, before the first exit.

### Meal tracker and evacuation

**Colon > Lumen > Meal tracker** lists scheduled and manual meals. Pick one
to highlight matching portions in yellow. The eight bins partition that
meal's inert residue: three upper-GI stores combined, material waiting to
aggregate, four regional centers, rectal storage and expelled material.
Bins use each portion's center rather than its span. A portion can contain
several meals. Split fragments inherit a proportional share of every tag;
joining adds the two sets of tags. Initial portions predate the tracked meals.

**Feed & trace** uses the current diet and advances one hour, reusing a meal
already due then. It also starts a separate passive carbon tracer for this
meal, replacing the previous carbon trace but not its dry residue history.
It follows delivered fiber, starch, sugars and peptides through the turnover
pools and cross-feeding, ending at clearance or first incorporation into
growth. Delivered carbon equals current labeled pools plus those two sinks.
It does not model isotopes, tag host mucin or trace choline/carnitine. These
units cannot be added to the inert residue index.

- Wet aggregates consolidate gradually. Compaction and cohesion affect
  pore access, water removal and how strongly the matrix carries cells and
  food. These are effective properties, not a resolved pore network.
- The rectal reservoir holds each arriving portion and its microbial stock.
  It continues to lose water. It releases all held portions when the oldest
  has waited 5 h, or after 30 minutes if volume reaches 2.4 model units.
  **Evacuate now** requests release and advances one hour. The history
  shows the latest 32 releases. Form 1 to 7 is a water-only illustration,
  not a clinical Bristol classification or prediction of bowel habits.
- Move **Cohesion** toward 0.55 and try a surge or fast transit to see
  fragmentation. Higher cohesion favors joining on contact during slow
  flow. Changes take effect on the next hour. Follow keeps the leading
  piece on a split and switches to the surviving ID on a merge. Counters
  are cumulative for the run, including Classic's simulated first week.
- Four initial portions represent earlier meals. Later portions form from
  an inert residue index driven by delayed dietary inflow. `digesta.js`
  accounts separately for waiting, traveling and expelled residue. The
  index is not additional fermentable carbon. Water removal reduces each
  portion's model wetness. Local dry loading raises resistance. Contents
  move with signed discharge and propagating pushes, with queueing behind
  slower portions. Their outlines represent porous aggregates rather than
  solid walls; fluid can permeate them. They cross regional boundaries
  without wrapping. An exit is not a predicted bowel movement or time.
- The matrix partially entrains cells and fibers, reducing free swimming
  and Brownian displacement. Mucus anchors resist drag. Time spent inside
  each portion weights the stock transferred from living community to
  rectal storage at arrival. Only evacuation books the boundary loss under
  `stool exit`, separately from ongoing liquid washout. The sample sums
  bacterial stock and dry-mass averages yeast signals across the batch. It does not
  clone individual cells across regions or claim to track every organism.

### Wall, gas and retained material

- **Colon > Biofilm** unwraps the surface. Select a site or use arrow keys
  to inspect active and resting coverage and the extracellular matrix (EPS).
  Active neighbors spread locally. Dense patches have less access to food;
  the sheltered interior can become less active. Resting cover is part of
  total colony cover, not an extra population. See **Colonies & dormancy**
  in Segment history. The map shows fractional occupancy, not cell lineages.
- Ten staggered secretion stores per region release pulses on top of basal
  mucus renewal. The bars show stored mucus, rings mark pulses and amber
  marks shedding. Butyrate-dependent renewal feeds the stores. Flow and
  elapsed turnover can peel off outer gel, erode matrix and move attached
  occupancy back into the mobile guilds. The flakes visible in Tissue and
  Lumen illustrate this transfer; they do not introduce additional mass.
- Every region has 36 axial bins and 12 circumferential sectors. Three
  lobes vary around the wall, with folds along the axis. Pockets hold
  mobile starch taken from the regional pool and retain free gas. Local
  stress and propagating pushes release material. **Pockets & biofilm**
  charts retained starch, gas at reference pressure and mean EPS coverage.
- Solids deform with constriction and contact. An ellipsoid's integrated
  dry volume is unchanged by compression. Splits partition dry residue
  and water; joins combine them, dry-mass weighting marker signals and
  residence times. Water removed, retained and expelled is tracked
  separately from the inert residue balance.
- A fraction of dissolved hydrogen, carbon dioxide and methane enters
  one mobile gas phase. Its inventory is transported conservatively with
  slip, exchanges with recesses and leaves by clearance or venting. Local
  pressure changes occupied volume, not the reference gas amount. Bubble
  symbols trace this field; individual interfaces are not resolved.
- **Liquid / solids / gas** shows the phase shares. A pressure predictor
  moves gas and solids, then the wall expands under load and briefly
  contracts in the wake. Subtracting solid and gas occupancy gives the
  remaining liquid area. A second pressure solve uses its relative profile
  to update flow, chemistry and cell motion. This is a reduced multiphase
  model: the periodic window normalizes the mean liquid area, not a global
  water balance or a 3D Navier-Stokes solver with resolved interfaces.
- Surface EPS accumulates around attached representatives, spreads to
  adjoining sectors and erodes under shear. Pockets reduce local strain.
  EPS changes near-wall mobility, anchoring and release. Clusters illustrate
  occupancy, not extra organisms, a calibrated biofilm or measured behavior.

Choose Ascending, Transverse, Descending or Sigmoid to switch the patch,
history, guilds and chemistry together. **Tissue** illustrates flowing lumen,
attached cells, inner mucus, crypts and capillaries. **Oxygen** overlays a
10 by 7 diffusion grid at the selected location. Each segment runs even if
it is not selected. Local indices are not clinical concentrations or physical
distances, and are not on the scale of the whole-community readouts.

- Auto schedules meals at 08:00, 13:00 and 19:00 by default. Change a time
  or select Off to skip a slot. **Feed now** advances an hour and uses the
  scheduled meal if one was already due. With Auto off, only manual meals
  enter. Fasting stops new meals but does not empty the three upper-GI stores.
- The four segments exchange mobile material by advection and dispersion.
  Water uptake reduces downstream flow. Fast transit preferentially removes
  suspended guilds; slow transit favors distal peptide fermentation. Compare
  **Lumen & mucus occupancy** or **Protein fermentation** in Segment history.
- Fiber, mucin, butyrate, propionate, hydrogen, bile, facultative, peptide
  and background guilds use approximate activity and yield rules. Uptake
  saturates, depends on pH and available substrates, and some fermentation
  is inhibited by accumulated hydrogen. This is not FBA or a thermodynamic
  solver. Assignment to a single guild simplifies overlapping functions.
- Epithelial oxygen use responds to local butyrate. Mucin renewal and erosion
  change the two mucus layers. The inflammation index links barrier exposure,
  immune signals, oxygen and nitrate, not a calibrated immune pathway. A marked breach means
  a thin model barrier, not an infection. Bile resistance is a proxy only.
- Local guild occupancy affects uptake in the conserved turnover model;
  taxon biomass feeds back into regional carrying capacity. The local
  indicators and conserved pools are coupled, not identical. A simulated
  barrier challenge can leave persistent differences after restoring the
  same inputs. This is not proof of clinical or mathematical bistability.

## Motility and surfaces

Use **Colon > Tissue** to watch the wall squeeze and relax. On **Gradients**
the same moving boundary is shown in green. Pale arrows mark local forward
flow; amber arrows point upstream. **Reversal** and **Surge** advance the
current run to the next wave in the selected region, including any meals
and other changes along the way. Compare regions during that wave. The
**Signed flow** chart records hourly averages; a pocket can move upstream
while the net discharge is positive.

**Colon > Flow** isolates the fluid from the cell illustrations. Select
axial velocity, pressure, shear stress, yield zones, elastic stress or
apparent viscosity. Point or tap between the centerline (top) and mucus
(bottom) to sample the fluid. Streaks follow passive tracers. Pressure is
relative to the downstream edge of this window, not the acid pressure index
in Gradients. **Pressure & shear** charts the hourly mean pressure drop and
maximum absolute wall stress. **Plug & memory** charts mean plug fraction
and mean absolute elastic wall stress across faces and time steps.

Raise **Yield threshold** to widen the core that moves without internal
shear. The dashed line on **Yield zones** marks its edge; plug depth is its
fraction of the half-gap at the probe. A moving plug is not a blockage.
Try **Surge**, then inspect **Elastic stress** as the wave subsides. The
signed stress can persist and sometimes drive recoil. **Stress memory** is
the relaxation time in simulated minutes, not a delay in playback.

Both sliders take effect across all regions on the next simulated hour.
**Ellis only** disables both effects. The comparison below the map solves
that reference case at the same pressure and wall motion, without advancing
the clock or rewinding the community. **Defaults** restores a threshold of
0.04 and relaxation time of 30 simulated minutes. These are scenario choices;
stress, viscosity, flow and pressure readings are dimensionless indices.

- `motility.js` prescribes daily wall motion and pressure forcing, not
  discharge. A quasi-steady planar lubrication model uses continuity to
  find flux differences due to changing channel height. A scalar pressure
  solve then determines the common flux offset. Local wall shortening
  entrains nearby contents; pressure-driven flow can oppose that motion.
- After subtracting elastic stress, only stress above yield produces shear.
  The excess drives the Ellis rate `excess * (1 + abs(excess) / critical)
  / baseViscosity`. Integration gives a flat core and shearing rim. At zero
  wall-relative flux a section can support a range of pressure gradients.
  The solver checks that interval explicitly rather than imposing slow creep.
  The viscosity map shows viscous stress magnitude divided by shear rate
  magnitude; the probe reads "Plug" where that ratio is undefined. Brownian
  motion and swimming use the finite shear-thinning component only.
- One Maxwell mode per axial face stores a signed stress with a linear
  radial profile. Its forcing is proportional to the wall-relative flux
  divided by squared half-gap (a shear-rate proxy). Each quarter hour the
  previous stress decays exponentially and the new contribution is solved
  together with the pressure balance. Setting memory to zero clears it on
  the next step. This is local stress memory, not an advected 3D stress tensor.
- Water removal raises base viscosity downstream. The geometry, wall forcing,
  material parameters and binding thresholds are illustrative. There is no
  individual imaging reconstruction, manometry fit or experimental calibration.
  The approximation neglects inertia and exaggerates wall height for display.
- Each quarter hour, passive tracers, cells, food carriers and dissolved
  parcels sample one velocity field. Fast crossings use finer integration
  steps. A liquid-volume tracer travels with dissolved stocks so a moving
  wall does not turn uniform concentrations into fictitious hotspots. The
  36 by 14 mesh deforms with the wall. Regional transport moves mobile guild occupancy and chemicals by
  signed flux between segments. Cell representatives change regions at the
  substep boundary and use their new local currents on the next substep.
  Regional hydraulic fields, dye points and nutrient carrier illustrations
  still use repeating local windows; the cells and stool do not.
- Orange fiber and gold starch particles occupy space and localize 12% of
  their respective projected stocks. As supply falls they shrink. Compatible
  cells can ride a particle together or anchor to shared mucus sites. Flow
  strain or depletion can detach them. These microcolonies represent shared
  surface attachment, not clonal lineages. Wall EPS is modeled separately.
- Select a cell to compare flow, seeded Brownian-like displacement, active
  swimming and adhesion corrections over the last hour. These are summed
  path contributions in patch widths, not speeds or measured distances.
  They can oppose each other; neighbor contact also changes the final path.

## Chemical gradients

**Colon > Gradients** opens a local map of the selected segment. Click a
cell, choose its name, or open **See gradients** on a species card. Use the
neighbor links to follow competition or potential cross-feeding. The amber
dashes connect cells using the same resource. Moving mint dots connect
compatible release and uptake, not a measured transfer between those cells.

- **Contested food** highlights overlap in recent demand for the same
  resource. It is a diagnostic overlay, not an extra growth penalty.
- **Acid pressure** combines local organic acid pools into a relative
  index. Excess local pressure slows uptake beyond the existing bulk pH
  response. It is neither a pH reading nor a model of targeted toxins.
- **Available food** combines fiber, starch, simple sugars, lactose and peptides.
  **Cross-feeding pool** combines glycan fragments, acetate, lactate and
  succinate. Select an individual resource to isolate its distribution.
  Resource colors are relative to that segment's current mean, with a
  floor for near-empty pools. Do not compare colors as absolute amounts.
- **Mix lumen** pauses and redistributes the selected segment's mobile
  pools without changing their totals. Mucin stays near the wall. Try
  this on Acid pressure, then press **+1 h** to see gradients reappear.

Each segment has a 36 by 14 grid for each of 14 projected resources. They
move with flow, diffuse and respond to the uptake and release recorded by
the turnover ledger. Each grid is reconciled to its paired lumen and mucus
stock every hour. These maps are a redistribution, not a second inventory.
Last-hour fluxes use model carbon units. Local uptake effects compare the
next feeding calculation with evenly available resource and no excess acid
pressure. Export includes current stock grids, relative bin volumes and
representative cell states. Dissolved-resource maps divide the stock by
local volume; the bound mucus layer is not diluted this way.

Movement and attachment are illustrative. Flagellated cells bias motion
toward food and away from excess acidity; mucin users can linger near the
wall. A dividing sprite marks accumulated growth, not a new taxon or extra
mass. Unassigned rows and roles outside the turnover pools use a background
diet. No organism-specific chemical attack or immunity is inferred.

## Cell contact

Open **Interactions > Cell contact** or click the contact strip under a
colon patch. At 1x, watch the blue Bacteroidetes cells approach a neighbor
and separate. The atlas and microscope show concurrent encounters where
they occur. The strip under the atlas picks one example for inspection.
The 24-hour log lists all simulated contacts, with filters for segment and
outcome. Selecting an event pauses the clock and follows its recorded
neighborhood in close-up without repeating its effects.
**Next contact** advances the model up to one day. **Allow strikes** affects
future encounters only. Fast playback and reduced motion show the impact
as a still frame.

Each classified bacterial row has one contact representative at a time.
Representatives drift with local currents and can move upstream as well
as downstream. Attached cells slip more slowly along the wall. Contact
uses axial distance and radial/angular separation in a reference cylinder:
adjacent regions can touch across a boundary, but screen overlap is not
contact. Replay retains the wall radii, mucus thickness and recorded paths
for that encounter. It isolates the neighborhood for inspection rather
than drawing the obstructing solid surfaces again.
Only overlapping, live representatives can trigger contact events, and a
pair must drift apart before another encounter can register. Some blue
avatars can strike more often, others only bump, and a neighbor may block.
A hit moves a small fraction of the neighbor's biomass into local peptides.
The model accounts for that carbon and electron transfer exactly once.
This is distinct from competition for food and the fictional DNA storyboard.

The illustration is inspired by contact-dependent type VI secretion in some
gut bacteria ([Wexler et al., 2016](https://doi.org/10.1073/pnas.1525637113)).
The avatars, pairings, defenses, timing and outcomes are invented, not
measurements or predictions about named strains or workbook participants.

## Microscope and controls

Click a bacterium to pause and inspect its identity, unrotated XYZ position,
attachment and region crossings. Select a portrait under **Compare individuals
of this taxon** to see another member. **Follow in lumen** centers that
individual, not a generic member of its taxon. **See gradients** follows its
local chemistry. **Observed** is time tracked since the display run began
or that individual appeared, not biological age. **Local stress** is the
model's latest relative acid pressure, not measured pH. With the camera focused, use
the arrow keys to pan, `+` and `-` to zoom and `0` to reset. The range of
1x to 180x is relative to the overview, not calibrated optical magnification.

`habitat.js` maps the continuous axial position (region index + local x,
0 to 4), radial fraction and angular turn to a curved centerline and the
current wall radius. XYZ coordinates are in illustrative model units.
Exports contain the unrotated end-of-hour positions. Tissue, Gradients,
Flow and Biofilm are unrolled diagnostic maps, not extra camera worlds.
They suppress one or more spatial dimensions. In particular the fluid and
chemical solvers remain reduced models, not a volumetric 3D CFD simulation.

`individuals.js` tracks a bounded sample of the community. The number of
moving samples is for visualization, not a count or a measure of diversity.
IDs persist across zoom, rotation, regional crossings and reversals:

- `taxon:generation` identifies the contact representative. This is the
  only member used for taxon uptake, contact, surface feedback and sampling.
- `taxon:inlet.slot` is a founder sample. Each active taxon starts with
  3 to 9 founders based on starting abundance. `taxon:dN` identifies one
  daughter using a run-wide serial. Each family sample has its own recorded
  position, orientation, jitter, attachment, food carrier and local sensing.
  Motile samples vary in swimming pace. They follow the completed flow
  substeps even offscreen. They do not push other cells, consume stock or
  register additional contacts. Their gradient view only reports local
  conditions and movement, not invented individual uptake or release.
- `taxon@portion.index` tracks an illustrative spot on a stool surface,
  not a free-swimming cell. Its position moves with the portion and its
  shape. Residence evidence sets the number of spots, not their exact
  locations. Following ends if the spot or its supporting portion disappears.

### Cell families

Use **Lumen** or **Microscope** to follow a daughter. The solid mint ring
marks the selection, dashed gold rings mark visible relatives, and dim
cells marked `zz` are dormant. Open **Family tree** on an individual or
**Families** on the camera toolbar. Select a living daughter in **Branches**
to inspect it. The activity filter also finds families with dormant cells,
wake-ups, deaths or exits. Tracking stops at division, death or exit rather
than silently switching to a different individual.

The display cohort starts when a run is opened, not during Classic's
precomputed first week. Founders start partway through illustrative growth
cycles. Each hourly update uses the previous local resource and stress
readings and movement history. The sample then travels through the recorded
flow and senses the next set of local conditions.

- Energy is a normalized reserve, not a measured ATP concentration or
  additional carbon stock. Available food replenishes it; maintenance,
  movement, local stress and growth cost energy. Growth lengthens the cell.
- Low reserves suspend growth and swimming, but not passive transport.
  A dormant cell can recharge and resume growth. Three consecutive hourly
  updates at zero energy end the cell's life. Loss of the whole taxon or
  leaving the outlet is tracked separately, not counted as depletion death.
- A mature, sufficiently charged parent retires and two new IDs start at
  its final position, split the reserve evenly and move apart. The daughters
  share a founder's stain and general proportions, with individual variation.
  `G0` is the founder; each division increments this family generation.
- Each taxon can display five more living samples than its initial founder
  count. A mature cell waits for space rather than dropping one daughter.
  If the last sample disappears but the taxon survives, a later inlet
  sample starts an unrelated family. Neither mechanism models carrying
  capacity or predicts population size.

The snapshot's `individuals.samples` lists life state separately from the
contact representatives in `gradients.segments`. `individuals.events`
retains the last 72 model hours of parent/daughter links and changes of
state, stamped by the completed hour. Older branches may be incomplete.
`individuals.totals` counts events since the display run began. Living and
dormant counts are current; dormant cells are included in living cells.
The family rules and appearance are illustrative, not measured cell data,
strain identification, inherited genes or evidence of horizontal transfer.

Wall clusters reflect local active and resting coverage, not independently
simulated lineages. Pores and fibers are texture and surface marks,
not individually solved channels. Mint particles suggest compatible
exchanges, not extra fluxes. Biomass is an index; phylum percentages are
relative shares. The anatomy and scale are not individual measurements.

Diet presets are example input profiles, not nutritional prescriptions.
Antibiotics advances one hour and applies a synthetic disturbance; compare
richness, biomass and Shannon diversity over the following days. No particular
drug or taxon's susceptibility is modeled. Narrow targets two illustrative
guilds; broad affects all. Exposure decays and sheltered material can return.
The Lysis & DNA storyboard is
fictional and independent of all measured samples and community dynamics.

`turnover.js` couples coarse population masses to paired lumen and mucus
volumes. Host and delivered dietary inputs, washout, metabolic products, gas equivalents
and biomass are in model units. The budget counts reducing equivalents relative
to oxidized carbon, not a measured redox potential. The schematic network is
broader than the modeled pool set. The balance covers the turnover inventory,
not independent regional indicators or meals still in transit. The drawn
cell count does not measure these volumes.

## Tests

With a recent version of Node.js, run `node --test check.cjs`. No packages
are required. Tests cover the starting distributions, transport, family
history, simulated assays and material balances.
