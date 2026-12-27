// The list of worlds and their levels.
import { Runoff, RUNOFF_LEVELS } from './runoff.js';
import { Words, WORD_LEVELS } from './readability.js';
export const MODES = {
  runoff: { cls: Runoff, title: 'Runoff', portal: 'Runoff', lang: 'C', color: '#ff6a55', levels: RUNOFF_LEVELS, intro: 'You are the `while (true)` loop. Count ranked ballots, then crown, ring or chop. Every action is a function in your C code.' },
  words: { cls: Words, title: 'Readability', portal: 'Readability', lang: 'Python', color: '#ffb52e', levels: WORD_LEVELS, intro: 'The sentence is the level. Collect letters, jump the spaces, smash `.` `!` `?`, then ride the formula up a tower.' },
};
