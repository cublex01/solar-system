// Every body in the simulation.
// Sizes and orbit radii are "visual" units (compressed so everything is visible); the facts are real.
// a = orbit radius, e = eccentricity, incl/node/peri = orbit orientation (deg), L0 = mean longitude at J2000 (deg),
// period = orbital period (days), rotDays = rotation period (days), tilt = axial tilt (deg), view = camera distance when focused.

const moon = (o) => ({ kind: 'moon', e: 0, incl: 0, node: 0, peri: 0, ...o });

export const SUN = {
  id: 'sun', name: 'Sun', kind: 'star', color: '#ffb347', radius: 8, tex: 'sun', rotDays: 25.4, tilt: 7.25, view: 30,
  tagline: 'The star at the center of it all',
  stats: [
    ['Diameter', '1,392,700 km'], ['Mass', '333,000 Earths'], ['Surface temp', '5,500 °C'], ['Core temp', '15 million °C'],
    ['Age', '4.6 billion years'], ['Rotation', '~25 days'], ['Gravity', '274 m/s² (28× Earth)'], ['Made of', '73% H, 25% He'],
  ],
  about: 'A G-type main-sequence star that holds 99.86% of the solar system’s mass. Every second its core fuses about 600 million tonnes of hydrogen into helium, releasing the energy that powers life on Earth.',
  fact: 'Sunlight takes about 8 minutes and 20 seconds to reach Earth.',
};

