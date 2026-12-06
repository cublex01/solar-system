// An imaginary place: the wormhole beyond Neptune and the Nibiru galaxy it leads to. Everything here is fiction.
const moon = (o) => ({ kind: 'moon', e: 0, incl: 0, node: 0, peri: 0, realm: 'nibiru', fictional: true, ...o });
const planet = (o) => ({ kind: 'planet', realm: 'nibiru', fictional: true, e: 0.03, incl: 1, node: 0, peri: 0, tilt: 10, ...o });

export const WORMHOLE = {
  // its colour is the blue of its whirling cloud
  id: 'wormhole', name: 'Wormhole', kind: 'portal', color: '#5c98ff', radius: 3.2, view: 15, pos: [150, 8, -95],
  destination: 'nibiru', realm: 'sol', fictional: true,
  colors: { c1: [0.32, 0.1, 0.85], c2: [0.25, 1.0, 0.9] },
  tagline: 'A shortcut to the Nibiru galaxy',
  stats: [['Leads to', 'The Nibiru galaxy'], ['Distance', 'An imaginary 2.4 billion light-years'], ['Mouth size', '~3,000 km (imaginary)'], ['Trip time', 'About 13 seconds'], ['Real?', 'No, it is fiction'], ['Science', 'Only a theoretical idea']],
  about: 'An imaginary wormhole, opened by the Nibirans, an advanced civilization that crosses space as easily as we cross town. Real physicists have studied wormholes only as a mathematical possibility, and none has ever been found. This one opens beyond Neptune and leads to the Nibiru galaxy. Press the button and fly in.',
  fact: 'A real wormhole would need a strange kind of matter with negative energy to hold it open. Nobody knows if such matter can exist.',
};

export const RETURN_GATE = {
  id: 'returngate', name: 'Return gate', kind: 'portal', color: '#dfe4f5', radius: 3.2, view: 15, pos: [118, 4, 52],
  destination: 'sol', realm: 'nibiru', fictional: true,
  colors: { c1: [0.1, 0.3, 0.95], c2: [1.0, 0.9, 0.6] },
  tagline: 'The way home to the solar system',
  stats: [['Leads to', 'Our solar system'], ['Distance', 'An imaginary 2.4 billion light-years'], ['Trip time', 'About 13 seconds'], ['Real?', 'No, it is fiction']],
  about: 'The Nibirans’ gate, the other end of the wormhole. Step through and you come out beyond Neptune, with the Sun a faint star far behind you.',
  fact: 'In stories, wormholes are usually two-way, though real physics suggests they would pinch shut almost instantly.',
};

export const NUB_GALAXY = {
  id: 'nibiru-galaxy', name: 'Nibiru Galaxy', kind: 'region', color: '#b79cff', radius: 1, view: 7600, galaxy: true, realm: 'nibiru', fictional: true,
  tagline: 'An imaginary spiral of violet and teal, crowned with light',
  stats: [['Type', 'Barred spiral (imaginary)'], ['Stars', 'About 90 billion'], ['Width', '~180,000 light-years'], ['Arms', 'Three'], ['Nibiru system', 'On the outer arm'], ['Real?', 'No, it is fiction']],
  about: 'An imaginary galaxy about as big as the Milky Way, glowing violet and teal. Its three spiral arms wind around a bright golden core, and the Nibiru star system sits on one of the outer arms.',
  fact: 'Real galaxies are mostly empty space. Even when two collide, almost none of their stars hit each other.',
};

export const NUB_STAR = {
  id: 'nibiru-star', name: 'Nibiru Prime', kind: 'star', color: '#ff8a5c', radius: 9, tex: 'nubStar', rotDays: 31, tilt: 4, view: 34, realm: 'nibiru', fictional: true,
  tagline: 'The ember sun of the Nibiru system',
  stats: [['Type', 'Orange giant (imaginary)'], ['Diameter', '~2.2 million km'], ['Surface temp', '4,100 °C'], ['Age', '7 billion years'], ['Planets', '5'], ['Location', 'Nibiru galaxy, outer arm']],
  about: 'The warm, orange star at the center of the Nibiru system. It is cooler and larger than our Sun, so its light is deep amber and its planets glow in sunsets of copper and rose.',
  fact: 'Orange stars like this one live for tens of billions of years, giving life plenty of time to grow.',
};

