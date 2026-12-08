const star = (name, ra, dec, magnitude, distance, spectral, mass, constellation, aliases = []) => ({
  id: `star-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`,
  name,
  aliases,
  type: "Star",
  ra,
  dec,
  magnitude,
  distance: `${distance} light-years`,
  distanceLy: Number(String(distance).replace(/,/g, "")),
  mass: mass ? `${mass} solar masses` : "Not precisely known",
  composition: `Hydrogen and helium plasma; spectral class ${spectral}`,
  spectral,
  constellation,
  summary: `${name} is a ${spectral}-class star in ${constellation} and one of the principal landmarks of the naked-eye sky.`,
});

export const STARS = [
  star("Sirius", 101.287, -16.716, -1.46, 8.6, "A1V + DA2", 2.06, "Canis Major", ["Alpha Canis Majoris", "Dog Star"]),
  star("Canopus", 95.988, -52.696, -0.74, 310, "A9II", 8.0, "Carina"),
  star("Rigil Kentaurus", 219.902, -60.834, -0.27, 4.37, "G2V + K1V", 2.0, "Centaurus", ["Alpha Centauri"]),
  star("Arcturus", 213.915, 19.182, -0.05, 36.7, "K1.5III", 1.08, "Boötes"),
  star("Vega", 279.235, 38.784, 0.03, 25.0, "A0V", 2.14, "Lyra"),
  star("Capella", 79.172, 45.998, 0.08, 42.9, "G3III + G0III", 5.1, "Auriga"),
  star("Rigel", 78.634, -8.202, 0.13, 860, "B8Ia", 21, "Orion"),
  star("Procyon", 114.825, 5.225, 0.34, 11.46, "F5IV-V + DQZ", 1.5, "Canis Minor"),
  star("Achernar", 24.429, -57.237, 0.46, 139, "B6Vep", 6.7, "Eridanus"),
  star("Betelgeuse", 88.793, 7.407, 0.5, 642, "M1-2Ia-ab", 16.5, "Orion", ["Alpha Orionis"]),
  star("Hadar", 210.956, -60.373, 0.61, 390, "B1III", 10.7, "Centaurus", ["Beta Centauri"]),
  star("Altair", 297.696, 8.868, 0.76, 16.73, "A7V", 1.79, "Aquila"),
  star("Acrux", 186.65, -63.099, 0.76, 320, "B0.5IV + B1V", 31, "Crux"),
  star("Aldebaran", 68.98, 16.509, 0.86, 65.3, "K5+III", 1.16, "Taurus"),
  star("Antares", 247.352, -26.432, 0.96, 550, "M1.5Iab-Ib", 12, "Scorpius"),
  star("Spica", 201.298, -11.161, 0.97, 250, "B1V + B4V", 18.7, "Virgo"),
  star("Pollux", 116.329, 28.026, 1.14, 33.8, "K0III", 1.91, "Gemini"),
  star("Fomalhaut", 344.413, -29.622, 1.16, 25.1, "A3V", 1.92, "Piscis Austrinus"),
  star("Deneb", 310.358, 45.28, 1.25, "2,615", "A2Ia", 19, "Cygnus"),
  star("Mimosa", 191.93, -59.689, 1.25, 280, "B0.5III", 16, "Crux", ["Beta Crucis"]),
  star("Regulus", 152.093, 11.967, 1.35, 79.3, "B8IVn", 3.8, "Leo"),
  star("Adhara", 104.656, -28.972, 1.5, 430, "B2II", 12.6, "Canis Major"),
  star("Castor", 113.65, 31.888, 1.58, 51.5, "A1V + A2V", 4.8, "Gemini"),
  star("Gacrux", 187.791, -57.113, 1.63, 88.6, "M3.5III", 1.5, "Crux"),
  star("Bellatrix", 81.283, 6.35, 1.64, 250, "B2III", 7.7, "Orion"),
  star("Elnath", 81.573, 28.608, 1.65, 134, "B7III", 5.0, "Taurus"),
  star("Miaplacidus", 138.301, -69.717, 1.67, 111, "A1III", 3.5, "Carina"),
  star("Alnilam", 84.053, -1.202, 1.69, "2,000", "B0Ia", 40, "Orion"),
  star("Alnair", 332.058, -46.961, 1.74, 101, "B6V", 4.0, "Grus"),
  star("Alnitak", 85.19, -1.943, 1.74, "1,260", "O9.5Iab", 33, "Orion"),
  star("Alioth", 193.507, 55.96, 1.77, 83, "A1III-IVp", 2.91, "Ursa Major"),
  star("Kaus Australis", 276.043, -34.385, 1.79, 143, "B9.5III", 3.5, "Sagittarius"),
  star("Dubhe", 165.932, 61.751, 1.79, 123, "K0III", 4.25, "Ursa Major"),
  star("Mirfak", 51.081, 49.861, 1.79, 510, "F5Ib", 8.5, "Perseus"),
  star("Wezen", 107.097, -26.393, 1.83, "1,600", "F8Ia", 17, "Canis Major"),
  star("Sargas", 263.402, -42.998, 1.86, 300, "F1II", 5.7, "Scorpius"),
  star("Avior", 125.628, -59.509, 1.86, 610, "K3III + B2V", 12, "Carina"),
  star("Alkaid", 206.885, 49.313, 1.86, 104, "B3V", 6.1, "Ursa Major"),
  star("Menkalinan", 89.882, 44.947, 1.9, 82, "A1mIV", 4.8, "Auriga"),
  star("Atria", 252.166, -69.027, 1.91, 391, "K2IIb-IIIa", 7, "Triangulum Australe"),
  star("Alhena", 99.428, 16.399, 1.93, 109, "A1.5IV", 2.8, "Gemini"),
  star("Peacock", 306.412, -56.735, 1.94, 179, "B3V", 5.9, "Pavo"),
  star("Mirzam", 95.675, -17.956, 1.98, 500, "B1II-III", 13.5, "Canis Major"),
  star("Polaris", 37.954, 89.264, 1.98, 447, "F7Ib", 5.4, "Ursa Minor", ["North Star"]),
  star("Hamal", 31.793, 23.462, 2.0, 65.8, "K2III", 1.5, "Aries"),
  star("Diphda", 10.897, -17.987, 2.04, 96.3, "K0III", 2.8, "Cetus"),
  star("Saiph", 86.94, -9.67, 2.06, 650, "B0.5Ia", 15.5, "Orion"),
  star("Algol", 47.042, 40.956, 2.12, 92.9, "B8V + K0IV", 4.5, "Perseus", ["Demon Star"]),
  star("Denebola", 177.264, 14.572, 2.14, 36.2, "A3V", 1.78, "Leo"),
  star("Mintaka", 83.002, -0.299, 2.23, "1,200", "O9.5II + B1V", 35, "Orion"),
  star("Schedar", 10.127, 56.537, 2.24, 228, "K0IIIa", 4.5, "Cassiopeia"),
  star("Mizar", 200.981, 54.925, 2.23, 82.9, "A2V + A2V", 4.9, "Ursa Major"),
  star("Caph", 2.295, 59.15, 2.28, 54.7, "F2III-IV", 1.9, "Cassiopeia"),
  star("Merak", 165.46, 56.383, 2.37, 79.7, "A1IVps", 2.7, "Ursa Major"),
  star("Navi", 14.177, 60.717, 2.47, 550, "B0.5IV", 17, "Cassiopeia", ["Gamma Cassiopeiae"]),
  star("Phecda", 178.457, 53.695, 2.44, 83.2, "A0Ve", 2.94, "Ursa Major"),
  star("Ruchbah", 21.454, 60.235, 2.68, 99.4, "A5IV", 2.5, "Cassiopeia"),
  star("Megrez", 183.856, 57.033, 3.31, 80.5, "A3V", 2.06, "Ursa Major"),
  star("Segin", 28.599, 63.67, 3.35, 440, "B3V", 9.2, "Cassiopeia"),
  star("Alcor", 201.307, 54.988, 3.99, 81.7, "A5V", 1.84, "Ursa Major"),
];

