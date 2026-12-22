// Client logos for the logo ticker (partials/logo-ticker.njk): every logo in home's and /industry's proof band, and
// the logos of the sectors a page names in its own ticker (/platform, /assets, /ldar).
// Every logo shows at one height (set in main.css), so crop each file to its art with no margin.
// Each entry: name (for sorting and reference only: it never reaches the page, so search engines index no client names), file (under /static/img/logos/), its
// intrinsic width and height, its sectors, large: true for a large or well-known organization, and an optional sortAs
// when the name would sort out of place (a leading symbol). Tickers shuffle the logos at build time and spread the
// large ones evenly through the rest (the mixLogos filter in eleventy.config.js).
// Sectors: oil-gas, energy, government (federal, state, county, tribal), defense, water, infrastructure (construction
// and engineering), industrial (chemicals, inspection, calibration), other (software, education, nonprofits, services).
// A page's ticker names the sectors that fit it, so tag a new client before it can show there.
// The export is sorted by name (a stable base for the shuffle), so add entries in any order. List only real clients.
const clients = [
  { name: "Chevron", large: true, file: "chevron.svg", width: 82, height: 91, sectors: ["oil-gas"] },
  { name: "El Dorado County, California", file: "el-dorado-county.webp", width: 120, height: 120, sectors: ["government"] },
  { name: "U.S. Air Force", large: true, file: "us-air-force.svg", width: 116, height: 91, sectors: ["defense"] },
  { name: "Utah Gas Corp", file: "utah-gas-corp.webp", width: 174, height: 94, sectors: ["oil-gas"] },
  { name: "437th Maintenance Squadron, US Air Force", file: "437th-maintenance-squadron.webp", width: 117, height: 120, sectors: ["defense"] },
  { name: "60th Aircraft Maintenance Squadron, US Air Force", file: "60th-aircraft-maintenance-squadron.webp", width: 116, height: 120, sectors: ["defense"] },
  { name: "Aditco", file: "aditco.webp", width: 441, height: 120, sectors: ["other"] },
  { name: "Anschutz Exploration", large: true, file: "anschutz-exploration.webp", width: 316, height: 188, sectors: ["oil-gas"] },
  { name: "Beleza Expeditions", file: "beleza-expeditions.webp", width: 276, height: 87, sectors: ["other"] },
  { name: "Bureau of Land Management", large: true, file: "bureau-of-land-management.webp", width: 138, height: 120, sectors: ["government"] },
  { name: "Chemtrade Logistics", large: true, file: "chemtrade-logistics.webp", width: 211, height: 65, sectors: ["industrial"] },
  { name: "Deaconess", file: "deaconess-ems.webp", width: 608, height: 120, sectors: ["other"] },
  { name: "Dunamis Energy", file: "dunamis-energy.webp", width: 247, height: 56, sectors: ["oil-gas"] },
  { name: "Enbridge", large: true, file: "enbridge.webp", width: 565, height: 120, sectors: ["oil-gas"] },
  { name: "Erbis", file: "erbis.webp", width: 213, height: 120, sectors: ["other"] },
  { name: "Flexihire", file: "flexihire.webp", width: 580, height: 108, sectors: ["other"] },
  { name: "HighPoint Resources", file: "highpoint-resources.webp", width: 181, height: 120, sectors: ["oil-gas"] },
  { name: "ATS HomeKraft", file: "homekraft-infra.webp", width: 459, height: 120, sectors: ["infrastructure"] },
  { name: "@fire Internationaler Katastrophenschutz Deutschland", sortAs: "Internationaler Katastrophenschutz", file: "internationaler-katastrophenschutz.webp", width: 241, height: 120, sectors: ["other"] },
  { name: "iSAtech water", file: "isatech-water.webp", width: 372, height: 120, sectors: ["water"] },
  { name: "Ivanti", large: true, file: "ivanti.webp", width: 337, height: 120, sectors: ["other"] },
  { name: "Kansas Forest Service", file: "kansas-forest-service.webp", width: 111, height: 120, sectors: ["government"] },
  { name: "Laramie Energy", file: "laramie-energy.webp", width: 154, height: 188, sectors: ["oil-gas"] },
  { name: "Lemberg Solutions", file: "lemberg-solutions.webp", width: 343, height: 120, sectors: ["other"] },
  { name: "Loveland Ski Area", file: "loveland-ski-area.webp", width: 308, height: 120, sectors: ["other"] },
  { name: "Mercuria", large: true, file: "mercuria.webp", width: 637, height: 102, sectors: ["oil-gas"] },
  { name: "Micro Precision", file: "micro-precision.webp", width: 338, height: 120, sectors: ["industrial"] },
  { name: "Operation Blessing", file: "operation-blessing.webp", width: 800, height: 53, sectors: ["other"] },
  { name: "Prairie Operating Co.", file: "prairie-operating-co.webp", width: 495, height: 120, sectors: ["oil-gas"] },
  { name: "South Carolina Forestry Commission", file: "south-carolina-forestry-commission.webp", width: 800, height: 102, sectors: ["government"] },
  { name: "Texila American University", file: "texila-american-university.webp", width: 176, height: 120, sectors: ["other"] },
  { name: "Thunderful Group", file: "thunderful.webp", width: 632, height: 120, sectors: ["other"] },
  { name: "Ugandan Water Project", file: "ugandan-water-project.webp", width: 156, height: 120, sectors: ["water"] },
  { name: "US Navy", large: true, file: "us-navy.webp", width: 120, height: 120, sectors: ["defense"] },
  { name: "Warm Springs Agency, Bureau of Indian Affairs", file: "warm-springs-agency.webp", width: 120, height: 120, sectors: ["government"] },
  { name: "Water for Good", file: "water-for-good.webp", width: 250, height: 120, sectors: ["water"] },
  { name: "Water Mission", file: "water-mission.webp", width: 420, height: 120, sectors: ["water"] },
  { name: "Wilderness Awareness School", file: "wilderness-awareness-school.webp", width: 345, height: 120, sectors: ["other"] },
  { name: "WorkMerk", file: "workmerk.webp", width: 148, height: 120, sectors: ["other"] },
  { name: "World Vision", large: true, file: "world-vision.webp", width: 582, height: 120, sectors: ["other"] },
  { name: "Mission-Centered Solutions", file: "mission-centered-solutions.webp", width: 357, height: 120, sectors: ["government"] },
  { name: "Red Star", file: "red-star.webp", width: 415, height: 74, sectors: ["other"] },
  { name: "Steps Digital Solutions", file: "steps-digital-solutions.webp", width: 424, height: 120, sectors: ["other"] },
  { name: "Zadak", file: "zadak.webp", width: 600, height: 103, sectors: ["other"] },
  { name: "Scala Energy", file: "scala-energy.webp", width: 512, height: 120, sectors: ["energy"] },
  { name: "Ferro Inspection", file: "ferro-inspection.webp", width: 371, height: 120, sectors: ["industrial"] },
  { name: "Mueller Yurgae Associates", file: "mueller-yurgae-associates.webp", width: 323, height: 99, sectors: ["infrastructure"] },
  { name: "Gordon N. Ball Inc.", file: "gordon-n-ball.webp", width: 217, height: 120, sectors: ["infrastructure"] },
  { name: "Solaris Energy", file: "solaris-energy.webp", width: 200, height: 119, sectors: ["oil-gas"] },
  { name: "Presidio Petroleum", file: "presidio-petroleum.webp", width: 287, height: 120, sectors: ["oil-gas"] },
];

export default clients.sort((a, b) => (a.sortAs || a.name).localeCompare(b.sortAs || b.name, "en", { numeric: true, sensitivity: "base" }));