export const NUB_PLANETS = [
  planet({
    id: 'embera', name: 'Embera', color: '#ff8a2a', radius: 0.9, a: 17, incl: 2, node: 40, peri: 10, L0: 20, period: 70, rotDays: 20, tex: 'nubLava', glow: true, view: 4.2,
    tagline: 'A world of living lava',
    stats: [['Diameter', '9,800 km'], ['From star', '41 million km'], ['Day', '20 Earth days'], ['Year', '70 Earth days'], ['Moons', '0'], ['Surface temp', '1,100 °C'], ['Atmosphere', 'Thin, sulfur'], ['Real?', 'Imaginary']],
    about: 'A molten world so close to Nibiru Prime that its surface can never cool. Rivers of glowing lava run through cracks in a black crust, and the whole planet seems to breathe light.',
    fact: 'The lava channels are bright enough that Embera is clearly visible even on its night side.',
  }),
  planet({
    id: 'nibiru', name: 'Nibiru', color: '#5a86f0', radius: 2.0, a: 30, e: 0.2, incl: 1, node: 120, peri: 80, L0: 200, period: 210, rotDays: 0.9, tilt: 18, tex: 'nubOcean', view: 9.5,
    atmos: { color: [0.55, 0.5, 1], power: 3, strength: 1.1, scale: 1.06 },
    sky: { day: [124, 112, 236], dusk: [255, 120, 170], alpha: 0.9 },
    tagline: 'The legendary planet, imagined as a violet ocean world',
    stats: [['Diameter', '19,000 km'], ['From star', '71 million km (varies)'], ['Day', '21 hours'], ['Year', '210 Earth days'], ['Moons', '2 (Lumen, Vesper)'], ['Avg. temp', '19 °C'], ['Gravity', '10.4 m/s²'], ['Real?', 'Imaginary']],
    about: 'Nibiru is a planet from legend. Astronomers have searched and found no such world in our solar system, so this one is imagined. Here it is the home of the Nibirans, an advanced civilization. Its violet seas and coral reefs glow beside bright cities, a space elevator climbs from the equator, and the Aurora Ring circles above, busy with starships.',
    fact: 'In the stories, Nibiru is a hidden planet on a long orbit. Real searches have turned up nothing. Our imagined version is a place you can actually visit.',
    moons: [
      { id: 'aurora-ring', name: 'Aurora Ring', kind: 'station', model: 'nibhub', attach: 'tilt', color: '#f0b070', radius: 0.3, view: 2.4, realm: 'nibiru', fictional: true,
        tagline: 'A city that circles the planet',
        stats: [['Type', 'Orbital ring city (imaginary)'], ['Circumference', '~86,000 km'], ['Residents', '4 million'], ['Docked ships', 'Over 3,000'], ['Altitude', '~4,300 km'], ['Built', '12,000 years ago']],
        about: 'A glittering ring of homes and docks that circles Nibiru above the equator. Thousands of starships arrive and leave every day, in every direction, and a trip between the ring and the surface takes only minutes.',
        fact: 'The ring turns slowly, which gives its residents a feeling of weight, so it never needs engines to hold its shape.' },
      { id: 'sky-elevator', name: 'Sky Elevator', kind: 'station', model: 'nibtip', attach: 'mesh', local: [3.9, 0, 0], color: '#ffd9a0', radius: 0.32, view: 2.4, realm: 'nibiru', fictional: true,
        tagline: 'A cable from the sea to the stars',
        stats: [['Height', '~9,000 km (imaginary)'], ['Cable', 'Diamond nanotube'], ['Riders per day', '60,000'], ['Trip time', '3 hours'], ['Top station', 'Skyhook launcher'], ['Base', 'Nibiru’s equator']],
        about: 'A cable that climbs from Nibiru’s equator past the Aurora Ring to a counterweight station high above. Cars carry people up for a few hours instead of burning rocket fuel. At the top, a skyhook catches ships and flings them out toward other worlds.',
        fact: 'Because the elevator turns with the planet, its top station stays above the same spot on the ocean day after day.' },
      { id: 'great-ziggurat', name: 'Great Ziggurat', kind: 'station', model: 'nibzig', attach: 'mesh', local: [0.643, 0.684, -1.766], align: true, color: '#ffc46b', radius: 0.2, view: 1.6, realm: 'nibiru', fictional: true,
        tagline: 'The stepped temple-city of the Nibirans',
        stats: [['Type', 'Stepped temple-city (imaginary)'], ['Height', '4 km'], ['Tiers', 'Seven'], ['Seat of', 'The Council of Anu'], ['Residents', '2 million'], ['Inspired by', 'Mesopotamian ziggurats']],
        about: 'A towering stepped temple-city that glows amber after dark, inspired by the ziggurats of ancient Mesopotamia. It is the Nibirans’ capital and the seat of the Council of Anu. A beam of light from its summit guides ships down from the ring, and its winged-disc emblem shines over the city.',
        fact: 'Real ziggurats were stepped temple towers built in ancient Mesopotamia. The Great Ziggurat of Ur, about 4,000 years old, still stands in Iraq.' },
      { id: 'shipyard', name: 'Orbital Shipyard', kind: 'station', model: 'nibyard', attach: 'holder', color: '#ffb36b', radius: 0.5, view: 3.2, realm: 'nibiru', fictional: true,
        tagline: 'Where fold-drive ships are born',
        stats: [['Type', 'Orbital shipyard (imaginary)'], ['Length', '160 km'], ['Workers', '90,000 people and robots'], ['Ships in progress', '12'], ['Builds', 'Cruisers, freighters, couriers'], ['Orbit', 'Around Nibiru']],
        about: 'A huge open gantry in orbit around Nibiru where fold-drive ships are built, piece by piece, by crews and swarms of robots. A new cruiser takes shape inside the frame, lit by the sparks of construction.',
        fact: 'Building in orbit means ships never have to fight a planet’s gravity, so they can be huge and delicate.' },
      moon({ id: 'lumen', name: 'Lumen', color: '#d4e2f0', radius: 0.38, a: 4.6, period: 11, tex: 'nubMoon', view: 1.6, L0: 30,
        tagline: 'The pale blue moon', stats: [['Diameter', '3,900 km'], ['Orbit', '300,000 km from Nibiru'], ['Period', '11 days'], ['Real?', 'Imaginary']],
        about: 'Nibiru’s large pale-blue moon, crossed by shallow seas of ice.', fact: 'Lumen reflects so much starlight that Nibiru’s nights are never fully dark.' }),
      moon({ id: 'vesper', name: 'Vesper', color: '#d07a4a', radius: 0.26, a: 6.4, period: 29, tex: 'nubMoon2', view: 1.2, L0: 200,
        tagline: 'The rusty little moon', stats: [['Diameter', '2,500 km'], ['Orbit', '450,000 km from Nibiru'], ['Period', '29 days'], ['Real?', 'Imaginary']],
        about: 'A small copper-coloured moon, rich in iron, that crosses the sky in the evening.', fact: 'Vesper is named for the evening star in an old Nibiru song.' }),
    ],
  }),
  planet({
    id: 'ossa', name: 'Ossa', color: '#e0954e', radius: 1.2, a: 46, incl: 3, node: 200, peri: 140, L0: 300, period: 380, rotDays: 1.3, tilt: 24, tex: 'nubDesert', view: 5.5,
    atmos: { color: [0.95, 0.75, 0.5], power: 3.2, strength: 0.4, scale: 1.04 },
    sky: { day: [232, 176, 120], dusk: [90, 140, 225], alpha: 0.7 },
    tagline: 'The ochre desert world',
    stats: [['Diameter', '11,000 km'], ['From star', '110 million km'], ['Day', '31 hours'], ['Year', '380 Earth days'], ['Moons', '0'], ['Avg. temp', '−12 °C'], ['Atmosphere', 'Thin, dusty'], ['Real?', 'Imaginary']],
    about: 'A cold desert of ochre dunes and blue ice caps. Dust storms the size of continents sweep across it, and its sunsets turn blue.',
    fact: 'Ossa’s dunes are tall enough to be seen from space, rippling like waves frozen in place.',
  }),

  planet({
    id: 'titanos', name: 'Titanos', color: '#5ccfae', radius: 4.6, a: 66, incl: 1.5, node: 20, peri: 300, L0: 90, period: 900, rotDays: 0.4, tilt: 22, tex: 'nubGas', view: 30,
    rings: { type: 'titanos', inner: 1.5, outer: 2.5 },
    atmos: { color: [0.4, 0.95, 0.9], power: 3, strength: 0.5, scale: 1.04 },
    tagline: 'The teal giant with bright rings',
    stats: [['Diameter', '118,000 km'], ['From star', '160 million km'], ['Day', '9.6 hours'], ['Year', '900 Earth days'], ['Moons', '2 shown'], ['Cloud-top temp', '−90 °C'], ['Atmosphere', 'Hydrogen, helium'], ['Real?', 'Imaginary']],
    about: 'A teal gas giant wrapped in swirling storms and circled by a broad ring of bright ice. Lightning flashes inside its clouds, tinting them electric green.',
    fact: 'A single storm on Titanos, the Green Eye, is wider than three Earths and has not moved in a thousand years.',
    moons: [
      moon({ id: 'gala', name: 'Gala', color: '#cfe6dc', radius: 0.42, a: 11.5, period: 3.1, tex: 'nubMoon', view: 1.7, L0: 60,
        tagline: 'The ice moon', stats: [['Diameter', '4,100 km'], ['Orbit', '1.1 million km from Titanos'], ['Period', '3.1 days'], ['Real?', 'Imaginary']],
        about: 'A glittering ice moon with geysers that feed Titanos’s ring.', fact: 'Gala’s geysers are visible from Titanos as faint blue plumes.' }),
      moon({ id: 'murk', name: 'Murk', color: '#7a6a8a', radius: 0.3, a: 15, period: 8, tex: 'nubMoon2', view: 1.3, L0: 240,
        tagline: 'The dark moon', stats: [['Diameter', '2,900 km'], ['Orbit', '1.5 million km from Titanos'], ['Period', '8 days'], ['Real?', 'Imaginary']],
        about: 'A dark, dusty moon coated in soot-like material.', fact: 'Murk is one of the darkest worlds in the Nibiru system.' }),
    ],
  }),


  planet({
    id: 'cinder', name: 'Cinder', color: '#8a7a9a', radius: 0.6, a: 88, incl: 6, node: 300, peri: 20, L0: 150, period: 1500, rotDays: 3, tilt: 6, tex: 'nubDark', view: 3,
    tagline: 'The dark outer world',
    stats: [['Diameter', '5,400 km'], ['From star', '210 million km'], ['Day', '72 hours'], ['Year', '1,500 Earth days'], ['Moons', '0'], ['Avg. temp', '−180 °C'], ['Atmosphere', 'None'], ['Real?', 'Imaginary']],
    about: 'A small, dark, frozen world at the edge of the system. Its surface is covered in craters and faint violet frost.',
    fact: 'From Cinder, Nibiru Prime looks no bigger than a bright orange coin held at arm’s length.',
  }),
];