export const PLANETS = [
  {
    id: 'mercury', name: 'Mercury', kind: 'planet', color: '#b5a79b', radius: 0.7, a: 14, e: 0.206, incl: 7, node: 48.3, peri: 77.5,
    L0: 252.25, period: 87.97, rotDays: 58.65, tilt: 0.03, tex: 'mercury', bump: 1.6, view: 3.4,
    tagline: 'The swift messenger',
    stats: [['Diameter', '4,879 km'], ['From Sun', '57.9 million km'], ['Day', '58.6 Earth days'], ['Year', '88 Earth days'], ['Moons', '0'], ['Avg. temp', '167 °C'], ['Gravity', '3.7 m/s²'], ['Atmosphere', 'Almost none']],
    about: 'The smallest planet and the closest to the Sun. With almost no atmosphere to hold heat, its days scorch and its nights freeze. Its surface is covered in craters, much like the Moon.',
    fact: 'One Mercury day (sunrise to sunrise) lasts about 176 Earth days, which is longer than its 88-day year.',
  },
  {
    id: 'venus', name: 'Venus', kind: 'planet', color: '#e8c27a', radius: 1.35, a: 20, e: 0.007, incl: 3.4, node: 76.7, peri: 131.5,
    L0: 181.98, period: 224.7, rotDays: 243.02, tilt: 177.4, tex: 'venus', view: 5,
    atmos: { color: [1, 0.82, 0.5], power: 2.6, strength: 0.85, scale: 1.05 },
    sky: { day: [232, 172, 92], dusk: [240, 140, 60], alpha: 0.97 },
    tagline: 'Earth’s scorching twin',
    stats: [['Diameter', '12,104 km'], ['From Sun', '108.2 million km'], ['Day', '243 Earth days'], ['Year', '224.7 Earth days'], ['Moons', '0'], ['Avg. temp', '464 °C'], ['Gravity', '8.87 m/s²'], ['Atmosphere', '96% CO₂']],
    about: 'Similar in size to Earth but wrapped in a thick, toxic atmosphere that traps heat in a runaway greenhouse effect, making it the hottest planet in the solar system.',
    fact: 'Venus spins backwards compared with most planets, so the Sun rises in the west. A Venus day is longer than its year.',
  },
  {
    id: 'earth', name: 'Earth', kind: 'planet', color: '#4f9bff', radius: 1.4, a: 27, e: 0.0167, incl: 0, node: 0, peri: 102.9,
    L0: 100.46, period: 365.25, rotDays: 0.99727, tilt: 23.44, tiltAxis: 'x', tex: 'earth', bump: 2.2, view: 9, clouds: true,
    sky: { day: [92, 150, 236], dusk: [255, 138, 72], alpha: 0.93 },
    atmos: { color: [0.32, 0.6, 1], power: 3, strength: 1.2, scale: 1.06 },
    tagline: 'Our pale blue home',
    stats: [['Diameter', '12,742 km'], ['From Sun', '149.6 million km'], ['Day', '24 hours'], ['Year', '365.25 days'], ['Moons', '1'], ['Avg. temp', '15 °C'], ['Gravity', '9.81 m/s²'], ['Atmosphere', '78% N₂, 21% O₂']],
    about: 'The only place in the universe known to harbour life. About 71% of its surface is liquid water, and a magnetic field and thick atmosphere shield it from the Sun’s radiation.',
    fact: 'Earth is not a perfect sphere. It bulges about 43 km at the equator because of its spin.',
    moons: [
      moon({
        id: 'moon', name: 'Moon', color: '#c9c9c9', radius: 0.38, a: 3.6, e: 0.055, incl: 5.1, period: 27.32, tex: 'moon', bump: 1.5, view: 1.7, L0: 40,
        tagline: 'Earth’s companion',
        stats: [['Diameter', '3,474 km'], ['Orbit', '384,400 km from Earth'], ['Period', '27.3 days'], ['Gravity', '1.62 m/s²']],
        about: 'Earth’s only natural satellite and the fifth-largest moon in the solar system. It is tidally locked, always showing us the same face, and it drives Earth’s ocean tides.',
        fact: 'The Moon drifts away from Earth by about 3.8 cm every year.',
      }),
    ],
  },
  {
    id: 'mars', name: 'Mars', kind: 'planet', color: '#d0653a', radius: 0.9, a: 34, e: 0.093, incl: 1.85, node: 49.6, peri: 336,
    L0: 355.45, period: 687, rotDays: 1.026, tilt: 25.2, tex: 'mars', bump: 1.8, view: 4.6,
    atmos: { color: [0.9, 0.55, 0.38], power: 3.4, strength: 0.4, scale: 1.045 },
    sky: { day: [222, 172, 124], dusk: [90, 140, 225], alpha: 0.72 },
    tagline: 'The red planet',
    stats: [['Diameter', '6,779 km'], ['From Sun', '227.9 million km'], ['Day', '24 h 37 m'], ['Year', '687 Earth days'], ['Moons', '2'], ['Avg. temp', '−65 °C'], ['Gravity', '3.71 m/s²'], ['Atmosphere', '95% CO₂ (thin)']],
    about: 'A cold desert world with the tallest volcano (Olympus Mons, about 22 km high) and the longest canyon system (Valles Marineris) in the solar system. Evidence shows it once had flowing water.',
    fact: 'Martian sunsets look blue, the opposite of Earth’s, because of fine dust in its sky.',
    moons: [
      moon({
        id: 'phobos', name: 'Phobos', color: '#9a8f86', radius: 0.08, lumpy: 0.5, a: 1.7, period: 0.319, tex: 'rockmoon', view: 0.5, L0: 10,
        tagline: 'The fast, doomed moon',
        stats: [['Diameter', '22 km'], ['Orbit', '9,376 km from Mars'], ['Period', '7.7 hours'], ['Shape', 'Lumpy potato']],
        about: 'The larger of Mars’s two moons, a cratered rock circling so close that it laps Mars three times a day.',
        fact: 'Phobos is slowly spiralling inward and may break apart in about 50 million years.',
      }),
      moon({
        id: 'deimos', name: 'Deimos', color: '#a89d92', radius: 0.055, lumpy: 0.4, a: 2.4, period: 1.263, tex: 'rockmoon', view: 0.4, L0: 200,
        tagline: 'The small outer moon',
        stats: [['Diameter', '12 km'], ['Orbit', '23,460 km from Mars'], ['Period', '30.3 hours'], ['Shape', 'Smooth lump']],
        about: 'The smaller, outer moon of Mars, smoothed by a blanket of dust that fills its craters.',
        fact: 'From the surface of Mars, Deimos looks like a bright star rather than a disc.',
      }),
    ],
  },
  {
    id: 'jupiter', name: 'Jupiter', kind: 'planet', color: '#d9a066', radius: 4.2, a: 55, e: 0.048, incl: 1.3, node: 100.5, peri: 14.3,
    L0: 34.4, period: 4332.6, rotDays: 0.4135, tilt: 3.1, tex: 'jupiter', view: 30, rings: { type: 'jupiter', inner: 1.28, outer: 1.82 },
    sky: { day: [196, 152, 112], dusk: [220, 130, 80], alpha: 0.55 },
    atmos: { color: [0.9, 0.75, 0.55], power: 3.4, strength: 0.35, scale: 1.035 },
    tagline: 'King of the planets',
    stats: [['Diameter', '139,820 km'], ['From Sun', '778.5 million km'], ['Day', '9 h 56 m'], ['Year', '11.9 Earth years'], ['Moons', '95+'], ['Cloud-top temp', '−110 °C'], ['Gravity', '24.8 m/s²'], ['Atmosphere', '90% H₂, 10% He']],
    about: 'The giant of the solar system, more than twice as massive as all the other planets combined. Its Great Red Spot is a storm wider than Earth that has raged for centuries.',
    fact: 'More than 1,300 Earths could fit inside Jupiter.',
    moons: [
      moon({
        id: 'io', name: 'Io', color: '#e8c94a', radius: 0.36, a: 6.2, period: 1.769, tex: 'io', view: 1.6, L0: 20,
        tagline: 'The volcano moon',
        stats: [['Diameter', '3,643 km'], ['Orbit', '421,700 km from Jupiter'], ['Period', '1.77 days'], ['Gravity', '1.80 m/s²']],
        about: 'The most volcanically active world in the solar system, with hundreds of volcanoes powered by tidal squeezing from Jupiter.',
        fact: 'Io’s volcanic plumes can shoot more than 300 km above the surface.',
      }),
      moon({
        id: 'europa', name: 'Europa', color: '#e6dcc9', radius: 0.31, a: 7.8, period: 3.551, tex: 'europa', view: 1.4, L0: 120,
        tagline: 'An ocean under the ice',
        stats: [['Diameter', '3,122 km'], ['Orbit', '671,000 km from Jupiter'], ['Period', '3.55 days'], ['Gravity', '1.31 m/s²']],
        about: 'An ice-covered moon hiding a global salty ocean beneath its shell, and one of the best places to look for life beyond Earth.',
        fact: 'Europa likely holds about twice as much water as all of Earth’s oceans.',
      }),
      moon({
        id: 'ganymede', name: 'Ganymede', color: '#a89a8a', radius: 0.52, a: 10, period: 7.155, tex: 'ganymede', bump: 1.4, view: 2.2, L0: 230,
        tagline: 'The largest moon',
        stats: [['Diameter', '5,268 km'], ['Orbit', '1.07 million km from Jupiter'], ['Period', '7.15 days'], ['Gravity', '1.43 m/s²']],
        about: 'The largest moon in the solar system and the only moon known to have its own magnetic field.',
        fact: 'Ganymede is bigger than the planet Mercury.',
      }),
      moon({
        id: 'callisto', name: 'Callisto', color: '#6d6155', radius: 0.47, a: 12.8, period: 16.69, tex: 'callisto', bump: 1.6, view: 2, L0: 310,
        tagline: 'The most cratered world',
        stats: [['Diameter', '4,821 km'], ['Orbit', '1.88 million km from Jupiter'], ['Period', '16.7 days'], ['Gravity', '1.24 m/s²']],
        about: 'One of the most heavily cratered objects in the solar system. Its ancient surface has barely changed in billions of years.',
        fact: 'Callisto may also hide a salty ocean deep below its crust.',
      }),
    ],
  },
  {
    id: 'saturn', name: 'Saturn', kind: 'planet', color: '#ead6a6', radius: 3.6, a: 80, e: 0.056, incl: 2.5, node: 113.7, peri: 92.4,
    L0: 49.94, period: 10759, rotDays: 0.444, tilt: 26.7, tex: 'saturn', view: 42, rings: { type: 'saturn', inner: 1.24, outer: 2.32 },
    atmos: { color: [0.95, 0.85, 0.6], power: 3.4, strength: 0.3, scale: 1.035 },
    tagline: 'Lord of the rings',
    stats: [['Diameter', '116,460 km'], ['From Sun', '1.43 billion km'], ['Day', '10 h 34 m'], ['Year', '29.4 Earth years'], ['Moons', '145+'], ['Cloud-top temp', '−140 °C'], ['Gravity', '10.4 m/s²'], ['Atmosphere', '96% H₂, 3% He']],
    about: 'Famous for its spectacular rings of billions of ice and rock fragments, from dust grains to house-sized boulders. It is the least dense planet.',
    fact: 'Saturn is less dense than water, so it would float in a bathtub big enough to hold it.',
    moons: [
      moon({
        id: 'mimas', name: 'Mimas', color: '#bdbdbd', radius: 0.16, a: 8.9, period: 0.942, tex: 'rhea', view: 0.8, L0: 15,
        tagline: 'The “Death Star” moon',
        stats: [['Diameter', '396 km'], ['Orbit', '185,540 km from Saturn'], ['Period', '0.94 days'], ['Gravity', '0.06 m/s²']],
        about: 'A small icy moon dominated by Herschel crater, an impact scar about a third as wide as the moon itself, which gives it a Death Star look.',
        fact: 'Herschel crater is about 130 km across.',
      }),
      moon({
        id: 'enceladus', name: 'Enceladus', color: '#f2f6ff', radius: 0.17, a: 9.7, period: 1.37, tex: 'eris', view: 0.8, L0: 100,
        tagline: 'The geyser moon',
        stats: [['Diameter', '504 km'], ['Orbit', '238,040 km from Saturn'], ['Period', '1.37 days'], ['Gravity', '0.11 m/s²']],
        about: 'A snow-white moon that shoots geysers of water ice from cracks near its south pole, feeding Saturn’s E ring. A salty ocean lies hidden beneath its shell.',
        fact: 'Enceladus reflects nearly all of the sunlight that hits it, making it one of the brightest worlds in the solar system.',
      }),
      moon({
        id: 'tethys', name: 'Tethys', color: '#dcdcdc', radius: 0.26, a: 10.7, period: 1.888, tex: 'rhea', view: 1, L0: 190,
        tagline: 'The canyon moon',
        stats: [['Diameter', '1,062 km'], ['Orbit', '294,670 km from Saturn'], ['Period', '1.89 days'], ['Gravity', '0.15 m/s²']],
        about: 'An icy moon made almost entirely of water ice, scarred by Ithaca Chasma, a giant canyon running most of the way around it.',
        fact: 'Tethys has very little rock inside, so it is lighter than most moons its size.',
      }),
      moon({
        id: 'dione', name: 'Dione', color: '#cfcfd2', radius: 0.27, a: 11.8, period: 2.737, tex: 'rhea', view: 1, L0: 280,
        tagline: 'The wispy-cliff moon',
        stats: [['Diameter', '1,123 km'], ['Orbit', '377,420 km from Saturn'], ['Period', '2.74 days'], ['Gravity', '0.23 m/s²']],
        about: 'An icy, cratered moon with bright wispy cliffs. Cassini data hint at a possible ocean deep beneath its crust.',
        fact: 'Dione shares its orbit with two tiny moons, Helene and Polydeuces.',
      }),
      moon({
        id: 'rhea', name: 'Rhea', color: '#cfcfcf', radius: 0.2, a: 13, period: 4.518, tex: 'rhea', view: 0.9, L0: 80,
        tagline: 'The icy second giant',
        stats: [['Diameter', '1,527 km'], ['Orbit', '527,000 km from Saturn'], ['Period', '4.5 days'], ['Gravity', '0.26 m/s²']],
        about: 'Saturn’s second-largest moon, an icy, heavily cratered world made mostly of water ice.',
        fact: 'Rhea’s density is only about 1.2 times that of water.',
      }),
      moon({
        id: 'titan', name: 'Titan', color: '#e0a64a', radius: 0.52, a: 16, period: 15.945, tex: 'titan', view: 2.2, L0: 200,
        atmos: { color: [1, 0.62, 0.22], power: 2.4, strength: 0.9, scale: 1.12 },
        sky: { day: [214, 138, 62], dusk: [190, 100, 45], alpha: 0.9 },
        tagline: 'A moon with weather',
        stats: [['Diameter', '5,150 km'], ['Orbit', '1.22 million km from Saturn'], ['Period', '15.9 days'], ['Atmosphere', '95% nitrogen']],
        about: 'Saturn’s giant moon, wrapped in a thick orange haze. Lakes and rivers of liquid methane and ethane dot its surface.',
        fact: 'Titan is the only moon with a dense atmosphere, and the Huygens probe landed on it in 2005.',
      }),
      moon({
        id: 'iapetus', name: 'Iapetus', color: '#a8a39b', radius: 0.22, a: 20.5, incl: 8, period: 79.32, tex: 'iapetus', view: 1, L0: 300,
        tagline: 'The two-faced moon',
        stats: [['Diameter', '1,469 km'], ['Orbit', '3.56 million km from Saturn'], ['Period', '79.3 days'], ['Gravity', '0.22 m/s²']],
        about: 'Famous for its two-tone face: one hemisphere is as dark as coal, the other as bright as snow.',
        fact: 'A towering ridge runs along its equator, giving Iapetus a walnut-like shape.',
      }),
    ],
  },
  {
    id: 'uranus', name: 'Uranus', kind: 'planet', color: '#9fe3e6', radius: 2.2, a: 104, e: 0.047, incl: 0.8, node: 74, peri: 170.9,
    L0: 313.23, period: 30687, rotDays: 0.7183, tilt: 97.77, tex: 'uranus', view: 20, rings: { type: 'uranus', inner: 1.6, outer: 2.1 },
    atmos: { color: [0.55, 0.9, 0.95], power: 3, strength: 0.55, scale: 1.045 },
    tagline: 'The sideways ice giant',
    stats: [['Diameter', '50,724 km'], ['From Sun', '2.87 billion km'], ['Day', '17 h 14 m'], ['Year', '84 Earth years'], ['Moons', '28'], ['Avg. temp', '−195 °C'], ['Gravity', '8.69 m/s²'], ['Axial tilt', '97.8°']],
    about: 'An ice giant that rolls around the Sun on its side, tilted nearly 98°. Methane in its atmosphere absorbs red light and gives it a pale cyan colour.',
    fact: 'Uranus was the first planet found with a telescope, by William Herschel in 1781.',
    moons: [
      moon({
        id: 'miranda', name: 'Miranda', color: '#b9b4ae', radius: 0.13, a: 5.1, period: 1.413, tex: 'rhea', view: 0.7, L0: 150,
        tagline: 'The patchwork moon',
        stats: [['Diameter', '471 km'], ['Orbit', '129,900 km from Uranus'], ['Period', '1.41 days'], ['Gravity', '0.08 m/s²']],
        about: 'A small moon with a jumbled patchwork surface of canyons, ridges and terraces, as if it had been broken apart and pulled back together.',
        fact: 'Its Verona Rupes cliff may be about 20 km high, far taller than anything on Earth.',
      }),
      moon({
        id: 'ariel', name: 'Ariel', color: '#cfc8c0', radius: 0.17, a: 5.9, period: 2.52, tex: 'rhea', view: 0.8, L0: 250,
        tagline: 'The bright valley moon',
        stats: [['Diameter', '1,158 km'], ['Orbit', '190,900 km from Uranus'], ['Period', '2.52 days'], ['Gravity', '0.27 m/s²']],
        about: 'The brightest of Uranus’s large moons, with long valleys and relatively smooth plains.',
        fact: 'Ariel is named after a spirit in Shakespeare’s The Tempest.',
      }),
      moon({
        id: 'umbriel', name: 'Umbriel', color: '#7d776f', radius: 0.17, a: 6.7, period: 4.144, tex: 'callisto', view: 0.8, L0: 330,
        tagline: 'The dark moon',
        stats: [['Diameter', '1,169 km'], ['Orbit', '266,000 km from Uranus'], ['Period', '4.14 days'], ['Gravity', '0.20 m/s²']],
        about: 'The darkest of Uranus’s large moons, an ancient heavily cratered world with a mysterious bright ring inside Wunda crater.',
        fact: 'Wunda crater’s bright ring is about 131 km across.',
      }),
      moon({
        id: 'titania', name: 'Titania', color: '#b9b0a6', radius: 0.2, a: 7.6, period: 8.706, tex: 'rhea', view: 0.9, L0: 40,
        tagline: 'Queen of Uranus’s moons',
        stats: [['Diameter', '1,578 km'], ['Orbit', '436,000 km from Uranus'], ['Period', '8.7 days'], ['Gravity', '0.38 m/s²']],
        about: 'The largest moon of Uranus, an icy world with huge canyons and cliffs.',
        fact: 'It is named after the queen of the fairies in Shakespeare’s A Midsummer Night’s Dream.',
      }),
      moon({
        id: 'oberon', name: 'Oberon', color: '#a69c92', radius: 0.19, a: 8.8, period: 13.46, tex: 'callisto', view: 0.9, L0: 210,
        tagline: 'The outer moon',
        stats: [['Diameter', '1,523 km'], ['Orbit', '584,000 km from Uranus'], ['Period', '13.5 days'], ['Gravity', '0.35 m/s²']],
        about: 'The outermost of Uranus’s large moons, an old, dark and heavily cratered world.',
        fact: 'Uranus’s moons are named after characters from Shakespeare and Alexander Pope.',
      }),
    ],
  },
  {
    id: 'neptune', name: 'Neptune', kind: 'planet', color: '#4a6dff', radius: 2.1, a: 126, e: 0.009, incl: 1.8, node: 131.8, peri: 45,
    L0: 304.88, period: 60190, rotDays: 0.6713, tilt: 28.3, tex: 'neptune', view: 13,
    atmos: { color: [0.3, 0.5, 1], power: 3, strength: 0.7, scale: 1.045 },
    tagline: 'The windswept deep blue',
    stats: [['Diameter', '49,244 km'], ['From Sun', '4.5 billion km'], ['Day', '16 h 6 m'], ['Year', '164.8 Earth years'], ['Moons', '16'], ['Avg. temp', '−200 °C'], ['Gravity', '11.2 m/s²'], ['Top winds', '2,100 km/h']],
    about: 'The farthest planet from the Sun: a dark, cold and stormy ice giant with the fastest winds in the solar system.',
    fact: 'Neptune completed its first orbit since its discovery in 1846 only in 2011.',
    moons: [
      moon({
        id: 'proteus', name: 'Proteus', color: '#8c8782', radius: 0.13, lumpy: 0.25, a: 3.5, period: 1.122, tex: 'rockmoon', view: 0.7, L0: 200,
        tagline: 'The dark lump',
        stats: [['Diameter', '420 km'], ['Orbit', '117,600 km from Neptune'], ['Period', '1.12 days'], ['Gravity', '0.07 m/s²']],
        about: 'Neptune’s second-largest moon, a dark, blocky and heavily cratered body that is nearly as big as an object can be without pulling itself round.',
        fact: 'Proteus was discovered by Voyager 2 in 1989.',
      }),
      moon({
        id: 'triton', name: 'Triton', color: '#e3cfc8', radius: 0.3, a: 5, period: -5.877, incl: 20, tex: 'triton', bump: 1.2, view: 1.4, L0: 90,
        tagline: 'The backwards moon',
        stats: [['Diameter', '2,707 km'], ['Orbit', '354,800 km from Neptune'], ['Period', '5.9 days (retrograde)'], ['Surface temp', '−235 °C']],
        about: 'Neptune’s largest moon orbits backwards, a sign it was captured from the Kuiper belt. Nitrogen geysers erupt across its icy surface.',
        fact: 'At −235 °C it is one of the coldest places ever measured by a spacecraft.',
      }),
    ],
  },
];

