// The list of worlds and their levels.
import { Runoff, RUNOFF_LEVELS } from './runoff.js';
import { Words, WORD_LEVELS } from './readability.js';
import { Movies, MOVIE_LEVELS } from './movies.js';
import { Stage, STAGE_LEVELS } from './stage.js';
import { World, WORLD_LEVELS } from './world/world.js';
export const MODES = {
  runoff: {
    cls: Runoff,
    title: 'Runoff',
    portal: 'Runoff',
    lang: 'C',
    color: '#ff6a55',
    levels: RUNOFF_LEVELS,
    stage: () => 0,
    intro:
      'You are the `while (true)` loop. Count ranked ballots, then crown, ring or chop. Every action is a function in your C code.',
  },
  words: {
    cls: Words,
    title: 'Readability',
    portal: 'Readability',
    lang: 'Python',
    color: '#ffb52e',
    levels: WORD_LEVELS,
    stage: () => 1,
    intro:
      'The sentence is the level. Collect letters, jump the spaces, smash `.` `!` `?`, then ride the formula up a tower. Press V for the side view.',
  },
  movies: {
    cls: Movies,
    title: 'Movies',
    portal: 'Movies',
    lang: 'SQL',
    color: '#a56bff',
    levels: MOVIE_LEVELS,
    stage: () => 2,
    intro:
      'Tables are rooms and ids are keys. Keep the rows that match, carry their ids across the bridges, and project the result. All 13 of your queries are here, with real rows from the database.',
  },
  stage: {
    cls: Stage,
    title: 'The exam hall',
    portal: 'Exam hall',
    lang: 'Out loud',
    color: '#35c99a',
    levels: STAGE_LEVELS,
    intro:
      'Explain your code to the examiner, out loud. Every key idea you explain breaks one of his crystals, and he answers when something is missing. No microphone? Then you check yourself against a model answer.',
  },
  isles: {
    cls: World,
    title: 'The Lantern Isles',
    portal: 'The Lantern Isles',
    lang: 'No code, just a break',
    color: '#4aa8ff',
    levels: WORLD_LEVELS,
    open: true,
    intro: '',
  },
};