export const SOLACE = {
  id: 'solace', name: 'Solace', kind: 'craft', model: 'nibship', color: '#e0a070', radius: 0.45, rTrue: 0.45, view: 5.4, hero: true, realm: 'nibiru', fictional: true,
  tagline: 'A Nibiran starship you can follow',
  stats: [['Class', 'Fold-drive cruiser (imaginary)'], ['Length', '1.4 km'], ['Crew', '600'], ['Drive', 'Fold drive'], ['Speed', 'Planet to planet in minutes'], ['Home port', 'Aurora Ring']],
  about: 'Solace is a Nibiran deep-space cruiser. Instead of burning fuel to push through space, its fold drive bends space around the ship, so crossing the whole system takes minutes. Follow it as it travels from world to world.',
  fact: 'Nibiran captains say a fold jump feels like nothing at all: one moment you are leaving, the next you have already arrived.',
};

export const NIBIRANS = {
  id: 'nibirans', name: 'The Nibirans', kind: 'region', follow: 'nibiru', color: '#9ad8ff', radius: 1, view: 9.5, realm: 'nibiru', fictional: true,
  tagline: 'An advanced civilization at home among the stars',
  stats: [['Home world', 'Nibiru'], ['Population', '11 billion across 5 worlds'], ['Civilization age', '40,000 years'], ['Energy', 'Fusion and star power'], ['Travel', 'Fold drives, wormhole gates'], ['Real?', 'Imaginary']],
  about: 'The Nibirans are an imaginary people who learned to travel through space as easily as we cross a city. They are led by the Council of Anu from the Great Ziggurat, and they live on Nibiru, in the Aurora Ring, and on every world and moon of their system. Fold-drive ships hop between planets in minutes, and they built the wormhole gates that link their home to distant galaxies, including our own solar system.',
  fact: 'The Nibirans opened the wormhole to our solar system on purpose, so that curious visitors could come and see them.',
};

