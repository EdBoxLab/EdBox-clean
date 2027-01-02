const SMALL = new Set('a an and are about be but can cost did do does for get give how i in is it just make many me my of on or please s so some t tell that the them they this to us was we what when which who why will with would you your'.split(' '));
const ONWARD = /^(ok|okay|yes|yeah|yep|sure|next|go on|continue|carry on|more|and then)\b/i;
const UNSURE = /\b(don.?t know|dunno|idk|not sure|no idea|hint|help)\b/i;

const stem = (word: string) => word.length > 4 ? word.replace(/(ing|ies|es|ed|s)$/, '') : word.replace(/s$/, '');
const toWords = (text: string) => new Set((text.toLowerCase().replace(/[’']/g, ' ').match(/[a-z0-9]+/g) ?? []).filter((word) => !SMALL.has(word)).map(stem));

export const isOnward = (text: string) => ONWARD.test(text.trim());
export const isUnsure = (text: string) => UNSURE.test(text);

export const findClosest = (typed: string, options: string[]) => {
  const exact = options.find((option) => option.toLowerCase() === typed.trim().toLowerCase());
  if (exact) return exact;
  const words = toWords(typed);
  const scores = options.map((option) => [...toWords(option)].filter((word) => words.has(word)).length);
  const best = Math.max(0, ...scores);
  const isClear = scores.filter((score) => score === best).length === 1;
  return best > 0 && isClear && best / words.size >= 0.5 ? options[scores.indexOf(best)] : undefined;
};
