// The three "Origins" journeys. Pure data (no imports) so the narration recorder can read it too.
// Each chapter is spoken as: "<name>. <tagline>. <about>" (see narrationText in audio.js), about 25 to 30 seconds.
// Scripture is paraphrased and attributed ("the book of Genesis says", "the Quran says"); science is described as what scientists estimate.

export const JOURNEYS = {
  science: {
    id: 'science', name: 'Science', title: 'The scientific story', color: '#7aa7ff',
    blurb: 'From the Big Bang to us, as scientists have pieced it together. Eight chapters, about four minutes.',
    chapters: [
      { id: 'o-sci-1', short: '13.8 bn yrs', scene: 'bigbang', name: 'The Big Bang', tagline: '13.8 billion years ago', ref: 'Cosmology',
        about: 'Scientists estimate that everything we can see began about thirteen point eight billion years ago, in an event called the Big Bang. Space itself began to stretch, hot and dense, and it has been expanding ever since. Within minutes, the nuclei of the first atoms were forming.', fact: '' },
      { id: 'o-sci-2', short: '13.6 bn', scene: 'firststars', name: 'The first stars', tagline: 'About two hundred million years later', ref: 'Cosmic dawn',
        about: 'For a long time the universe was dark. Then gravity pulled clouds of hydrogen together, and the first stars switched on. They gathered into galaxies, linked by great threads of gas. When those stars died, they scattered carbon, oxygen and iron, the ingredients of planets, and of us.', fact: '' },
      { id: 'o-sci-3', short: '4.6 bn', scene: 'solarbirth', name: 'Our solar system forms', tagline: '4.6 billion years ago', ref: 'Planet formation',
        about: 'About four point six billion years ago, a cloud of gas and dust in our galaxy collapsed. At its center, the Sun ignited. Around it, a spinning disc of rock and ice clumped together into planets, as small pieces collided and stuck, over millions of years.', fact: '' },
      { id: 'o-sci-4', short: '4.5 bn', scene: 'moltenearth', name: 'A molten young Earth', tagline: '4.5 billion years ago', ref: 'The Moon-forming impact',
        about: 'The young Earth was a ball of molten rock. Soon after it formed, scientists think a planet about the size of Mars crashed into it. The debris gathered into a ring, and then into the Moon. That impact may also have shaped Earth’s tilt, and its seasons.', fact: '' },
      { id: 'o-sci-5', short: '3.8 bn', scene: 'oceanlife', name: 'Oceans and the first life', tagline: 'About three point eight billion years ago', ref: 'Origin of life',
        about: 'As Earth cooled, water vapour rained down and filled the first oceans. Somewhere in that water, perhaps near hot vents on the sea floor, life began. The oldest evidence we have is of tiny single cells, about three and a half billion years old, simple, but the start of everything alive.', fact: '' },
      { id: 'o-sci-6', short: '540 m', scene: 'cambrian', name: 'Oxygen and the explosion of life', tagline: 'Two point four billion to five hundred and forty million years ago', ref: 'Great Oxidation, Cambrian explosion',
        about: 'Tiny ocean organisms began making oxygen from sunlight, slowly changing the air. Much later, about five hundred and forty million years ago, life exploded in variety: creatures with shells, eyes and spines filled the seas. Plants and animals would soon move onto the land.', fact: '' },
      { id: 'o-sci-7', short: '66 m', scene: 'asteroid', name: 'Dinosaurs and the asteroid', tagline: 'Two hundred and thirty to sixty six million years ago', ref: 'Mesozoic era',
        about: 'For about one hundred and sixty million years, dinosaurs ruled the land. Then, sixty six million years ago, an asteroid about ten kilometres wide struck what is now Mexico. Dust darkened the sky, and most species vanished, opening the way for mammals, and for us.', fact: '' },
      { id: 'o-sci-8', short: '300 k', scene: 'humans', name: 'Humans appear', tagline: 'About three hundred thousand years ago', ref: 'Homo sapiens',
        about: 'Our species, Homo sapiens, appeared in Africa around three hundred thousand years ago. We learned fire, language and art, farming, and writing. In a blink of cosmic time, we built cities whose lights now glow across the night side of our home planet.', fact: '' },
    ],
  },

  genesis: {
    id: 'genesis', name: 'Genesis', title: 'The book of Genesis', color: '#ffc46b',
    blurb: 'The creation account in the book of Genesis: the seven days, Adam and Eve, and the Garden of Eden. Eleven chapters.',
    chapters: [
      { id: 'o-gen-1', scene: 'deepwaters', name: 'In the beginning', tagline: 'The book of Genesis, chapter one', ref: 'Genesis 1:1-2',
        about: 'In the beginning, the book of Genesis says, God created the heavens and the earth. The earth was without form and empty, darkness was over the deep, and the Spirit of God was moving over the face of the waters.', fact: '' },
      { id: 'o-gen-2', scene: 'lightday', name: 'The first day', tagline: 'Genesis, chapter one', ref: 'Genesis 1:3-5',
        about: 'And God said, let there be light, and there was light. God saw that the light was good, and he separated the light from the darkness. He called the light day, and the darkness night. There was evening, and there was morning, the first day.', fact: '' },
      { id: 'o-gen-3', scene: 'skyday', name: 'The second day', tagline: 'Genesis, chapter one', ref: 'Genesis 1:6-8',
        about: 'On the second day, God made an expanse between the waters, to divide the waters above from the waters below. He called the expanse heaven. There was evening, and there was morning, the second day.', fact: '' },
      { id: 'o-gen-4', scene: 'landday', name: 'The third day', tagline: 'Genesis, chapter one', ref: 'Genesis 1:9-13',
        about: 'On the third day, God gathered the waters, and dry land appeared. He called the land earth, and the waters seas. Then the earth brought forth grass, plants with seed, and trees with fruit, each after its kind. God saw that it was good.', fact: '' },
      { id: 'o-gen-5', scene: 'lightsday', name: 'The fourth day', tagline: 'Genesis, chapter one', ref: 'Genesis 1:14-19',
        about: 'On the fourth day, God set lights in the sky: the greater light to rule the day, the lesser light to rule the night, and the stars. They were to mark the seasons, the days, and the years. God saw that it was good.', fact: '' },
      { id: 'o-gen-6', scene: 'horizon', name: 'The fifth day', tagline: 'Genesis, chapter one', ref: 'Genesis 1:20-23',
        about: 'On the fifth day, God filled the waters with living creatures, and the sky with birds, and blessed them: be fruitful, and fill the seas and the earth. There was evening, and there was morning, the fifth day.', fact: '' },
      { id: 'o-gen-7', scene: 'animalsday', name: 'The animals of the land', tagline: 'Genesis, chapter one', ref: 'Genesis 1:24-28',
        about: 'On the sixth day, God said, let the earth bring forth living creatures: livestock, creeping things, and wild animals, each after its kind. The land filled with life, and God saw that it was good. Then God said, let us make humankind in our image, to care for all of it.', fact: '' },
      { id: 'o-gen-9', scene: 'dustman', name: 'Man from the dust', tagline: 'Genesis, chapter two', ref: 'Genesis 2:7',
        about: 'Then the Lord God formed man from the dust of the ground, and breathed into his nostrils the breath of life, and the man became a living being. Genesis calls him Adam, a word close to the Hebrew for earth. In this account, he is made of the ground, and given life by the breath of God.', fact: '' },
      { id: 'o-gen-10', scene: 'garden', name: 'The Garden of Eden', tagline: 'Genesis, chapter two', ref: 'Genesis 2:8-17',
        about: 'God planted a garden in Eden, in the east, and put the man there to work it and take care of it. Out of the ground grew every tree that was pleasing to the eye and good for food. A river flowed out of Eden to water the garden. In the middle stood the tree of life, and the tree of the knowledge of good and evil.', fact: '' },
      { id: 'o-gen-11', scene: 'eve', name: 'A companion', tagline: 'Genesis, chapter two', ref: 'Genesis 2:18-25',
        about: 'Then God said, it is not good for the man to be alone. The man gave names to the animals, but none was a suitable companion. So God caused a deep sleep to fall on him, took one of his ribs, and made a woman. The man said, this is bone of my bones. Genesis later names her Eve.', fact: '' },
      { id: 'o-gen-8', scene: 'rest', name: 'The seventh day', tagline: 'Genesis, chapter two', ref: 'Genesis 2:1-3',
        about: 'By the seventh day, the heavens and the earth were finished, and God rested from his work. He blessed the seventh day and made it holy. For many people, this story is the root of the weekly day of rest.', fact: '' },
    ],
  },

  quran: {
    id: 'quran', name: 'The Quran', title: 'The Quran: the heavens, the earth and Adam', color: '#5fd6b0',
    blurb: 'The creation of the heavens and the earth, and the story of Adam, as told in the Quran. Seven chapters.',
    chapters: [
      { id: 'o-qur-1', scene: 'splitcosmos', name: 'The heavens and the earth', tagline: 'From the Quran', ref: 'Quran 7:54, 21:30',
        about: 'The Quran says that God created the heavens and the earth in six periods. It also speaks of a time when the heavens and the earth were joined together as one, and then were split apart. The order and balance of everything, it teaches, are signs of the Creator’s wisdom.', fact: '' },
      { id: 'o-qur-2', scene: 'smoke7', name: 'Smoke and the seven heavens', tagline: 'From the Quran', ref: 'Quran 41:11-12, 21:32-33',
        about: 'The Quran describes the heaven as smoke, before God shaped it into seven heavens and gave each its command. It says the sky above is a protected ceiling, and that the sun and the moon move along their courses, each in its own orbit.', fact: '' },
      { id: 'o-qur-3', scene: 'earthready', name: 'The earth made ready', tagline: 'From the Quran', ref: 'Quran 79:30-33, 78:6-7, 21:30',
        about: 'The Quran says that God spread out the earth, and made mountains firm like pegs. He sent down water from the sky, and brought out from it springs, pastures and gardens, as provision for people and for their animals. Life, it teaches, comes from water.', fact: '' },
      { id: 'o-qur-4', scene: 'clay', name: 'Adam from clay', tagline: 'From the Quran', ref: 'Quran 15:26-29',
        about: 'The Quran says that God created the first human, Adam, from clay, shaped from dark mud. When God had fashioned him, he breathed into him of his spirit. In this account, the human being is made of the earth, and lifted up by a gift from God.', fact: '' },
      { id: 'o-qur-5', scene: 'angels', name: 'The angels bow', tagline: 'From the Quran', ref: 'Quran 2:30-34',
        about: 'God told the angels that he would place a successor on the earth, and taught Adam the names of all things. The angels bowed down to Adam, by God’s command. Only Iblis refused, out of pride. The Quran presents this as a lesson about humility.', fact: '' },
      { id: 'o-qur-6', scene: 'gardenq', name: 'The Garden', tagline: 'From the Quran', ref: 'Quran 2:35, 7:19-22',
        about: 'God placed Adam and his wife in the Garden, and told them they could eat freely from it, but not to approach one tree. They lived there in peace, with rivers and shade. The Quran says that Satan whispered to them, and they ate from the tree.', fact: '' },
      { id: 'o-qur-7', scene: 'descent', name: 'Forgiveness and the earth', tagline: 'From the Quran', ref: 'Quran 2:36-37',
        about: 'Adam and his wife felt regret and asked for forgiveness. Adam received words from his Lord, and God accepted his repentance, for he is the Forgiving and Merciful. They were sent down to earth, where, in the Quran’s account, humanity began with mercy.', fact: '' },
    ],
  },
};

export const ORIGIN_CHAPTERS = Object.values(JOURNEYS).flatMap((j) => j.chapters);