export const COUNCIL = {
  id: 'council', name: 'Council of Anu', kind: 'region', follow: 'nibiru', color: '#ffc46b', radius: 1, view: 9.5, realm: 'nibiru', fictional: true,
  tagline: 'The imaginary leaders of the Nibirans',
  stats: [['Anu', 'High Counselor, keeper of the gates'], ['Enlil', 'Warden of the fleet'], ['Enki', 'Master of seas and science'], ['Ninhursag', 'Healer and builder of cities'], ['Seat', 'The Great Ziggurat'], ['Inspired by', 'Mesopotamian mythology']],
  about: 'The Council of Anu leads the Nibirans. Its four members borrow their names from the gods of ancient Mesopotamia as a nod to the old stories, but here they are made-up characters in a work of fiction. They meet in the Great Ziggurat and decide where the fleet sails and which gates open.',
  fact: 'In the real myths, Anu was the father of the gods and the sky itself, so naming the leader of a star-travelling people after him fits.',
};

export const SOLAR_SWARM = {
  id: 'solar-swarm', name: 'Solar Swarm', kind: 'region', follow: 'nibiru-star', color: '#ffd27a', radius: 1, view: 44, realm: 'nibiru', fictional: true,
  tagline: 'Millions of mirrors that drink starlight',
  stats: [['Collectors', 'Millions of mirror sails'], ['Shown here', 'About two thousand'], ['Captures', 'Around 40% of the star’s light'], ['Orbit', 'Around Nibiru Prime'], ['Powers', 'Cities, gates, fold drives'], ['Real idea', 'A “Dyson swarm”']],
  about: 'A cloud of mirror sails circling Nibiru Prime, collecting a large part of the star’s light and beaming it to the worlds and gates that need it. The idea is real: physicist Freeman Dyson suggested that an advanced civilization might surround its star with collectors.',
  fact: 'Some astronomers have searched real stars for the odd dimming that a Dyson swarm would cause. So far none has been confirmed.',
};