const photo = (file, credit, source = "Wikimedia Commons") => ({ file, credit, source });
const deep = (id, name, type, ra, dec, magnitude, distance, mass, composition, constellation, summary, image) => ({
  id: id.toLowerCase().replace(/\s+/g, "-"),
  catalogId: id,
  name,
  aliases: name === id ? [] : [id],
  type,
  ra,
  dec,
  magnitude,
  distance,
  mass,
  composition,
  constellation,
  summary,
  image,
});

export const DEEP_SKY = [
  deep("M31", "Andromeda Galaxy", "Spiral galaxy", 10.6847, 41.269, 3.44, "2.54 million light-years", "≈1.5 trillion solar masses", "Stars, gas, dust, dark matter, and a central supermassive black hole", "Andromeda", "The nearest large galaxy to the Milky Way and the most distant object readily visible to unaided eyes.", photo("Andromeda Galaxy (with h-alpha).jpg", "Adam Evans / CC BY 2.0")),
  deep("M33", "Triangulum Galaxy", "Spiral galaxy", 23.4621, 30.66, 5.72, "2.73 million light-years", "≈50 billion solar masses", "Stars, ionized hydrogen regions, gas, dust, and dark matter", "Triangulum", "A face-on Local Group spiral with enormous star-forming regions.", photo("M33 Galaxy.jpg", "ESO / public release")),
  deep("LMC", "Large Magellanic Cloud", "Irregular galaxy", 80.8942, -69.7561, 0.9, "163,000 light-years", "≈10 billion solar masses", "Stars, gas, dust, and dark matter", "Dorado / Mensa", "A satellite galaxy of the Milky Way containing the Tarantula Nebula.", photo("Large Magellanic Cloud ESA222831.jpg", "ESA/Gaia/DPAC / CC BY-SA 3.0 IGO")),
  deep("SMC", "Small Magellanic Cloud", "Dwarf irregular galaxy", 13.1867, -72.8286, 2.7, "200,000 light-years", "≈7 billion solar masses", "Stars, gas, dust, and dark matter", "Tucana / Hydrus", "A nearby, metal-poor satellite galaxy interacting with the Milky Way.", photo("Small Magellanic Cloud (Digitized Sky Survey 2).jpg", "ESO/DSS2 / CC BY 4.0")),
  deep("M42", "Orion Nebula", "Emission nebula", 83.8221, -5.3911, 4.0, "1,344 light-years", "≈2,000 solar masses of gas", "Ionized hydrogen, helium, oxygen, dust, and young stars", "Orion", "A vast stellar nursery whose Trapezium cluster lights the surrounding gas.", photo("Orion Nebula - Hubble 2006 mosaic 18000.jpg", "NASA, ESA, M. Robberto / public domain")),
  deep("M45", "Pleiades", "Open star cluster", 56.75, 24.1167, 1.6, "444 light-years", "≈800 solar masses", "Hot young stars with interstellar reflection dust", "Taurus", "The Seven Sisters are a young cluster passing through a dusty region of space.", photo("M45 - Pleiades - Seven Sisters.jpg", "NASA, ESA, AURA/Caltech / public domain")),
  deep("M1", "Crab Nebula", "Supernova remnant", 83.6331, 22.0145, 8.4, "6,500 light-years", "≈4.6 solar masses of ejecta", "Expanding ionized gas, synchrotron plasma, dust, and a neutron star", "Taurus", "Debris from the supernova observed in 1054, powered by the Crab Pulsar.", photo("Crab Nebula.jpg", "NASA, ESA, J. Hester and A. Loll / public domain")),
  deep("M8", "Lagoon Nebula", "Emission nebula", 270.9042, -24.3867, 6.0, "4,100 light-years", "Several thousand solar masses of gas", "Ionized hydrogen, molecular gas, dust, and young stars", "Sagittarius", "A bright star-forming cloud bisected by a dark dust lane.", photo("Lagoon Nebula (ESO).jpg", "ESO / CC BY 4.0")),
  deep("M13", "Hercules Globular Cluster", "Globular cluster", 250.4235, 36.4613, 5.8, "22,200 light-years", "≈600,000 solar masses", "Hundreds of thousands of old, metal-poor stars", "Hercules", "One of the northern sky's finest globular clusters.", photo("Messier 13 Hubble WikiSky.jpg", "NASA, ESA / public domain")),
  deep("M16", "Eagle Nebula", "Emission nebula", 274.7, -13.8067, 6.0, "5,700 light-years", "≈10,000 solar masses of gas", "Molecular hydrogen, ionized gas, dust, and young stars", "Serpens", "Home of the Pillars of Creation, dense columns sculpted by young stars.", photo("Eagle Nebula 4x3.jpg", "NASA, ESA / public domain")),
  deep("M17", "Omega Nebula", "Emission nebula", 275.2, -16.176, 6.0, "5,500 light-years", "≈30,000 solar masses", "Ionized and molecular hydrogen, dust, and young stars", "Sagittarius", "A luminous edge-on star-forming region also called the Swan Nebula.", photo("Omega Nebula.jpg", "ESO / CC BY 4.0")),
  deep("M20", "Trifid Nebula", "Emission and reflection nebula", 270.6308, -23.0306, 6.3, "5,200 light-years", "Not precisely known", "Ionized hydrogen, blue reflection dust, dark molecular lanes", "Sagittarius", "Three dark lanes divide its glowing hydrogen into the famous trifid pattern.", photo("Trifid Nebula by D. Wray.jpg", "NASA / public domain")),
  deep("M27", "Dumbbell Nebula", "Planetary nebula", 299.9017, 22.721, 7.5, "1,360 light-years", "≈0.56 solar-mass white dwarf plus expelled gas", "Ionized hydrogen, oxygen, nitrogen, and a white dwarf", "Vulpecula", "The first planetary nebula cataloged, showing a Sun-like star's expelled atmosphere.", photo("M27 Dumbbell Nebula from the Mount Lemmon SkyCenter Schulman Telescope courtesy Adam Block.jpg", "Adam Block / CC BY-SA 3.0")),
  deep("M44", "Beehive Cluster", "Open star cluster", 130.1, 19.67, 3.1, "610 light-years", "≈500–600 solar masses", "Roughly one thousand gravitationally related stars", "Cancer", "A large nearby cluster easily visible as a misty patch under dark skies.", null),
  deep("M51", "Whirlpool Galaxy", "Interacting spiral galaxy", 202.4696, 47.1952, 8.4, "23.1 million light-years", "≈160 billion solar masses", "Stars, gas, dust, dark matter, and two active galactic nuclei", "Canes Venatici", "A classic grand-design spiral interacting with companion NGC 5195.", photo("Messier51 sRGB.jpg", "NASA, ESA, S. Beckwith and Hubble Heritage Team / public domain")),
  deep("M57", "Ring Nebula", "Planetary nebula", 283.3962, 33.0292, 8.8, "2,570 light-years", "≈0.6 solar-mass white dwarf plus expelled gas", "Ionized oxygen, hydrogen, nitrogen, helium, and dust", "Lyra", "A dying Sun-like star's glowing shell viewed nearly down its axis.", photo("M57 The Ring Nebula.JPG", "NASA, ESA, Hubble Heritage Team / public domain")),
  deep("M81", "Bode's Galaxy", "Spiral galaxy", 148.8882, 69.0653, 6.9, "12 million light-years", "≈250 billion solar masses", "Stars, gas, dust, dark matter, and a central black hole", "Ursa Major", "A large, orderly spiral gravitationally interacting with M82.", photo("Messier 81 HST.jpg", "NASA, ESA / public domain")),
  deep("M82", "Cigar Galaxy", "Starburst galaxy", 148.9685, 69.6797, 8.4, "12 million light-years", "≈50 billion solar masses", "Stars, gas, dust, dark matter, and a powerful galactic wind", "Ursa Major", "An intense burst of star formation drives glowing gas far above its disk.", photo("M82 HST ACS 2006-14-a-large web.jpg", "NASA, ESA, Hubble Heritage Team / public domain")),
  deep("M87", "Virgo A", "Giant elliptical galaxy", 187.7059, 12.3911, 8.6, "53.5 million light-years", "≈2.4 trillion solar masses", "Old stars, hot plasma, dark matter, and a 6.5-billion-solar-mass black hole", "Virgo", "The central giant of the Virgo Cluster; its black hole was the first ever imaged.", photo("Messier 87 Hubble WikiSky.jpg", "NASA, ESA / public domain")),
  deep("M101", "Pinwheel Galaxy", "Spiral galaxy", 210.8023, 54.349, 7.9, "21.9 million light-years", "≈1 trillion solar masses", "Stars, giant hydrogen regions, gas, dust, and dark matter", "Ursa Major", "A nearly face-on, asymmetric spiral rich in star-forming regions.", photo("M101 hires STScI-PRC2006-10a.jpg", "NASA, ESA / public domain")),
  deep("M104", "Sombrero Galaxy", "Spiral galaxy", 189.9976, -11.6231, 8.0, "31.1 million light-years", "≈800 billion solar masses", "Stars, a prominent dust ring, dark matter, and a central black hole", "Virgo", "Its huge central bulge and edge-on dust lane create a distinctive hat-like profile.", photo("M104 ngc4594 sombrero galaxy hi-res.jpg", "NASA, ESA, Hubble Heritage Team / public domain")),
  deep("NGC 104", "47 Tucanae", "Globular cluster", 6.0236, -72.0813, 4.1, "14,700 light-years", "≈700,000 solar masses", "Millions of old stars including pulsars and blue stragglers", "Tucana", "The second-brightest globular cluster in Earth's sky.", photo("47 Tucanae Hubble.jpg", "NASA, ESA / public domain")),
  deep("NGC 1976", "Orion Nebula", "Emission nebula", 83.8221, -5.3911, 4.0, "1,344 light-years", "≈2,000 solar masses of gas", "Ionized hydrogen, helium, oxygen, dust, and young stars", "Orion", "The principal NGC designation for M42.", null),
  deep("NGC 2070", "Tarantula Nebula", "Emission nebula", 84.6767, -69.1008, 8.0, "160,000 light-years", "≈450,000 solar masses in the star-forming complex", "Ionized hydrogen, molecular gas, dust, and massive young stars", "Dorado", "The Local Group's most active star-forming region, inside the Large Magellanic Cloud.", photo("Tarantula Nebula by JWST.jpg", "NASA, ESA, CSA, STScI / public domain")),
  deep("NGC 3372", "Carina Nebula", "Emission nebula", 161.265, -59.6844, 1.0, "7,500 light-years", "≈900,000 solar masses of gas and stars", "Ionized and molecular gas, dust, and massive young stars", "Carina", "A colossal stellar nursery containing Eta Carinae and numerous young clusters.", photo("Carina Nebula by Harel Boren (153385822, modified).jpg", "Harel Boren / CC BY-SA 4.0")),
  deep("NGC 5128", "Centaurus A", "Peculiar elliptical galaxy", 201.3651, -43.0191, 6.84, "12 million light-years", "≈1 trillion solar masses", "Old stars, a warped dust disk, gas, dark matter, and an active black hole", "Centaurus", "A nearby radio galaxy shaped by a merger and powered by an active nucleus.", photo("Centaurus A - ESO.jpg", "ESO / CC BY 4.0")),
  deep("NGC 7293", "Helix Nebula", "Planetary nebula", 337.4108, -20.8372, 7.6, "655 light-years", "≈0.57 solar-mass white dwarf plus expelled gas", "Ionized hydrogen, oxygen, nitrogen, cometary knots, and dust", "Aquarius", "One of the nearest planetary nebulae, often nicknamed the Eye of God.", photo("NGC7293 (2004).jpg", "NASA, ESA, C.R. O'Dell / public domain")),
  deep("Hyades", "Hyades", "Open star cluster", 66.75, 15.87, 0.5, "153 light-years", "≈400 solar masses", "Hundreds of stars born together; Aldebaran is a foreground interloper", "Taurus", "The nearest major open cluster, forming the V-shaped face of Taurus.", null),
  deep("Omega Cen", "Omega Centauri", "Globular cluster", 201.697, -47.4795, 3.9, "15,800 light-years", "≈4 million solar masses", "About ten million old stars with multiple chemical populations", "Centaurus", "The Milky Way's most massive globular cluster and possibly a stripped dwarf-galaxy core.", photo("Omega Centauri by ESO.jpg", "ESO / CC BY 4.0")),
];

