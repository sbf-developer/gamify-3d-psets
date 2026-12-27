// The people of the Lantern Isles, what they say, and what there is to do.
// State: S.q holds story flags, S.items what you carry, S.embers the pieces of the flame you have found.
import { AT } from './terrain.js';

const E = (S, k) => S.embers.includes(k);
export const has = (S, id, n = 1) => (S.items[id] || 0) >= n;

// What the one line at the top says. Each entry: title, hint, where.
export function goals(S) {
  const q = S.q,
    out = [];
  const add = (id, title, text, space, x, z, done) => out.push({ id, title, text, space, x, z, done });
  if (!q.met) {
    add(
      'main',
      'The light is out',
      'Follow the path west to the lighthouse and find *Marrow*, the keeper.',
      'isle',
      AT.lighthouse[0] + 9,
      AT.lighthouse[1],
    );
    return out;
  }
  if (S.embers.length === 3 && !q.lit)
    add(
      'main',
      'Bring the flame home',
      'You have all three embers. Take them to *Marrow* at the lighthouse.',
      'isle',
      AT.lighthouse[0] + 9,
      AT.lighthouse[1],
    );
  if (!E(S, 'crypt'))
    add(
      'crypt',
      'The ember in the crypt',
      'East of the village, under the old graveyard. *The dead king keeps it.*',
      'isle',
      AT.crypt[0],
      AT.crypt[1] - 4,
    );
  if (!E(S, 'temple'))
    add(
      'temple',
      'The ember in the deep',
      `A temple sank in the bay south-east of the dock. *Ring its three bells.*${S.items.aircap ? '' : ' You will need a lot of breath.'}`,
      'isle',
      AT.temple[0],
      AT.temple[1],
    );
  if (!E(S, 'dragon'))
    add(
      'dragon',
      "The dragon's ember",
      q.boat
        ? 'Sail south-west from the dock. *She took it for a reason.*'
        : 'It is on the far isle. Captain *Perrin* at the dock has a boat.',
      'isle',
      ...(q.boat ? AT.dragon : [AT.dock[0], AT.dock[1] - 6]),
    );
  if (q.pip === 1)
    add('pip', 'Biscuit is missing', "Pip's dog ran into the forest north of the village.", 'isle', 17, -66);
  if (q.pip === 2) add('pip', 'Take Biscuit home', 'Pip is waiting by the well.', 'isle', 4, 18);
  if (q.fish === 1)
    add(
      'fish',
      'Three fish for Perrin',
      `Catch them from the dock or the pond. You have *${S.items.fish || 0}*.`,
      'isle',
      AT.dock[0],
      AT.dock[1] + 8,
    );
  if (q.gel === 1)
    add(
      'gel',
      'Five slime gel for Tilda',
      `Slimes live in the forest. You have *${S.items.gel || 0}*.`,
      'isle',
      4,
      -44,
    );
  if (q.stone === 1)
    add(
      'stone',
      'Three glow crystals',
      `Tilda can make something that stays warm. The old mine is north-east. You have *${S.items.crystal || 0}*.`,
      'isle',
      AT.cave[0],
      AT.cave[1],
    );
  if (q.queen === 1)
    add(
      'queen',
      'The forgotten king',
      "Show the queen's locket to the king in the crypt.",
      'isle',
      AT.crypt[0],
      AT.crypt[1] - 4,
    );
  if (q.queen === 2)
    add(
      'queen',
      'Tell the queen',
      'He remembers. She is waiting in the castle.',
      'isle',
      AT.castle[0],
      AT.castle[1] - 5,
    );
  return out;
}

// Who stands where. `at` is x, z; h is the way they face.
export const PEOPLE = [
  {
    id: 'marrow',
    name: 'Marrow, the keeper',
    model: 'mage',
    space: 'isle',
    at: [AT.lighthouse[0] + 8, AT.lighthouse[1] + 2.4],
    h: 1.5,
  },
  { id: 'pip', name: 'Pip', model: 'rogue', scale: 0.72, space: 'isle', at: [3.6, 17.5], h: 0.3, idle: 'Unarmed_Idle' },
  { id: 'tilda', name: 'Tilda, the blacksmith', model: 'barbarian', space: 'smithy', at: [0, -5.2], h: 0 },
  { id: 'oda', name: 'Oda, the innkeeper', model: 'rogue_hooded', space: 'inn', at: [-4, -8.6], h: 0, tint: 0x5a2a10 },
  {
    id: 'perrin',
    name: 'Captain Perrin',
    model: 'pirate',
    space: 'isle',
    at: [AT.dock[0] + 1.6, AT.dock[1] + 3],
    h: Math.PI,
  },
  { id: 'king', name: 'The Mushroom King', model: 'mushroom_king', scale: 0.9, space: 'isle', at: [-12, -62], h: 0.4 },
  {
    id: 'queen',
    name: 'The queen',
    model: 'ghost',
    scale: 0.85,
    space: 'isle',
    at: [AT.castle[0], AT.castle[1] - 8],
    h: 0,
    float: 0.5,
  },
  { id: 'guard', name: 'Ser Holt', model: 'knight', space: 'isle', at: [18, 13.4], h: 1.2 },
  {
    id: 'gran',
    name: 'Old Wen',
    model: 'mage',
    scale: 0.9,
    space: 'inn',
    at: [4.35, -1.6],
    h: 1.57,
    idle: 'Sit_Chair_Idle',
    y: 0.05,
  },
];

