"use strict";

// The same resource vocabulary drives the simulation, graph, and species cards.
globalThis.Gut = (() => {
  const { System } = typeof module === "undefined" ? Turnover : require("./turnover.js");
  const dairy = typeof module === "undefined" ? Dairy : require("./dairy.js");
  const longevity = typeof module === "undefined" ? Longevity : require("./longevity.js");
  const groups = [
    ["Firmicutes", "Bacillota", "#43e8bb", 41],
    ["Bacteroidetes", "Bacteroidota", "#5babff", 32],
    ["Actinobacteria", "Actinomycetota", "#ffb75d", 13],
    ["Verrucomicrobia", "Verrucomicrobiota", "#ff808e", 6],
    ["Proteobacteria", "Pseudomonadota", "#b298ff", 5],
    ["Other / unassigned", "", "#cee675", 3]
  ].map(([name, modern, color, weight]) => ({ name, modern, color, weight }));
  const resources = {
    f: "Dietary fiber", s: "Resistant starch", p: "Protein", m: "Mucin",
    g: "Simple sugars", v: "Lactose", h: "Hydrogen", a: "Acetate", l: "Lactate",
    u: "Succinate", x: "Glycan fragments", b: "Butyrate", r: "Propionate",
    d: "Sulfide", e: "Ethanol", t: "Formate", o: "Oxalate",
    i: "Isethionate", k: "Sulfate", c: "Carbon dioxide",
    q: "Choline", n: "L-carnitine", j: "Methane", z: "Primary bile acids", y: "Secondary bile acids"
  };
  const inputs = "fspmgqn";
  // Independent resource indices, not meal compositions or nutrient doses.
  const presets = {
    "Balanced diet": [65, 50, 45, 60, 50, 50, 35],
    "Mediterranean": [92, 82, 40, 60, 39, 36, 15],
    "Western": [16, 11, 84, 60, 82, 82, 68],
    "Keto": [24, 8, 62, 60, 8, 69, 53],
    "Vegetarian": [82, 70, 36, 60, 53, 36, 5],
    "Fasting": [0, 0, 0, 60, 0, 0, 0],
    "Carnivore": [0, 0, 95, 60, 0, 85, 95],
    "High fiber / butyrate": [98, 96, 32, 60, 40, 36, 10],
    "Low fiber": [12, 10, 48, 60, 65, 50, 35],
    "High protein": [25, 20, 90, 60, 40, 65, 62],
    "Starch rich": [48, 98, 32, 60, 55, 40, 25],
    "Mucin rich": [28, 22, 45, 95, 45, 50, 35]
  };
  const meals = {
    "Balanced diet": "Mixed grains, vegetables, eggs and meat",
    "Mediterranean": "Legumes, whole grains, vegetables, olive oil and fish",
    "Western": "Refined grains, added sugars and processed meats",
    "Keto": "Eggs, fish, oils and low-starch vegetables",
    "Vegetarian": "Beans, grains and vegetables; add dairy separately",
    "Fasting": "No new dietary inputs; host mucin remains",
    "Carnivore": "Red meat and eggs, without plant fiber",
    "High fiber / butyrate": "Legumes, oats and cooled potatoes support fermentation",
    "Low fiber": "Refined grains and few plant foods",
    "High protein": "Meat, eggs and a smaller portion of grains",
    "Starch rich": "Cooled rice, potatoes and green bananas",
    "Mucin rich": "Increased host supply, not a food source"
  };
  const species = [];
  // Simplified roles, not complete metabolic reconstructions. Each row specifies
  // direct resources, cross-fed inputs, released products, and a relative weight.
  function add(group, rows, share = 1) {
    if (share < 1) {
      for (const s of species) if (s.group === group) s.base *= 1 - share;
    }
    const total = rows.reduce((n, row) => n + row[5], 0);
    for (const [name, shape, food, uses, makes, weight, alias = "", phylum = ""] of rows) {
      const [genus, epithet] = name.split(" ");
      species.push({
        id: species.length, template: species.length, name, short: `${genus[0]}. ${epithet}`, group, shape,
        food, uses, makes, alias, phylum: phylum || groups[group].modern,
        base: groups[group].weight * share * weight / total
      });
    }
  }
  add(0, [
    ["Faecalibacterium prausnitzii", "long", "fg", "ax", "bc", 9],
    ["Roseburia intestinalis", "flagellum", "fg", "a", "bh", 5],
    ["Roseburia inulinivorans", "curve", "fs", "a", "b", 3],
    ["Roseburia hominis", "flagellum", "fg", "a", "b", 2],
    ["Agathobacter rectalis", "long", "sf", "ax", "bh", 7, "Eubacterium rectale"],
    ["Ruminococcus bromii", "pair", "s", "", "xah", 5],
    ["Ruminococcus bicirculans", "chain", "f", "", "a", 1.5],
    ["Ruminococcus gnavus", "pair", "mg", "x", "at", 2.2, "Mediterraneibacter gnavus"],
    ["Ruminococcus torques", "pair", "mg", "", "xa", 1.7, "Mediterraneibacter torques"],
    ["Anaerobutyricum hallii", "long", "g", "la", "bc", 3, "Eubacterium hallii"],
    ["Anaerostipes caccae", "rod", "g", "la", "bc", 2.7],
    ["Anaerostipes hadrus", "rod", "g", "la", "b", 3],
    ["Butyricicoccus pullicaecorum", "pair", "g", "a", "b", 1.2],
    ["Coprococcus comes", "pair", "fg", "", "b", 1.4],
    ["Coprococcus catus", "pair", "g", "l", "rb", 1.2],
    ["Dorea formicigenerans", "long", "g", "x", "ath", 1.8],
    ["Blautia hydrogenotrophica", "rod", "g", "hc", "a", 2.1],
    ["Blautia obeum", "rod", "fg", "x", "a", 2.9, "Ruminococcus obeum"],
    ["Christensenella minuta", "rod", "g", "", "abh", 1.8],
    ["Lactobacillus acidophilus", "long", "g", "x", "l", 1.2],
    ["Lactiplantibacillus plantarum", "long", "fg", "x", "l", 0.9, "Lactobacillus plantarum"],
    ["Veillonella parvula", "pair", "", "l", "ra", 1.3],
    ["Phascolarctobacterium succinatutens", "long", "", "u", "r", 1.8],
    ["Dialister succinatiphilus", "oval", "", "u", "r", 1.3]
  ]);
  add(1, [
    ["Bacteroides thetaiotaomicron", "rod", "fm", "x", "xau", 8],
    ["Bacteroides ovatus", "rod", "fs", "", "xau", 5],
    ["Bacteroides uniformis", "rod", "fs", "", "au", 5.5],
    ["Bacteroides caccae", "rod", "mf", "", "xau", 2.7],
    ["Bacteroides fragilis", "rod", "mg", "", "au", 2.1],
    ["Bacteroides finegoldii", "rod", "fg", "", "au", 1.1],
    ["Bacteroides cellulosilyticus", "long", "f", "", "xau", 2.6],
    ["Bacteroides xylanisolvens", "rod", "f", "", "xau", 2.3],
    ["Phocaeicola vulgatus", "rod", "fg", "x", "au", 6.8, "Bacteroides vulgatus"],
    ["Phocaeicola dorei", "rod", "fg", "x", "au", 3.1, "Bacteroides dorei"],
    ["Prevotella copri", "rod", "f", "", "xau", 6, "Segatella copri"],
    ["Prevotella stercorea", "rod", "f", "", "au", 1.4],
    ["Parabacteroides distasonis", "rod", "fg", "x", "au", 3.3],
    ["Parabacteroides merdae", "rod", "fg", "", "au", 1.6],
    ["Alistipes putredinis", "long", "p", "", "ua", 2.2],
    ["Alistipes finegoldii", "rod", "pg", "", "ua", 2.3],
    ["Alistipes onderdonkii", "rod", "pg", "", "ua", 1.5],
    ["Barnesiella intestinihominis", "rod", "g", "x", "au", 1.1]
  ]);
  add(2, [
    ["Bifidobacterium longum", "fork", "fg", "x", "al", 5.6],
    ["Bifidobacterium adolescentis", "fork", "sf", "x", "al", 5.2],
    ["Bifidobacterium bifidum", "fork", "mg", "", "xal", 2.5],
    ["Bifidobacterium breve", "fork", "g", "x", "al", 1.8],
    ["Bifidobacterium pseudocatenulatum", "fork", "sf", "x", "al", 1.6],
    ["Bifidobacterium catenulatum", "fork", "fg", "x", "al", 1.7],
    ["Bifidobacterium angulatum", "fork", "fg", "x", "al", 0.8],
    ["Collinsella aerofaciens", "long", "sg", "x", "ale", 3.2],
    ["Eggerthella lenta", "rod", "p", "", "a", 1.4],
    ["Adlercreutzia equolifaciens", "rod", "p", "", "a", 0.6]
  ]);
  add(3, [
    ["Akkermansia muciniphila", "oval", "m", "", "xar", 1]
  ]);
  add(4, [
    ["Escherichia coli", "flagellum", "gp", "x", "alt", 4, "E. coli (commensal example)"],
    ["Oxalobacter formigenes", "curve", "o", "", "tc", 1.8],
    ["Sutterella wadsworthensis", "rod", "p", "", "", 2.7],
    ["Sutterella stercoricanis", "rod", "p", "", "", 0.7],
    ["Parasutterella excrementihominis", "rod", "p", "", "u", 2.8],
    ["Klebsiella oxytoca", "rod", "g", "x", "ae", 0.5]
  ]);
  add(5, [
    ["Desulfovibrio piger", "curve", "k", "lh", "da", 3, "", "Desulfobacterota"],
    ["Bilophila wadsworthia", "curve", "i", "h", "da", 2, "", "Desulfobacterota"],
    ["Fusobacterium mortiferum", "long", "pg", "", "ba", 0.8, "", "Fusobacteriota"],
    ["Cloacibacillus evryensis", "rod", "p", "", "ar", 0.6, "", "Synergistota"],
    ["Treponema succinifaciens", "spiral", "fg", "", "ua", 1, "", "Spirochaetota"],
    ["Methanobrevibacter smithii", "oval", "", "hc", "j", 2, "", "Methanobacteriota (archaeon)"]
  ]);
  const bileBase = 0.8;
  for (const s of species) if (s.group === 0) s.base *= 1 - bileBase / groups[0].weight;
  species.push({ id: species.length, template: species.length, name: "Clostridium scindens",
    short: "C. scindens", group: 0, shape: "long", food: "z", uses: "", makes: "y",
    base: bileBase, phylum: groups[0].modern, alias: "" });

  // Keep workbook mappings and studied pair IDs independent of Classic additions.
  // Classic shares and guild roles are model assumptions.
  const workbookTemplates = species.slice();
  add(0, [
    ["Fusicatenibacter saccharivorans", "rod", "fg", "x", "au", 4],
    ["Dysosmobacter welbionis", "rod", "g", "", "b", 3],
    ["Agathobaculum butyriciproducens", "rod", "g", "a", "b", 3],
    ["Gemmiger formicilis", "oval", "g", "x", "b", 3],
    ["Blautia stercoris", "rod", "fg", "x", "a", 2],
    ["Blautia coccoides", "pair", "g", "x", "a", 2],
    ["Anaerobutyricum soehngenii", "long", "g", "la", "b", 2.5],
    ["Anaerotruncus colihominis", "long", "pg", "", "ab", 1.5],
    ["Butyribacter intestini", "rod", "g", "a", "b", 1.5],
    ["Coprococcus eutactus", "pair", "fg", "x", "b", 2],
    ["Intestinimonas butyriciproducens", "rod", "pg", "", "ab", 1.5],
    ["Flavonifractor plautii", "long", "g", "x", "ab", 1],
    ["Lachnospira eligens", "curve", "f", "", "xat", 2, "Eubacterium eligens"],
    ["Monoglobus pectinilyticus", "oval", "f", "", "xa", 1.5],
    ["Christensenella massiliensis", "rod", "g", "", "abh", 1],
    ["Catenibacterium mitsuokai", "chain", "sg", "", "alb", 1.5],
    ["Holdemanella biformis", "long", "g", "", "ab", 1],
    ["Phascolarctobacterium faecium", "long", "", "u", "r", 2],
    ["Veillonella atypica", "pair", "", "l", "ra", 1],
    ["Acidaminococcus intestini", "pair", "p", "", "ab", 1],
    ["Lacticaseibacillus rhamnosus", "long", "g", "x", "l", 0.7, "Lactobacillus rhamnosus"],
    ["Lacticaseibacillus paracasei", "long", "g", "x", "l", 0.7, "Lactobacillus paracasei"],
    ["Lactococcus lactis", "chain", "g", "", "l", 0.6],
    ["Streptococcus thermophilus", "chain", "g", "", "l", 0.6],
    ["Eubacterium limosum", "rod", "g", "hc", "ab", 1.2],
    ["Intestinibacter bartlettii", "rod", "pg", "", "at", 1]
  ], 0.32);
  add(1, [
    ["Bacteroides stercoris", "rod", "fg", "", "au", 3],
    ["Bacteroides clarus", "rod", "fg", "x", "au", 1],
    ["Bacteroides eggerthii", "rod", "fs", "", "xau", 2],
    ["Bacteroides intestinalis", "long", "f", "", "xau", 2.5],
    ["Bacteroides faecis", "rod", "fg", "", "au", 1],
    ["Bacteroides salyersiae", "rod", "fs", "", "xau", 1.5],
    ["Bacteroides nordii", "rod", "fg", "", "au", 1],
    ["Phocaeicola coprocola", "rod", "fg", "x", "au", 1.5],
    ["Phocaeicola massiliensis", "rod", "fg", "x", "au", 1.5],
    ["Parabacteroides goldsteinii", "rod", "fg", "x", "au", 2],
    ["Parabacteroides johnsonii", "rod", "g", "x", "au", 1],
    ["Paraprevotella clara", "rod", "f", "", "xau", 1.5],
    ["Alistipes shahii", "long", "pg", "", "ua", 2.5],
    ["Alistipes senegalensis", "rod", "pg", "", "ua", 1],
    ["Butyricimonas faecihominis", "rod", "g", "", "ab", 1],
    ["Butyricimonas virosa", "rod", "g", "", "ab", 1],
    ["Odoribacter splanchnicus", "long", "fg", "", "abr", 2.5]
  ], 0.27);
  add(2, [
    ["Bifidobacterium animalis", "fork", "fg", "x", "al", 2],
    ["Bifidobacterium dentium", "fork", "fg", "x", "al", 1],
    ["Collinsella intestinalis", "long", "sg", "x", "ale", 2],
    ["Collinsella stercoris", "long", "g", "x", "al", 1.5],
    ["Collinsella bouchesdurhonensis", "rod", "g", "x", "al", 1],
    ["Gordonibacter pamelaeae", "rod", "p", "", "a", 1],
    ["Gordonibacter urolithinfaciens", "rod", "p", "", "a", 1],
    ["Ellagibacter isourolithinifaciens", "rod", "p", "", "a", 0.6],
    ["Senegalimassilia anaerobia", "rod", "g", "", "a", 0.7]
  ], 0.19);
  add(4, [
    ["Sutterella faecalis", "rod", "p", "", "", 1]
  ], 0.08);
  add(5, [
    ["Victivallis lenta", "oval", "g", "", "ah", 2, "", "Lentisphaerota"],
    ["Cloacibacillus porcorum", "rod", "p", "", "ar", 1, "", "Synergistota"]
  ], 0.16);
  const additions = species.slice(workbookTemplates.length);
  for (const s of additions) s.added = true;
  const roles = {
    "Mucin degraders": s => s.food.includes("m"),
    "Commensal examples": s => [0, 1, 4, 5, 9, 10, 16, 17, 18, 24, 25, 26, 42, 43, 44, 45, 52, 53].includes(s.template),
    "Fiber users": s => s.food.includes("f"),
    "Starch users": s => s.food.includes("s"),
    "Butyrate producers": s => s.makes.includes("b"),
    "Lactate users": s => s.uses.includes("l"),
    "Lactose users": s => !!s.lactoseRole,
    "Yogurt starter": s => dairy.starters.includes(s.name),
    "Propionate producers": s => s.makes.includes("r"),
    "Succinate users": s => s.uses.includes("u"),
    "Hydrogen users": s => s.uses.includes("h")
  };
  const references = {
    gut: ["Thursby & Juge, 2017", "Introduction to the human gut microbiota", "10.1042/bcj20160510"],
    mucus: ["Belzer et al., 2017", "Microbial metabolic networks at the mucus layer", "10.1128/mbio.00770-17"],
    starch: ["Ze et al., 2012", "R. bromii and resistant starch degradation", "10.1038/ismej.2012.4"],
    bifido: ["Belenguer et al., 2006", "Two routes of metabolic cross-feeding", "10.1128/aem.72.5.3593-3599.2006"],
    yogurt: ["EFSA, 2010", "Live yoghurt cultures and improved lactose digestion", "10.2903/j.efsa.2010.1763"],
    treg: ["Furusawa et al., 2013", "Butyrate and colonic regulatory T cells in mice", "10.1038/nature12721"],
    m116: ["M116 study, 2025", "The multiomics blueprint of the individual with the most extreme lifespan", "10.1016/j.xcrm.2025.102368"],
    bileAging: ["Sato et al., 2021", "Bile acid pathways in a Japanese centenarian cohort", "10.1038/s41586-021-03832-5"],
    extreme: ["Biagi et al., 2016", "Gut microbiota and extreme longevity in an Italian cohort", "10.1016/j.cub.2016.04.016"],
    bile: ["Collins et al., 2023", "Bile acids and the gut microbiota", "10.1038/s41579-022-00805-x"],
    bileImmune: ["Hang et al., 2019", "Bile acid metabolites and T cell differentiation in mice", "10.1038/s41586-019-1785-z"],
    aging: ["Immunity & Ageing, 2024", "Inflammation and barrier function across age", "10.1186/s12979-024-00469-6"],
    cross: ["Culp & Goodman, 2023", "Cross-feeding in the gut microbiome", "10.1016/j.chom.2023.03.016"],
    contact: ["Wexler et al., 2016", "Contact-dependent competition in gut symbionts", "10.1073/pnas.1525637113"],
    acids: ["Louis & Flint, 2017", "Formation of propionate and butyrate", "10.1111/1462-2920.13589"],
    fiber: ["Desai et al., 2016", "Dietary fiber and the colonic mucus barrier", "10.1016/j.cell.2016.10.043"],
    dna: ["Johnston et al., 2014", "Bacterial transformation", "10.1038/nrmicro3199"],
    rrna: ["Stoddard et al., 2015", "rrnDB and bacterial ribosomal RNA genes", "10.1093/nar/gku1201"],
    yeast: ["Kurtzman & Robnett, 1998", "Yeast 26S ribosomal DNA", "10.1023/a:1001761008817"],
    muc2: ["Burger-van Paassen et al., 2009", "Short-chain fatty acids and MUC2 expression", "10.1042/BJ20082222"],
    thickness: ["Gaudier et al., 2009", "Mucin expression and mucus thickness in mice", "10.33549/physiolres.931271"],
    choline: ["Wang et al., 2011", "Microbial metabolism of phosphatidylcholine", "10.1038/nature09922"],
    carnitine: ["Koeth et al., 2013", "Microbial metabolism of L-carnitine", "10.1038/nm.3145"],
    liver: ["Bennett et al., 2013", "Host and dietary regulation of TMAO", "10.1016/j.cmet.2012.12.011"],
    recovery: ["Palleja et al., 2018", "Recovery following antibiotic exposure", "10.1038/s41564-018-0257-9"],
    disruption: ["Dethlefsen & Relman, 2011", "Individual responses and incomplete recovery", "10.1073/pnas.1000087107"],
    axial: ["Cremer et al., 2017", "Water flow and chemical environment in the colon", "10.1073/pnas.1619598114"],
    oxygen: ["Byndloss et al., 2017", "Colonocyte metabolism and hypoxia", "10.1126/science.aam9949"],
    barrier: ["Johansson et al., 2008", "The two MUC2 mucus layers", "10.1073/pnas.0803124105"],
    transit: ["Roager et al., 2016", "Colonic transit time and bacterial metabolism", "10.1038/nmicrobiol.2016.93"]
  };
  // Evidence applies to the pairing in a study, not every strain or model weight.
  const examples = {
    "52:9": "mucus", "52:10": "mucus", "52:0": "mucus",
    "5:4": "starch", "5:24": "starch", "5:43": "starch",
    "43:9": "bifido", "43:10": "bifido"
  };
  const common = (a, b) => [...a].filter(c => b.includes(c)).join("");
  function catalog(taxa) {
    for (const s of taxa) {
      s.lactoseRole = dairy.role(s.name);
      s.food = s.food.replace("v", "") + (s.lactoseRole ? "v" : "");
    }
    const links = [];
    const neighbors = taxa.map(() => []);
    const present = taxa.filter(s => s.base > 0);
    const connect = link => {
      links.push(link);
      neighbors[link.from].push(link);
      neighbors[link.to].push(link);
    };
    for (const s of present) {
      for (const t of present) {
        if (s === t) continue;
        const feed = common(s.makes, t.uses);
        const overlap = common(s.food, t.food) + common(s.uses, t.uses);
        const ref = !s.proxy && !t.proxy ? examples[`${s.template}:${t.template}`] : undefined;
        if (feed) connect({ from: s.id, to: t.id, kind: "feed", keys: feed, ref });
        if (overlap && s.id < t.id) connect({ from: s.id, to: t.id, kind: "compete", keys: overlap });
      }
    }
    return { species: taxa, present, links, neighbors };
  }
  const classic = catalog(species);
  // Preserve every source row, including GTDB suffixes. A template determines
  // model behavior only; no abundance is reassigned to the template species.
  const genusRoles = {
    Roseburia: 1, Faecalibacterium: 0, Bifidobacterium: 42, Anaerostipes: 10,
    Anaerobutyricum: 9, Agathobacter: 4, Akkermansia: 52, Bacteroides: 26,
    Prevotella: 34, Phocaeicola: 32, Parabacteroides: 36, Alistipes: 38,
    Collinsella: 49, Blautia: 17, Dorea: 15, Coprococcus: 13, Sutterella: 55,
    Lactobacillus: 19, Veillonella: 21, Phascolarctobacterium: 22
  };
  const extraRoles = {
    Lachnospira: ["fg", "", "a"], Fusicatenibacter: ["g", "", "au"],
    Agathobaculum: ["g", "", "b"], Gemmiger: ["g", "", "b"],
    Butyribacter: ["g", "", "b"], Enterocloster: ["g", "", "a"]
  };
  function batchCatalog(rank, sample) {
    const table = globalThis.BatchProfiles[rank];
    const values = table.samples[sample];
    const total = Object.values(values).reduce((sum, n) => sum + n, 0);
    const rows = table.names.map((name, row) => {
      const clean = name.replace(/_[A-Z]+(?= |$)/g, "");
      const [genus, epithet] = clean.split(" ");
      const exact = workbookTemplates.find(s => s.name === name || s.alias === name);
      const match = exact || workbookTemplates.find(s => s.name === clean || s.alias === clean) || workbookTemplates[genusRoles[genus]];
      const extra = extraRoles[genus];
      const [food, uses, makes] = extra || ["", "", ""];
      const fallback = { food, uses, makes, shape: "rod", group: extra ? 0 : 5,
        phylum: extra ? "Bacillota" : "Unassigned", template: null };
      const raw = values[row] || 0;
      return { ...(match || fallback), name, short: epithet && genus !== "Roseburia" ? `${genus[0]}. ${name.split(" ")[1]}` : name,
        raw, base: 100 * raw / total, proxy: !exact, alias: "", row: row + 2,
        annotation: exact ? "Named model entry" : match ? `Role proxy: ${match.name}` :
          extra ? "Approximate genus role" : "No assigned pathway; background response only" };
    }).sort((a, b) => b.base - a.base);
    rows.forEach((s, i) => { s.id = i; });
    return catalog(rows);
  }
  function summarize(values, taxa) {
    const sum = values.reduce((a, b) => a + b, 0);
    const shares = values.map(n => sum ? 100 * n / sum : 0);
    const totals = groups.map(() => 0);
    let diversity = 0;
    shares.forEach((p, i) => {
      totals[taxa[i].group] += p;
      if (p > 0) diversity -= p / 100 * Math.log(p / 100);
    });
    const richness = values.filter(v => v > 0).length;
    return { shares, totals, diversity, biomass: sum, richness };
  }

  // The DNA storyboard has a separate clock-driven cast, never species IDs.
  // Its repeating outcomes demonstrate alternatives, not biological frequencies.
  const outcomes = ["Fragment lost", "Marker retained", "Uptake only", "Fragment lost"];
  function story(index, hour) {
    const start = index * 12;
    const fate = outcomes[index % outcomes.length];
    const steps = [
      [0, "Lysis", "Cell A disrupts cell B. Cell B breaks open."],
      [2, "DNA released", "A fragment from cell B enters the extracellular pool."],
      ...(fate === "Fragment lost"
        ? [[5, fate, "The free fragment degrades. No cell acquires it."]]
        : [[5, "Possible uptake", "Cell C takes in the fragment from B. This alone does not mean inheritance."],
           [8, fate, fate === "Marker retained"
             ? "In this example only, C keeps B's anonymous marker. This represents horizontal transfer."
             : "C loses the fragment. Uptake did not result in stable transfer."]])
    ].map(([offset, title, text]) => ({ hour: start + offset, title, text }));
    return { index, steps: steps.filter(e => e.hour <= hour), done: hour >= steps.at(-1).hour };
  }
  function stories(hour) {
    const last = Math.floor(hour / 12);
    return Array.from({ length: Math.min(last + 1, 14) }, (_, i) => story(last - i, hour));
  }
  const baseline = presets["Balanced diet"];

  class Community {
    constructor(rank = "Classic", sample = "") {
      this.rank = rank;
      this.sample = sample;
      this.catalog = rank === "Classic" ? classic : batchCatalog(rank, sample);
      this.startDiet = sample === "Seed1337" ? "Vegetarian" : "Balanced diet";
      this.levels = [...presets[this.startDiet]];
      this.colon = new Colon.Reactor(this.catalog, sample === "Seed1337");
      this.mass = this.catalog.species.map(s => s.base);
      this.hour = 0;
      this.history = [];
      this.lastPulse = null;
      this.chemistry = { mucin: 100, breakdown: 0, butyrate: sample === "Seed1337" ? 160 : 100, fromMucin: 0,
        renewal: 100, tma: 0, tmao: sample === "Seed1337" ? 2 : 0, precursors: 0, fermentation: 0, bufferPH: 6.7, hostSignal: 0 };
      this.system = new System(this);
      this.budget = this.system.budget;
      this.record();
      // Start with a reproducible week of actual simulation for the trend view.
      if (rank === "Classic") for (let i = 0; i < 168; i++) this.step();
      this.initialDiversity = this.current.diversity;
    }
    fork() {
      // One graph copy preserves shared cell references, typed arrays,
      // encounter sets and the System -> Community back-reference.
      const copy = structuredClone(this);
      const restore = (target, source) => Object.setPrototypeOf(target, Object.getPrototypeOf(source));
      restore(copy, this);
      restore(copy.colon, this.colon);
      restore(copy.colon.upper, this.colon.upper);
      restore(copy.colon.passage, this.colon.passage);
      restore(copy.system, this.system);
      restore(copy.budget, this.budget);
      copy.system.patches.forEach((patch, i) => {
        const source = this.system.patches[i];
        restore(patch, source);
        restore(patch.chemistry, source.chemistry);
      });
      return copy;
    }
    record() {
      this.current = { hour: this.hour, levels: [...this.levels], lastPulse: this.lastPulse,
        contacts: this.system.contacts, strikes: this.system.strikes,
        carbon: this.budget.current.C, electrons: this.budget.current.E, error: this.budget.relative,
        unscaledTmao: 90 * this.system.tmao,
        ...this.colon.snapshot(), ...this.chemistry, ...summarize(this.mass, this.catalog.species) };
      const genera = Object.fromEntries(longevity.genera.map(name => [name, 0]));
      for (const {id, genus} of this.system.agents) {
        if (Object.hasOwn(genera, genus)) genera[genus] += this.current.shares[id];
      }
      this.current.genera = genera;
      this.history.push(this.current);
      if (this.history.length > 169) this.history.shift();
    }
    serveDairy(settings) {
      dairy.serve(this.colon.upper, this.hour, settings);
    }
    step(disrupt = false) {
      const t = ++this.hour;
      if (disrupt) this.lastPulse = t;
      const age = this.lastPulse === null ? null : t - this.lastPulse;
      this.colon.advance(t, this.levels, disrupt, this.mass);
      const delivered = this.colon.upper.inflow;
      const ratios = {
        f: (delivered.inulin + delivered.pectin) * 8 / (0.02 * baseline[0]),
        s: delivered.starch * 8 / (0.018 * baseline[1]),
        p: delivered.peptides * 8 / (0.014 * baseline[2]),
        m: this.levels[3] / baseline[3],
        g: delivered.sugars * 8 / (0.0035 * baseline[4]),
        q: delivered.precursors * 8 / 0.42,
        n: delivered.precursors * 8 / 0.42
      };
      this.system.step(key => ratios[key], age, 4, this.colon);
      this.record();
    }
  }
  return { groups, ...classic, additions, roles, resources, inputs, presets, meals, references, Community, stories };
})();