export const SOLAR_SYSTEM_INFO = {
  Sun: { type: "Star", magnitude: -26.74, distance: "149.6 million km (1 AU, average)", mass: "1.989 × 10³⁰ kg", composition: "≈73% hydrogen, 25% helium, 2% heavier elements by mass", summary: "The G2V star at the center of our Solar System, containing 99.86% of its mass.", image: photo("The Sun by the Atmospheric Imaging Assembly of NASA's Solar Dynamics Observatory - 20100819.jpg", "NASA/SDO / public domain") },
  Moon: { type: "Natural satellite", magnitude: -12.7, distance: "384,400 km (average)", mass: "7.342 × 10²² kg", composition: "Silicate crust and mantle around a small iron-rich core", summary: "Earth's only natural satellite; its changing illumination produces the lunar phases.", image: photo("FullMoon2010.jpg", "Gregory H. Revera / CC BY-SA 3.0") },
  Mercury: { type: "Terrestrial planet", magnitude: -1.9, distance: "77–222 million km from Earth", mass: "3.301 × 10²³ kg", composition: "Large iron core with a thin silicate mantle and crust", summary: "The smallest and innermost planet, with an 88-day orbit.", image: photo("Mercury in true color.jpg", "NASA/JPL / public domain") },
  Venus: { type: "Terrestrial planet", magnitude: -4.7, distance: "38–261 million km from Earth", mass: "4.867 × 10²⁴ kg", composition: "Rock and iron beneath a dense carbon-dioxide atmosphere", summary: "A cloud-covered world with a runaway greenhouse climate and retrograde rotation.", image: photo("Venus globe.jpg", "NASA/JPL / public domain") },
  Mars: { type: "Terrestrial planet", magnitude: -2.9, distance: "55–401 million km from Earth", mass: "6.417 × 10²³ kg", composition: "Iron-rich silicate rock, water ice, and a thin carbon-dioxide atmosphere", summary: "A cold desert world with giant volcanoes, canyons, polar caps, and evidence of ancient water.", image: photo("OSIRIS Mars true color.jpg", "ESA/Rosetta/MPS / CC BY-SA 3.0 IGO") },
  Jupiter: { type: "Gas giant", magnitude: -2.9, distance: "588–968 million km from Earth", mass: "1.898 × 10²⁷ kg", composition: "Mostly hydrogen and helium, likely surrounding a diffuse heavy-element core", summary: "The largest planet, surrounded by rings, dozens of moons, and a powerful magnetosphere.", image: photo("Jupiter and its shrunken Great Red Spot.jpg", "NASA, ESA, A. Simon / public domain") },
  Saturn: { type: "Gas giant", magnitude: -0.6, distance: "1.2–1.7 billion km from Earth", mass: "5.683 × 10²⁶ kg", composition: "Mostly hydrogen and helium with heavier material deep inside", summary: "A low-density giant encircled by the Solar System's most extensive visible ring system.", image: photo("Saturn during Equinox.jpg", "NASA/JPL/Space Science Institute / public domain") },
  Uranus: { type: "Ice giant", magnitude: 5.3, distance: "2.6–3.2 billion km from Earth", mass: "8.681 × 10²⁵ kg", composition: "Hydrogen-helium atmosphere over water, ammonia, methane, and rock", summary: "A blue-green ice giant rotating on its side, probably after an ancient collision.", image: photo("Uranus2.jpg", "NASA/JPL / public domain") },
  Neptune: { type: "Ice giant", magnitude: 7.7, distance: "4.3–4.7 billion km from Earth", mass: "1.024 × 10²⁶ kg", composition: "Hydrogen-helium atmosphere over water, ammonia, methane, and rock", summary: "The outermost major planet, with supersonic winds and the large moon Triton.", image: photo("Neptune Voyager2 color calibrated.png", "NASA/JPL/Voyager-ISS / public domain") },
};