// Conversations. w.say shows a line, w.ask returns the number of the answer.
export const TALK = {
  async marrow(w, S) {
    const q = S.q,
      me = 'Marrow';
    if (q.lit)
      return w.say(
        me,
        q.told
          ? 'Look at it. You can see it from every window on the isles.'
          : 'It burns better than it ever did under me. Perhaps because more people have held it.',
      );
    if (!q.met) {
      await w.say(me, 'You came up the hill in the dark. Good. Most people only complain that it is dark.');
      await w.say(
        me,
        'This lamp has burned for four hundred years. Now it is out, and the fog comes closer every night.',
      );
      const c = await w.ask(
        me,
        'The flame broke in three. Each piece is an *ember*, and each one is with someone who will not want to give it back.',
        ['Who has them?', 'How does a flame break?'],
      );
      if (c === 1) await w.say(me, 'That is... a long story. Ask me again when you have carried one.');
      await w.say(
        me,
        'One is with the dead king in the *crypt*, east of the village. One lies in the *temple* that sank in the bay. And one is on the far isle, with *Ashmaw*. She is a dragon.',
      );
      await w.say(me, 'Take my lantern. It lights dark places, and old braziers too. Press *4* to hold it.');
      q.met = 1;
      w.give('lantern');
      w.bigText('The Lantern Isles', 'Find the three embers');
      return;
    }
    if (S.embers.length === 3) {
      await w.say(me, 'Three. You really have all three.');
      await w.say(me, 'Then I owe you the truth before you light it. Nobody stole the flame. *I* broke it.');
      await w.say(
        me,
        'The dead king could not sleep for the cold. The temple was sinking with people still inside, and they could not see the way up. And the dragon came to my door one night with an egg that had stopped moving.',
      );
      const c = await w.ask(
        me,
        'They each asked me for a little warmth, and I only had the one fire. So I gave it away, and let everyone think it was taken.',
        ['You did the right thing.', 'You should have told us.'],
      );
      await w.say(
        me,
        c === 0
          ? 'I have hoped someone would say that. I did not think it would take this long.'
          : 'Yes. I should have. People might have helped. You did, and you did not even know.',
      );
      await w.say(me, 'Go on then. You light it. My knees are too old for those stairs.');
      return w.finale();
    }
    const n = S.embers.length;
    const c = await w.ask(
      me,
      n
        ? `You have carried ${n === 1 ? 'one ember' : 'two embers'} now. Warm, is it not?`
        : 'The fog is no friendlier today. How can I help?',
      ['Where should I go next?', n ? 'How did the flame break?' : 'What is this fog?', 'Goodbye.'],
    );
    if (c === 0)
      await w.say(
        me,
        S.embers.includes('crypt')
          ? S.embers.includes('temple')
            ? 'Only Ashmaw is left. Bring her something warm, if you can. It is always better not to fight a mother.'
            : 'The bay, then. Talk to the *Mushroom King* in the forest before you dive. He knows about breathing.'
          : 'Begin with the crypt. Behind the graveyard, down the steps. Take some of Oda’s stew with you.',
      );
    if (c === 1)
      await w.say(
        me,
        n
          ? 'It broke because it was asked to be in three places at once. I will tell you the rest when it is whole.'
          : 'Fog is only sea that has lost its way. The lamp used to tell it where the land was.',
      );
  },
  async pip(w, S) {
    const q = S.q,
      me = 'Pip';
    if (!q.pip) {
      await w.say(me, 'Have you seen a dog? He is small and round and he looks worried all the time.');
      const c = await w.ask(
        me,
        'His name is Biscuit. He ran into the *forest* when the light went out. I am not allowed to go in there.',
        ['I will find him.', 'Not now, Pip.'],
      );
      if (c === 0) {
        q.pip = 1;
        await w.say(
          me,
          'Really? If you find him, you can have my kite. It is the best one. It can carry a whole person, I think.',
        );
      }
      return;
    }
    if (q.pip === 1) return w.say(me, 'North, past the big trees. He likes the clearing with the *flat rock*.');
    if (q.pip === 2) {
      await w.say(me, 'BISCUIT! You are all muddy! You are the worst dog and I missed you so much!');
      await w.say(me, 'Here. A promise is a promise. Jump and hold *Space* and it carries you. Do not tell my mother.');
      q.pip = 3;
      w.give('kite');
      return;
    }
    await w.say(
      me,
      S.q.lit
        ? 'You can see the light from my bed! Biscuit sleeps on my feet again.'
        : 'Jump off the castle wall with the kite. I dare you. No, wait. Do not. But if you do, tell me about it.',
    );
  },
  async tilda(w, S) {
    const q = S.q,
      me = 'Tilda';
    const opts = [],
      go = [];
    const add = (t, f) => {
      opts.push(t);
      go.push(f);
    };
    if (S.dmg < 2)
      add(q.gel ? 'About that slime gel...' : 'Can you sharpen my sword?', async () => {
        if (has(S, 'gel', 5)) {
          w.take('gel', 5);
          await w.say(me, 'Look at that. Disgusting. Perfect. Hold still.');
          w.forge();
          S.dmg = 2;
          q.gel = 2;
          await w.say(
            me,
            'There. It hits *twice as hard* now. Slime in the quench, that is the secret, and if you tell anyone I will deny it.',
          );
        } else {
          q.gel = 1;
          await w.say(
            me,
            'I can do better than sharpen it. Bring me *five slime gel* from the forest. Do not ask. Smith business.',
          );
        }
      });
    if (q.met && !has(S, 'hearthstone') && !S.embers.includes('dragon'))
      add(q.stone ? 'I have been to the mine.' : 'What could keep a dragon warm?', async () => {
        if (has(S, 'crystal', 3)) {
          w.take('crystal', 3);
          await w.say(me, 'Three good ones. Stand back, this part is loud.');
          w.forge();
          q.stone = 2;
          await w.say(me, 'One *hearthstone*. It will be warm when we are all dust. Give it to someone who needs it.');
          w.give('hearthstone');
        } else {
          q.stone = 1;
          await w.say(
            me,
            'Ha! What a question. A *hearthstone* would. Get me *three glow crystals* from the old mine, north-east, and I will make you one. Hit them with your sword.',
          );
        }
      });
    if (S.max < 8)
      add(`Armour, please. (${(S.max - 4) * 30} coins)`, async () => {
        const price = (S.max - 4) * 30;
        if (S.coins < price) return w.say(me, 'You are short. Go and hit something that has coins in it.');
        S.coins -= price;
        S.max++;
        S.hp = S.max;
        w.save();
        w.forge();
        await w.say(me, 'That will take *one more hit* than the last one. Do not test it on purpose.');
      });
    add('Just looking.', () => w.say(me, 'Look all you like. Looking is free.'));
    const c = await w.ask(
      me,
      q.tilda
        ? 'Back again! What do you need?'
        : 'Mind the anvil. I am Tilda. If it is made of metal I can fix it, and if it is not I can hit it until it is.',
      opts,
    );
    q.tilda = 1;
    await go[c]?.();
  },
  async oda(w, S) {
    const me = 'Oda';
    const c = await w.ask(
      me,
      S.q.lit
        ? 'For the one who lit the lamp, stew is half price. Do not tell the others.'
        : 'Come in, you are letting the fog in. What will it be?',
      [
        `Hot stew, to take with me. (${S.q.lit ? 4 : 8} coins)`,
        'A bed until morning.',
        'Heard anything?',
        'Nothing, thank you.',
      ],
    );
    if (c === 0) {
      const price = S.q.lit ? 4 : 8;
      if (S.coins < price) return w.say(me, 'I like you, but I like being paid as well.');
      S.coins -= price;
      w.give('stew');
      await w.say(me, 'Eat it while it is hot. It gives you *three hearts* back.');
    }
    if (c === 1) {
      await w.say(me, 'Up the stairs, second door. No charge for heroes. You are a hero, I hope?');
      await w.sleep();
    }
    if (c === 2)
      await w.say(
        me,
        [
          'They say the *queen* still walks in the ruined castle. Not angry. Just waiting for somebody.',
          'Something in the forest gives good advice. It is a mushroom. I did not say it was sensible advice.',
          'There was a chest up in the castle that my father could never open without waking the guards.',
          'Captain Perrin will lend that boat to anyone who feeds him. He has not caught a fish in a year.',
          'If you hit the pumpkins in the graveyard, coins fall out. I do not know who puts them there.',
        ][(S.rumour = ((S.rumour ?? -1) + 1) % 5)],
      );
  },
  async gran(w) {
    await w.say(
      'Old Wen',
      'My sister was in the temple when it sank. She said a light showed her the way up. A light, at the *bottom* of the sea.',
    );
    await w.say('Old Wen', 'Nobody believed her. There are bubbles down there, she said, big enough to breathe.');
  },
  async guard(w, S) {
    await w.say(
      'Ser Holt',
      S.embers.includes('crypt')
        ? 'It is quiet in there now. I might sleep tonight.'
        : 'The crypt is up this road. I would go with you, but somebody has to stand here. It might as well be me.',
    );
    if (!S.embers.includes('crypt'))
      await w.say('Ser Holt', 'They swing *slowly*. Watch for the red spark over their heads, then dash with *Shift*.');
  },
  async perrin(w, S) {
    const q = S.q,
      me = 'Perrin';
    if (!q.fish) {
      await w.say(me, 'Halt! Who walks on my dock? Oh. You look all right. Do you have any fish?');
      const c = await w.ask(
        me,
        'The fish have stopped coming to me. I am a captain who cannot fish. Bring me *three* and I will lend you the boat, any time you like.',
        ['Do you have a rod?', 'No fish. Sorry.'],
      );
      if (c === 0) {
        q.fish = 1;
        await w.say(
          me,
          'Take mine. Click to cast. When the float goes *under*, click again. Then hold to pull and let go to rest, and keep the white bar on the fish.',
        );
        w.give('rod');
      }
      return;
    }
    if (q.fish === 1) {
      if (!has(S, 'fish', 3))
        return w.say(
          me,
          `Three, I said. You have ${S.items.fish || 'none'}. The water at the end of the dock is good.`,
        );
      w.take('fish', 3);
      await w.say(me, 'Look at them! Beautiful! I could cry. I am crying.');
      await w.say(
        me,
        'The boat is yours when you need her. She is called *Second Try*. Press *E* beside her. The dragon isle is south-west, and the fog hides it, so watch the marker.',
      );
      q.fish = 2;
      q.boat = 1;
      w.save();
      return;
    }
    await w.say(
      me,
      q.lit
        ? 'I can see the harbour from the sea again! I have been out three times today, just to come back.'
        : 'Second Try is ready when you are. Mind the rocks. She minds them less than I do.',
    );
  },
  async king(w, S) {
    const q = S.q,
      me = 'The Mushroom King';
    if (!q.king) {
      await w.say(me, 'WELCOME. YOU ARE STANDING ON MY COUSIN. NO, DO NOT MOVE, HE LIKES IT.');
      const c = await w.ask(
        me,
        'ANSWER ME ONE QUESTION AND I GIVE YOU A GIFT. WHAT GETS BIGGER, THE MORE YOU TAKE AWAY?',
        ['A debt.', 'A hole.', 'The fog.'],
      );
      if (c !== 1) return w.say(me, 'HMM. NO. BUT I LIKE HOW SURE YOU LOOKED. TRY AGAIN.');
      q.king = 1;
      await w.say(me, 'A HOLE! YES! I HAVE ASKED THAT FOR NINETY YEARS AND THE DEER NEVER KNOW.');
      await w.say(
        me,
        'THIS IS A *LUNGCAP*. PUT IT ON YOUR FACE. IT WILL BREATHE FOR YOU UNDER THE WATER. IT IS A LITTLE BIT ALIVE. BE POLITE.',
      );
      w.give('aircap');
      return;
    }
    await w.say(me, 'THE LUNGCAP SAYS YOU ARE NICE. IT SAYS YOU BREATHE TOO FAST.');
  },
  async queen(w, S) {
    const q = S.q,
      me = 'The queen';
    if (!q.queen) {
      await w.say(me, 'You can see me? How kind. People usually look through.');
      await w.say(
        me,
        'My husband went to sleep before I did. I can hear him at night, under the hill. He has forgotten his name, and he has forgotten me.',
      );
      const c = await w.ask(me, 'Would you show him this? He gave it to me when we were very young.', [
        'I will take it to him.',
        'I am sorry. Not now.',
      ]);
      if (c === 0) {
        q.queen = S.q.kingdead ? 3 : 1;
        w.give('locket');
        await w.say(
          me,
          S.q.kingdead
            ? 'Oh. He is already quiet, is he? Then keep it, and think of us now and then.'
            : 'Hold it up where he can see it. He was never good at listening, but he always looked.',
        );
      }
      return;
    }
    if (q.queen === 1)
      return w.say(me, 'He is under the graveyard, in the last room. Please do not hurt him, if there is another way.');
    if (q.queen === 2) {
      await w.say(me, 'He said my name. I heard it from here.');
      await w.say(me, 'Thank you. We have a lot to talk about, and now we have the time.');
      q.queen = 3;
      S.max++;
      S.hp = S.max;
      w.save();
      w.bigText('One more heart', 'The queen gave you something of hers');
      return;
    }
    await w.say(me, 'The evenings are lovely from this wall. I had forgotten that too.');
  },
};
