/* ──────────────────────────────────────────────────────────────
   The Cat Cafe · customers.js
   The five visitors: who they are, what they need, what they say,
   and how they are drawn. Plain data, no logic, so it is easy to edit.

   NEEDS (read later by the matching engine)
   Each need is one TheCatAPI rating (all 1–5) plus what this visitor wants:
     trait        the breed field, e.g. 'shedding_level'
     target       the ideal rating, 1–5
     weight       how much it matters: 1 nice to have · 2 important · 3 essential
     dealBreaker  true when a cat that misses this badly should never score well
   'hypoallergenic' is left out on purpose: it is 0 for almost every breed.

   DIALOGUE
     intro     narration as they walk in
     greet     2 versions, one is picked at random each visit
     opening   what they say first (exchange 1)
     ask       two questions the player can ask (exchange 2); both
               answers cover the same needs in different words
     outro     their last line before the cats come out
   A line's `note` is jotted on the player's notepad so the needs can be
   recalled while choosing. Notes are hints in plain words, never numbers.

   LOOK
   Colours and a few style keys that sketch.js turns into a portrait.
   ────────────────────────────────────────────────────────────── */

// What each rating means in plain words (for notes, result screens and the radar chart).
const TRAITS = {
  affection_level:   { label: 'Affection',       low: 'keeps to themselves', high: 'loves a cuddle' },
  energy_level:      { label: 'Energy',          low: 'calm and slow',       high: 'always on the go' },
  child_friendly:    { label: 'Good with kids',  low: 'prefers grown-ups',   high: 'great with kids' },
  dog_friendly:      { label: 'Good with dogs',  low: 'wary of dogs',        high: 'friends with dogs' },
  shedding_level:    { label: 'Shedding',        low: 'barely sheds',        high: 'fur everywhere' },
  vocalisation:      { label: 'Chattiness',      low: 'very quiet',          high: 'talks all day' },
  social_needs:      { label: 'Needs company',   low: 'independent',         high: 'hates being alone' },
  stranger_friendly: { label: 'Good with guests', low: 'shy with strangers', high: 'greets everyone' },
  intelligence:      { label: 'Cleverness',      low: 'simple soul',         high: 'very clever' },
  grooming:          { label: 'Grooming',        low: 'easy to groom',       high: 'needs daily brushing' }
};