export const CONSTELLATION_LINES = [
  { name: "Orion", stars: ["Betelgeuse", "Bellatrix", "Mintaka", "Alnilam", "Alnitak", "Saiph", "Rigel", "Bellatrix", "Betelgeuse", "Alnitak", "Saiph"] },
  { name: "Big Dipper", stars: ["Dubhe", "Merak", "Phecda", "Megrez", "Alioth", "Mizar", "Alkaid"] },
  { name: "Cassiopeia", stars: ["Caph", "Schedar", "Navi", "Ruchbah", "Segin"] },
  { name: "Southern Cross", stars: ["Gacrux", "Acrux", "Mimosa", "Acrux"] },
  { name: "Summer Triangle", stars: ["Vega", "Altair", "Deneb", "Vega"] },
  { name: "Winter Triangle", stars: ["Betelgeuse", "Sirius", "Procyon", "Betelgeuse"] },
];

export const CATALOG = [...STARS, ...DEEP_SKY];

// Numeric catalog designations are commonly written either with or without
// a space between their letter prefix and number (e.g. M42, NGC 7293).
function normalizeCatalogId(value) {
  return value?.toLowerCase().replace(/^([a-z]+)\s+(\d+)$/, "$1$2");
}

export function searchCatalog(objects, query) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];
  const queryId = normalizeCatalogId(normalized);
  const rank = (object) => {
    if (normalizeCatalogId(object.catalogId) === queryId) return 0;
    if (object.name.toLowerCase().startsWith(normalized)) return 1;
    if ([object.catalogId, ...(object.aliases || []), object.constellation, object.type]
      .filter(Boolean).some((value) => value.toLowerCase().includes(normalized)) ||
      object.name.toLowerCase().includes(normalized)) return 2;
    return -1;
  };
  return objects.map((object) => ({ object, rank: rank(object) }))
    .filter((entry) => entry.rank >= 0)
    .sort((a, b) => a.rank - b.rank || (a.object.magnitude ?? 8) - (b.object.magnitude ?? 8))
    .map(({ object }) => object);
}