export const DWARFS = [
  {
    id: 'ceres', name: 'Ceres', kind: 'dwarf', color: '#a79e94', radius: 0.26, a: 44, e: 0.08, incl: 10.6, node: 80.3, peri: 154,
    L0: 100, period: 1682, rotDays: 0.378, tilt: 4, tex: 'ceres', bump: 1.5, view: 2.4,
    tagline: 'King of the asteroid belt',
    stats: [['Diameter', '939 km'], ['From Sun', '413 million km'], ['Day', '9 h 4 m'], ['Year', '4.6 Earth years'], ['Moons', '0'], ['Avg. temp', '−105 °C'], ['Gravity', '0.28 m/s²'], ['Region', 'Asteroid belt']],
    about: 'The largest object in the asteroid belt and the only dwarf planet in the inner solar system. NASA’s Dawn spacecraft found bright salt deposits in its craters.',
    fact: 'Ceres holds about a third of the entire mass of the asteroid belt.',
  },
  {
    id: 'pluto', name: 'Pluto', kind: 'dwarf', color: '#d9b99b', radius: 0.42, a: 142, e: 0.25, incl: 17, node: 110.3, peri: 224,
    L0: 238.9, period: 90560, rotDays: 6.387, tilt: 122.5, tex: 'pluto', bump: 1.5, view: 3,
    tagline: 'The beloved dwarf',
    stats: [['Diameter', '2,377 km'], ['From Sun', '5.9 billion km'], ['Day', '6.4 Earth days'], ['Year', '248 Earth years'], ['Moons', '5'], ['Avg. temp', '−230 °C'], ['Gravity', '0.62 m/s²'], ['Region', 'Kuiper belt']],
    about: 'Once the ninth planet, now the best-known dwarf planet. NASA’s New Horizons flew past in 2015 and revealed mountains of water ice and a heart-shaped plain of nitrogen ice.',
    fact: 'Pluto has not finished even one orbit since its discovery in 1930.',
    moons: [
      moon({
        id: 'charon', name: 'Charon', color: '#a9a39e', radius: 0.2, a: 1.15, period: 6.387, tex: 'charon', bump: 1.3, view: 1, L0: 60,
        tagline: 'Pluto’s giant companion',
        stats: [['Diameter', '1,212 km'], ['Orbit', '19,600 km from Pluto'], ['Period', '6.4 days'], ['Gravity', '0.29 m/s²']],
        about: 'Pluto’s largest moon, so big that Pluto and Charon orbit a point in space between them.',
        fact: 'Pluto and Charon are tidally locked to each other, so each always shows the same face.',
      }),
    ],
  },
  {
    id: 'haumea', name: 'Haumea', kind: 'dwarf', color: '#d7d9e0', radius: 0.32, a: 154, e: 0.19, incl: 28, node: 122, peri: 240,
    L0: 215, period: 103400, rotDays: 0.163, tilt: 0, tex: 'haumea', view: 2.6,
    tagline: 'The spinning egg',
    stats: [['Diameter', '~1,632 km'], ['From Sun', '6.5 billion km'], ['Day', '3.9 hours'], ['Year', '285 Earth years'], ['Moons', '2'], ['Rings', 'Yes'], ['Shape', 'Elongated'], ['Region', 'Kuiper belt']],
    about: 'An egg-shaped dwarf planet that spins once every 4 hours, one of the fastest rotations of any large object. It has two moons and a thin ring.',
    fact: 'Haumea’s rapid spin stretched it into a football-like ellipsoid.',
  },
  {
    id: 'makemake', name: 'Makemake', kind: 'dwarf', color: '#c98765', radius: 0.31, a: 164, e: 0.16, incl: 29, node: 79, peri: 297,
    L0: 160, period: 111800, rotDays: 0.947, tilt: 0, tex: 'makemake', bump: 1, view: 2.6,
    tagline: 'The reddish ice world',
    stats: [['Diameter', '~1,430 km'], ['From Sun', '6.8 billion km'], ['Day', '~22.8 hours'], ['Year', '305 Earth years'], ['Moons', '1'], ['Surface', 'Methane ice'], ['Colour', 'Reddish'], ['Region', 'Kuiper belt']],
    about: 'A reddish dwarf planet in the Kuiper belt and one of the brightest objects there, covered in frozen methane.',
    fact: 'It is named after the creator god of the Rapa Nui people, and was found shortly after Easter 2005.',
  },
  {
    id: 'eris', name: 'Eris', kind: 'dwarf', color: '#e6e6e0', radius: 0.42, a: 184, e: 0.44, incl: 44, node: 36, peri: 187,
    L0: 205, period: 204200, rotDays: 1.08, tilt: 0, tex: 'eris', bump: 1, view: 3,
    tagline: 'The one that demoted Pluto',
    stats: [['Diameter', '2,326 km'], ['From Sun', '10.1 billion km (avg.)'], ['Day', '~26 hours'], ['Year', '559 Earth years'], ['Moons', '1 (Dysnomia)'], ['Avg. temp', '−240 °C'], ['Mass', '27% more than Pluto'], ['Region', 'Scattered disc']],
    about: 'The most massive known dwarf planet, slightly smaller than Pluto but denser. Its discovery in 2005 sparked the debate that led to Pluto being reclassified.',
    fact: 'One year on Eris lasts about 559 Earth years.',
  },
];