export const LEGEND = {
  id: 'legend', name: 'Legend vs. history', kind: 'region', follow: 'nibiru', kindLabel: 'History & legend', color: '#c9b79a', radius: 1, view: 9.5, realm: 'nibiru',
  tagline: 'What the old tablets say, and what is only a modern story',
  stats: [['Anunnaki', 'Gods of ancient Mesopotamia'], ['Where', 'Sumer, Akkad and Babylon'], ['Real "Nibiru"', 'A Babylonian name for a point or star in the sky'], ['"Planet X" claim', 'A modern idea, popular since the 1970s'], ['Ancient aliens?', 'Not supported by evidence'], ['Here', 'The Nibirans are imaginary']],
  about: 'The Anunnaki appear in Sumerian and Babylonian texts as powerful gods who judged fates and ruled heaven and earth. "Nibiru" appears in Babylonian astronomy, usually naming a point in the sky or a star linked to the god Marduk, often thought to be Jupiter. In the 1970s the writer Zecharia Sitchin claimed Nibiru was a hidden planet and that the Anunnaki were alien visitors. Scholars who read cuneiform do not support this, and astronomers have found no such planet. The Nibirans in this world are made up, inspired by the old names and art.',
  fact: 'Babylonian astronomers kept careful records of the sky on clay tablets for centuries. The Venus Tablet of Ammisaduqa, about 3,600 years old, is one of the oldest scientific observations we have.',
};

