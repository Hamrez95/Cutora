import type { Story } from './reel-story';
import { preset } from './story-look';

export const editStyles = {
  natural: {fa:'مستند طبیعی',en:'Natural documentary', pace:'normal', motion:'cut'},
  cinematic: {fa:'سینمایی',en:'Cinematic', pace:'slow', motion:'fade', look:'cool-cinematic'},
  dynamic: {fa:'پرشتاب تبلیغاتی',en:'Dynamic promo', pace:'quick', motion:'cut'},
  warm: {fa:'ولاگ گرم',en:'Warm vlog', pace:'normal', motion:'fade', look:'warm-home'},
} as const;
export type EditStyle = keyof typeof editStyles;

// Only presentation defaults change; source ranges, captions, audio and overlays stay intact.
export function stylePatch(id: EditStyle): Partial<Story> {
  const s = editStyles[id];
  return {pace:s.pace, motion:s.motion, color:'natural', grade:'look' in s ? preset(s.look) : undefined};
}
export function matchingStyle(story: Story): EditStyle | undefined {
  return (Object.keys(editStyles) as EditStyle[]).find(id => {
    const patch=stylePatch(id);
    return story.pace===patch.pace && story.motion===patch.motion && story.color===patch.color &&
      (story.grade?.look??undefined)===(patch.grade?.look??undefined);
  });
}