// ---------- spacecraft, comets and regions ----------
const J2000 = Date.UTC(2000, 0, 1, 12);
export const dayOf = (y, m, d) => (Date.UTC(y, m - 1, d, 12) - J2000) / 864e5; // days since J2000

export const ISS = {
  id: 'iss', name: 'ISS', kind: 'craft', color: '#9fd0ff', radius: 0.09, rTrue: 0.00012, view: 0.5, model: 'iss',
  attach: 'tilt', a: 1.75, aTrue: 0.006779, incl: 51.6, period: 0.0645, since: dayOf(1998, 11, 20),
  tagline: 'Home in low Earth orbit',
  stats: [['Altitude', '~408 km'], ['Speed', '7.66 km/s (27,600 km/h)'], ['Orbit time', '92.9 minutes'], ['Crew', '7 typical'], ['Length', '109 m'], ['Continuously crewed', 'Since Nov 2000']],
  about: 'The International Space Station is a football-field-sized laboratory built by five space agencies. Astronauts have lived aboard it continuously since November 2000.',
  fact: 'The crew sees about 16 sunrises and 16 sunsets every day.',
};
export const JWST = {
  id: 'jwst', name: 'James Webb', kind: 'craft', color: '#ffd76a', radius: 0.2, rTrue: 0.00015, view: 1.1, model: 'jwst',
  attach: 'holder', l2: { vis: 5.8, tru: 1.5 }, since: dayOf(2021, 12, 25),
  tagline: 'Looking back to the first galaxies',
  stats: [['Launched', 'Dec 25, 2021'], ['Location', 'Sun–Earth L2 point'], ['Distance', '~1.5 million km from Earth'], ['Mirror', '6.5 m, gold-coated'], ['Observes', 'Infrared light'], ['Instrument temp', '≈ −233 °C']],
  about: 'The largest space telescope ever launched. It sits at the L2 point, where Earth always shields it from the Sun, and sees the universe in infrared. Its position here is exaggerated so you can see it.',
  fact: 'Its sunshield is about the size of a tennis court, and has five layers thinner than a human hair.',
};
PLANETS.find((p) => p.id === 'earth').moons.push(ISS, JWST);