// the gate network: a ring gate in orbit around every Nibiran world, tuned to one another
const GATE_ORBIT = { embera: 3.2, nibiru: 8.2, ossa: 4.0, titanos: 18, cinder: 2.4 };
for (const p of NUB_PLANETS) {
  (p.moons ||= []).push({
    id: 'gate-' + p.id, name: p.name + ' Gate', kind: 'gate', model: 'nibgate', attach: 'holder', orbitR: GATE_ORBIT[p.id], color: '#9ad8ff', radius: 0.42, view: 3.2, realm: 'nibiru', fictional: true,
    tagline: 'A node of the Nibiran gate network',
    stats: [['Network', 'Nibiran gate network'], ['Location', 'Orbit of ' + p.name], ['Jump', 'Instant fold-jump'], ['Gate type', 'Ring gate'], ['Run by', 'The Council of Anu'], ['Real?', 'Imaginary']],
    about: 'One of the ring gates that tie the Nibiran system together. A ship that enters any gate can leave through any other, so crossing the whole system takes no longer than a breath. This gate keeps watch over ' + p.name + '. Open the gate network map to jump to any other.',
    fact: 'The gates are tuned to one another like bells, so a ship can come out of any gate from any other.',
  });
}

export const ARK = {
  id: 'ark', name: 'The Ark', kind: 'craft', model: 'nibark', color: '#ffd9a0', radius: 3, rTrue: 3, view: 40, realm: 'nibiru', fictional: true,
  tagline: 'A city that sails between the stars',
  stats: [['Class', 'Generation ark (imaginary)'], ['Length', '~140 km'], ['Residents', '900,000'], ['Habitat rings', 'Three, spinning for gravity'], ['Drive', 'Seven fold-drive engines'], ['Purpose', 'Carries the Nibirans to new worlds']],
  about: 'The Ark is the largest ship the Nibirans have ever built: a whole city on a spine, with three spinning habitat rings, a stepped prow, golden solar sails and seven fold-drive engines. It drifts slowly around the star, and ships from every world come and go from its docks.',
  fact: 'It is so big that crossing it from the prow to the engines takes a whole day on foot, even though a fold jump across the system takes seconds.',
};

export const NUB_ROOTS = [NUB_STAR, ...NUB_PLANETS, NIBIRANS, COUNCIL, LEGEND, SOLAR_SWARM, SOLACE, ARK, RETURN_GATE, NUB_GALAXY];
export const NUB_DOCK = ['nibiru-star', 'embera', 'nibiru', 'ossa', 'titanos', 'cinder', '|', 'nibirans', 'council', 'legend', '|', 'solace', 'ark', 'great-ziggurat', 'shipyard', 'solar-swarm', '|', 'returngate', 'nibiru-galaxy'];

