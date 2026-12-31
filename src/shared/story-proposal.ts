export interface StoryProposal {
  title: string;
  order: number[];
  chapters: string[];
  covers: string[];
}

export function checkedProposal(value: unknown, count: number): StoryProposal {
  const invalid = () => { throw Error('پیشنهاد مدل محلی کامل نیست. دوباره تلاش کن.'); };
  if (!value || typeof value !== 'object' || Array.isArray(value)) return invalid();
  const {title, order, chapters, covers} = value as StoryProposal;
  const label = (v: unknown) => typeof v === 'string' && !!v.trim() && v.length <= 40 &&
    !/[{}<>\\\x00-\x1f\u202a-\u202e\u2066-\u2069]/.test(v);
  if (!label(title) || !Array.isArray(order) || order.length !== count || new Set(order).size !== count ||
      !order.every(n => Number.isInteger(n) && n >= 0 && n < count) ||
      !Array.isArray(chapters) || chapters.length !== 3 || !chapters.every(label) ||
      !Array.isArray(covers) || covers.length !== 3 || !covers.every(label) ||
      new Set(covers.map(v=>v.trim())).size !== 3) return invalid();
  return {title, order, chapters, covers};
}