export const VOYAGERS = [
  {
    id: 'voyager1', name: 'Voyager 1', kind: 'craft', color: '#ffd27a', radius: 0.22, rTrue: 0.0004, view: 1.2, model: 'voyager',
    t0: dayOf(1977, 9, 5), lon: 256, lat: 35, rate: 3.57, startLon: 190,
    way: [[dayOf(1977, 9, 5), 1], [dayOf(1979, 3, 5), 5.2], [dayOf(1980, 11, 12), 9.5], [dayOf(2012, 8, 25), 121]],
    tagline: 'The farthest human-made object',
    stats: [['Launched', 'Sep 5, 1977'], ['Speed', '17 km/s (61,000 km/h)'], ['Status', 'Interstellar space'], ['Left heliosphere', 'Aug 2012'], ['Visited', 'Jupiter, Saturn'], ['Power', 'Nuclear (RTG)']],
    about: 'Humanity’s most distant spacecraft. After flying past Jupiter and Saturn it crossed into interstellar space in 2012 and is still sending data home. The route shown is schematic.',
    fact: 'Voyager 1 carries a golden record with sounds and pictures of Earth for anyone who might find it.',
  },
  {
    id: 'voyager2', name: 'Voyager 2', kind: 'craft', color: '#ffb36b', radius: 0.22, rTrue: 0.0004, view: 1.2, model: 'voyager',
    t0: dayOf(1977, 8, 20), lon: 292, lat: -48, rate: 3.25, startLon: 215,
    way: [[dayOf(1977, 8, 20), 1], [dayOf(1979, 7, 9), 5.2], [dayOf(1981, 8, 25), 9.5], [dayOf(1986, 1, 24), 19.2], [dayOf(1989, 8, 25), 30.1], [dayOf(2018, 11, 5), 119]],
    tagline: 'The grand tour veteran',
    stats: [['Launched', 'Aug 20, 1977'], ['Speed', '15 km/s (54,000 km/h)'], ['Status', 'Interstellar space'], ['Left heliosphere', 'Nov 2018'], ['Visited', 'Jupiter, Saturn, Uranus, Neptune'], ['Power', 'Nuclear (RTG)']],
    about: 'The only spacecraft ever to visit all four giant planets. It flew past Uranus in 1986 and Neptune in 1989 and later entered interstellar space. The route shown is schematic.',
    fact: 'Voyager 2 launched 16 days before Voyager 1, yet Voyager 1 is faster and farther out.',
  },
  {
    id: 'newhorizons', name: 'New Horizons', kind: 'craft', color: '#8be0c0', radius: 0.22, rTrue: 0.0003, view: 1.2, model: 'voyager',
    t0: dayOf(2006, 1, 19), lon: 292, lat: 3, rate: 3.3, startLon: 215,
    way: [[dayOf(2006, 1, 19), 1], [dayOf(2007, 2, 28), 5.4], [dayOf(2015, 7, 14), 32.9], [dayOf(2019, 1, 1), 43.4]],
    tagline: 'The first look at Pluto',
    stats: [['Launched', 'Jan 19, 2006'], ['Speed', '14 km/s (50,000 km/h)'], ['Pluto flyby', 'Jul 14, 2015'], ['Arrokoth flyby', 'Jan 1, 2019'], ['Status', 'Kuiper belt, extended mission'], ['Power', 'Nuclear (RTG)']],
    about: 'The fastest spacecraft ever launched from Earth. It crossed the solar system in under ten years to give us the first close-ups of Pluto, then explored the Kuiper belt object Arrokoth. The route shown is schematic.',
    fact: 'New Horizons carries a small portion of the ashes of Clyde Tombaugh, who discovered Pluto in 1930.',
  },
];