const CUSTOMERS = [
  {
    id: 'emma',
    name: 'Emma',
    age: 67,
    blurb: 'Lives in a big old house on the hill with six cats. Hosts a salon every Sunday.',
    needs: [
      { trait: 'shedding_level',    target: 1, weight: 3, dealBreaker: true },
      { trait: 'energy_level',      target: 2, weight: 2 },
      { trait: 'stranger_friendly', target: 5, weight: 2 },
      { trait: 'intelligence',      target: 5, weight: 1 }
    ],
    temperament: ['Calm', 'Intelligent', 'Gentle'],
    intro: 'The bell jingles. A woman in a plum coat and a string of pearls sweeps in and takes in the whole room at once.',
    greet: [
      { text: 'Good morning, darling! Emma. I’m ready to adopt my seventh child.' },
      { text: 'Hello, hello! Emma. Six cats at home, and room on the chaise for one more.' }
    ],
    opening: [
      { text: 'I want a cat with presence. Sleek, clever, the sort you notice from across a room.', note: 'Sleek and clever, has presence' },
      { text: 'And I simply won’t have fur all over my velvet.', note: 'No fur on the velvet, please' }
    ],
    ask: [
      {
        label: 'What’s a usual day like at your house?',
        reply: [
          { text: 'Quiet, mostly. Tea at four, a good book. My new one should glide, never gallop.', note: 'Glides, never gallops' },
          { text: 'Except Sundays. I host thirty guests, and the cat should greet every one like an old friend.', note: 'Greets 30 guests every Sunday' }
        ]
      },
      {
        label: 'What did you love about your other cats?',
        reply: [
          { text: 'Their poise, darling. My Duchess never once ran when she could stroll.', note: 'Poised, strolls, never runs' },
          { text: 'And she adored my Sunday salons. A room full of strangers, and she held court with all of them.', note: 'Holds court with strangers' }
        ]
      }
    ],
    outro: 'Now. Show me who’s been waiting for me.',
    look: {
      skin: '#F4D5C2', hair: '#ECE6E1', brow: '#A8978E', hairStyle: 'bun',
      top: '#9E6B8F', topDeep: '#875A7A', legs: '#7A5A72', shoes: '#C98F6B',
      extras: ['pearls', 'brooch'], height: 1
    }
  },

  {
    id: 'yue',
    name: 'Yue',
    age: 15,
    blurb: 'Adopting her very first cat. Lives with her parents and her little brother Leo.',
    needs: [
      { trait: 'affection_level', target: 5, weight: 3 },
      { trait: 'child_friendly',  target: 5, weight: 3, dealBreaker: true },
      { trait: 'grooming',        target: 1, weight: 2 }
    ],
    temperament: ['Affectionate', 'Gentle', 'Sweet'],
    intro: 'A young girl in a mint hoodie hovers at the door, checks a folded list, and steps inside.',
    greet: [
      { text: 'Hi! Um, I’m Yue. This is going to be my first cat ever, so I made a list.' },
      { text: 'Hi, I’m Yue! I have wanted a cat since I was five. My parents finally said yes!' }
    ],
    opening: [
      { text: 'Most of all I want one that is really cuddly. Like, falls asleep on me while I do homework.', note: 'Naps on her during homework' }
    ],
    ask: [
      {
        label: 'Who else lives at home?',
        reply: [
          { text: 'My mom, my dad and my little brother Leo. He’s six. He’s gentle, but loud, and he hugs everything.', note: 'Leo, 6, hugs everything' },
          { text: 'My parents said I do all the care myself, brushing too. And I have exams in spring, so…', note: 'Does the brushing herself, busy with exams' }
        ]
      },
      {
        label: 'What’s on your list?',
        reply: [
          { text: 'Number one: okay with kids. My brother Leo is six and loves to hold and hug everything.', note: 'Must be fine with kids (Leo, 6)' },
          { text: 'Number two: easy to look after. I promised my parents that I’m going to be responsible for taking care of my cat, brushing too.', note: 'Easy to brush and care for' }
        ]
      }
    ],
    outro: 'Okay. I’m ready. I think. Who’s here?',
    look: {
      skin: '#F2D0AE', hair: '#2F2622', hairStyle: 'bangs',
      top: '#A9D3C4', topDeep: '#8DBFAE', legs: '#7E97B8', shoes: '#FFF4E2',
      extras: ['backpack'], height: 0.9
    }
  },

  {
    id: 'gabriel',
    name: 'Gabriel',
    age: 34,
    blurb: 'A birthday surprise for his niece Sofi, turning eight. Her family has an old beagle.',
    needs: [
      { trait: 'energy_level',   target: 5, weight: 3 },
      { trait: 'child_friendly', target: 5, weight: 3, dealBreaker: true },
      { trait: 'dog_friendly',   target: 5, weight: 2, dealBreaker: true }
    ],
    temperament: ['Playful', 'Active', 'Social'],
    intro: 'A man in a mustard cardigan backs through the door, holding an empty cat carrier with a big red bow on top.',
    greet: [
      { text: 'Hey there! Gabriel. This is a surprise for my niece Sofi. She turns eight on Saturday.' },
      { text: 'Hi! I’m Gabriel. My niece Sofi has asked for a cat every birthday since she could talk. This year, Tío delivers.' }
    ],
    opening: [
      { text: 'She wants a cat that plays. Chases string, pounces on everything, never gets bored.', note: 'Plays all day, never bored' }
    ],
    ask: [
      {
        label: 'Did you check with her parents?',
        reply: [
          { text: 'Of course! My sister said yes, as long as it’s gentle with kids. Sofi is sweet, but she’s eight.', note: 'Gentle with an 8-year-old' },
          { text: 'Oh, and Pancho has to approve. He’s their beagle. Very old, very nosy.', note: 'Pancho the beagle lives there' }
        ]
      },
      {
        label: 'What’s Sofi’s house like?',
        reply: [
          { text: 'Loud! Cousins, friends, half the street. The cat needs to be safe around all those kids.', note: 'Kids everywhere, must be safe' },
          { text: 'And there’s Pancho, the old beagle. He sniffs everybody. He means well.', note: 'Old beagle who sniffs everyone' }
        ]
      }
    ],
    outro: 'So, who wants to be the best birthday present ever?',
    look: {
      skin: '#C8936B', hair: '#3A2A22', hairStyle: 'wavy',
      top: '#E9B44C', topDeep: '#D29E3C', inner: '#FFF4E2', legs: '#8A6A55', shoes: '#6B4A3E',
      extras: ['stubble', 'carrier'], height: 1
    }
  },

  {
    id: 'priya',
    name: 'Priya',
    age: 22,
    blurb: 'A grad student whose British Shorthair, Professor, gets lonely while she is at the lab.',
    needs: [
      { trait: 'social_needs',    target: 5, weight: 3, dealBreaker: true },
      { trait: 'energy_level',    target: 3, weight: 2 },
      { trait: 'affection_level', target: 4, weight: 1 }
    ],
    temperament: ['Social', 'Easy Going', 'Affectionate'],
    intro: 'A young woman with a long braid and a cat-print tote bag comes in, already smiling at the empty cat beds.',
    greet: [
      { text: 'Hi! I’m Priya. I already have a cat, Professor. He’s a British Shorthair.' },
      { text: 'Hey! Priya. Honestly, I’m here on behalf of my cat. His name is Professor.' }
    ],
    opening: [
      { text: 'I’m at the lab most days and he gets lonely. I’d love a friend for him who actually wants company.', note: 'A friend for Professor, loves company' }
    ],
    ask: [
      {
        label: 'How does Professor spend his day?',
        reply: [
          { text: 'Napping, mostly. He’s eleven. A cat that bounces off the walls would drive him up them.', note: 'Professor is 11, no wall-bouncing' },
          { text: 'Some play is good though. And Professor won’t cuddle, so I’d love one who does.', note: 'Some play, likes cuddles' }
        ]
      },
      {
        label: 'What would the perfect pair look like?',
        reply: [
          { text: 'Two cats curled up in the same sunny spot. A bit of play, but nothing wild. Professor is eleven.', note: 'A bit of play, nothing wild' },
          { text: 'And maybe one who sits in my lap? Professor thinks laps are beneath him.', note: 'Would sit in her lap' }
        ]
      }
    ],
    outro: 'Okay, who’s going to be Professor’s new best friend?',
    look: {
      skin: '#B47A55', hair: '#2A1D19', hairStyle: 'braid',
      top: '#D9825B', topDeep: '#C26F4A', legs: '#5E6B7A', shoes: '#FFF4E2',
      extras: ['hoops', 'tote'], height: 0.96
    }
  },

  {
    id: 'mo',
    name: 'Mo',
    age: 40,
    blurb: 'A sound engineer who records audiobooks at home and mixes live shows some weekends.',
    needs: [
      { trait: 'vocalisation', target: 1, weight: 3, dealBreaker: true },
      { trait: 'social_needs', target: 2, weight: 2 },
      { trait: 'energy_level', target: 2, weight: 1 }
    ],
    temperament: ['Calm', 'Independent', 'Quiet'],
    intro: 'A tall man in glasses eases the door shut, catching the bell so it doesn’t ring twice.',
    greet: [
      { text: 'Hey. I’m Mo. I record audiobooks in my apartment.' },
      { text: 'Hi there, I’m Mo. I run a little recording studio out of my spare room.' }
    ],
    opening: [
      { text: 'So I need a quiet cat. Seriously quiet. The mic picks up everything.', note: 'Quiet! The mic hears everything' },
      { text: 'And calm. No zoomies through the booth at 3am.', note: 'Calm, no 3am zoomies' }
    ],
    ask: [
      {
        label: 'Are you home a lot?',
        reply: [
          { text: 'Weekdays, yes. Some weekends I’m out mixing live shows and a neighbour checks in.', note: 'Away some weekends' },
          { text: 'So, someone independent. Happy in their own company.', note: 'Independent, fine on their own' }
        ]
      },
      {
        label: 'What would your perfect cat be like?',
        reply: [
          { text: 'Picture it: I’m editing late, and a cat is just sitting on the windowsill. Not asking for anything.', note: 'Windowsill cat, asks for nothing' },
          { text: 'It can’t need me every minute, either. Some weekends I’m away at live shows.', note: 'Away some weekends' }
        ]
      }
    ],
    outro: 'So. Who’s the quietest one back there?',
    look: {
      skin: '#7B4F37', hair: '#221814', hairStyle: 'crop',
      top: '#7E9AA8', topDeep: '#6A8694', legs: '#4E4744', shoes: '#C98F6B',
      extras: ['beard', 'tshirt', 'glasses'], height: 1.04
    }
  }
];

const CUSTOMERS_BY_ID = Object.fromEntries(CUSTOMERS.map(c => [c.id, c]));

// The narration for frame 1, after the sign flips. `cue` asks audio.js for a sound.
const OPENING_LINES = [
  { text: 'You flip the sign to OPEN. Warm light spills across the floor.' },
  { text: 'Somewhere in the back room a cat is purring, loud enough to hear from here.', cue: 'purr' },
  { text: 'Bowls full, litter box fresh. Time for your first visitor.' }
];
