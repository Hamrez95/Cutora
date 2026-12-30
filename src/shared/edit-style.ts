import type { Story } from './reel-story';
import { preset } from './story-look';

export const editStyles = {
  natural: {fa:'مستند طبیعی',en:'Natural documentary', pace:'normal', motion:'cut'},
  cinematic: {fa:'سینمایی',en:'Cinematic', pace:'slow', motion:'fade', look:'cool-cinematic'},
  dynamic: {fa:'پرشتاب تبلیغاتی',en:'Dynamic promo', pace:'quick', motion:'cut'},
  warm: {fa:'ولاگ گرم',en:'Warm vlog', pace:'normal', motion:'fade', look:'warm-home'},
} as const;
export type EditStyle = keyof typeof editStyles;

// Style selection never overwrites an independently chosen grade or manual source range.
export function stylePatch(id: EditStyle): Partial<Story> {
  const s = editStyles[id];
  return {pace:s.pace, motion:s.motion};
}
export function suggestedLook(id: EditStyle) {
  const s = editStyles[id];
  return 'look' in s ? preset(s.look) : undefined;
}
export function matchingStyle(story: Story): EditStyle | undefined {
  return (Object.keys(editStyles) as EditStyle[]).find(id => {
    const patch=stylePatch(id);
    return story.pace===patch.pace && story.motion===patch.motion;
  });
}

// Explicit opt-in only: shorten existing ranges to the worker's automatic pace cap.
// Keep start points, audio settings, grade and all other edits unchanged.
export function suggestedRhythm(story: Story): Partial<Story> | undefined {
  const cap = {quick:60, normal:100, slow:150}[story.pace] / 25;
  if (!story.shots.some(s => s.seconds !== undefined && s.seconds > cap)) return;
  return {shots:story.shots.map(s => s.seconds !== undefined && s.seconds > cap ? {...s,seconds:cap} : s)};
}

/** Explicit presentation choice. Keep the user's trim, grade and subtitle text. */
export function stylePresentation(id: EditStyle, story: Story): Partial<Story> {
  const appearance = {natural:'standard', cinematic:'cinema', dynamic:'outline', warm:'box'} as const;
  const patch: Partial<Story> = {};
  if (story.speech) patch.style = appearance[id];
  const look = suggestedLook(id);
  if (look && !story.grade && story.color === 'natural') {
    patch.grade = look;
    patch.color = 'natural';
  }
  return patch;
}