export const COMETS = [
  {
    id: 'halley', name: 'Halley’s Comet', kind: 'comet', color: '#9fd8ff', radius: 0.14, rTrue: 0.0000075, view: 1.4,
    el: { a: 17.834, e: 0.96714, incl: 162.26, node: 58.42, w: 111.33, tp: dayOf(1986, 2, 9), period: 27510 },
    tagline: 'The famous returner',
    stats: [['Period', '75–76 years'], ['Last perihelion', 'Feb 9, 1986'], ['Next perihelion', 'Jul 28, 2061'], ['Nucleus', '15 × 8 km'], ['Closest to Sun', '0.59 AU'], ['Orbit', 'Retrograde']],
    about: 'The most famous comet. It returns to the inner solar system every 75–76 years, growing a glowing tail that always points away from the Sun, pushed by the solar wind.',
    fact: 'Mark Twain was born two weeks before the 1835 appearance and died the day after the 1910 one, just as he had predicted.',
  },
  {
    id: 'encke', name: 'Comet Encke', kind: 'comet', color: '#b4f0c8', radius: 0.12, rTrue: 0.0000024, view: 1.2,
    el: { a: 2.2147, e: 0.8483, incl: 11.78, node: 334.57, w: 186.54, tp: dayOf(2023, 10, 22), period: 1204.6 },
    tagline: 'The 3.3-year speedster',
    stats: [['Period', '3.3 years'], ['Last perihelion', 'Oct 22, 2023'], ['Next perihelion', 'Early 2027'], ['Nucleus', '~4.8 km'], ['Closest to Sun', '0.34 AU'], ['Meteors', 'Taurids']],
    about: 'A small comet with the shortest orbit of any bright comet: it circles the Sun every 3.3 years. Its dust trail causes the Taurid meteor showers.',
    fact: 'Encke was the second comet ever recognised as returning on a regular orbit, after Halley.',
  },
  {
    id: 'halebopp', name: 'Hale–Bopp', kind: 'comet', color: '#c9e4ff', radius: 0.2, rTrue: 0.00003, view: 1.6,
    el: { a: 186, e: 0.9951, incl: 89.43, node: 282.47, w: 130.59, tp: dayOf(1997, 4, 1), period: 925200 },
    tagline: 'The great comet of 1997',
    stats: [['Period', '~2,533 years'], ['Last perihelion', 'Apr 1, 1997'], ['Next perihelion', 'Around year 4500'], ['Nucleus', '~60 km (huge)'], ['Closest to Sun', '0.91 AU'], ['Farthest', '~370 AU']],
    about: 'One of the brightest and most widely seen comets of the century, visible to the naked eye for a record 18 months. Its nucleus is unusually large, about ten times the size of Halley’s.',
    fact: 'Hale–Bopp was discovered in 1995 when it was still beyond Jupiter, far earlier than most bright comets.',
  },
];

export const REGIONS = [
  {
    id: 'asteroid-belt', name: 'Asteroid Belt', kind: 'region', color: '#b4a898', radius: 1, belt: 'asteroid', view: 120,
    tagline: 'The rocky band between Mars and Jupiter',
    stats: [['Location', '2.2–3.2 AU from the Sun'], ['Large asteroids', '1+ million over 1 km'], ['Total mass', '~4% of the Moon'], ['Largest', 'Ceres (939 km)'], ['Typical spacing', '100,000s of km'], ['Visited by', 'Dawn, Galileo, OSIRIS-REx…']],
    about: 'Millions of rocky leftovers from the birth of the solar system, held back from forming a planet by Jupiter’s gravity. Here the belt is drawn far denser than reality.',
    fact: 'Despite the movies, asteroids are so far apart that spacecraft fly through the belt with almost no risk of collision.',
  },
  {
    id: 'kuiper-belt', name: 'Kuiper Belt', kind: 'region', color: '#8fb0d8', radius: 1, belt: 'kuiper', view: 330,
    tagline: 'The icy ring beyond Neptune',
    stats: [['Location', '30–50 AU from the Sun'], ['Known objects', '100,000s over 100 km'], ['Famous members', 'Pluto, Haumea, Makemake'], ['Made of', 'Ice and rock'], ['Total mass', 'Under 10% of Earth'], ['Visited by', 'New Horizons']],
    about: 'A vast doughnut of frozen leftovers beyond Neptune, home to Pluto and many other dwarf planets. It is also the source of many short-period comets.',
    fact: 'In 2019 New Horizons flew past Arrokoth, a snowman-shaped Kuiper belt object and the most distant world ever explored up close.',
  },
];

export const ROOTS = [SUN, ...PLANETS, ...DWARFS, ...COMETS, ...VOYAGERS, ...REGIONS];
export const DOCK_IDS = [
  'sun', 'mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune', '|',
  'ceres', 'pluto', 'haumea', 'makemake', 'eris', '|',
  'halley', 'encke', 'halebopp', '|', 'iss', 'jwst', 'voyager1', 'voyager2', 'newhorizons', '|', 'asteroid-belt', 'kuiper-belt', '|', 'wormhole',
];

// Milestones for the time machine: date, title, what to focus, optional note
export const EVENTS = [
  { t: dayOf(1957, 10, 4), title: 'Sputnik 1', focus: 'earth', note: 'The first artificial satellite.' },
  { t: dayOf(1969, 7, 20), title: 'Apollo 11 lands', focus: 'moon', note: 'First humans on the Moon.' },
  { t: dayOf(1977, 9, 5), title: 'Voyager 1 launch', focus: 'voyager1', note: 'Voyager 2 left 16 days earlier.' },
  { t: dayOf(1979, 3, 5), title: 'Voyager 1 at Jupiter', focus: 'voyager1' },
  { t: dayOf(1986, 2, 9), title: 'Halley’s Comet returns', focus: 'halley', note: 'Perihelion, with a fully grown tail.' },
  { t: dayOf(1986, 1, 24), title: 'Voyager 2 at Uranus', focus: 'voyager2' },
  { t: dayOf(1989, 8, 25), title: 'Voyager 2 at Neptune', focus: 'voyager2' },
  { t: dayOf(1997, 4, 1), title: 'Hale–Bopp perihelion', focus: 'halebopp' },
  { t: dayOf(1998, 11, 20), title: 'ISS construction begins', focus: 'iss' },
  { t: dayOf(2006, 1, 19), title: 'New Horizons launch', focus: 'newhorizons' },
  { t: dayOf(2012, 8, 25), title: 'Voyager 1 leaves the heliosphere', focus: 'voyager1' },
  { t: dayOf(2015, 7, 14), title: 'New Horizons at Pluto', focus: 'newhorizons' },
  { t: dayOf(2018, 11, 5), title: 'Voyager 2 leaves the heliosphere', focus: 'voyager2' },
  { t: dayOf(2021, 12, 25), title: 'James Webb launch', focus: 'jwst' },
  { t: dayOf(2061, 7, 28), title: 'Halley’s next return', focus: 'halley' },
];
export const KIND_LABEL = { star: 'Star', planet: 'Planet', dwarf: 'Dwarf planet', moon: 'Moon', craft: 'Spacecraft', comet: 'Comet', region: 'Region', portal: 'Wormhole', station: 'Station', gate: 'Gate' };
