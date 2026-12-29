import catalog from '../../scripts/dev/footage_quality_presets.json';

export const looks = catalog;
export type Look = keyof typeof looks;
export type Grade = {
  look: Look;
  exposure: number;
  temperature: number | null;
  denoise: boolean;
  sharpen: boolean;
  deflicker: boolean;
  assumeSDR: boolean;
};

export function preset(look: Look): Grade {
  const item = looks[look];
  return {look, exposure:item.exposure, temperature:'temperature' in item ? item.temperature : null,
    denoise:'denoise' in item, sharpen:'sharpen' in item, deflicker:false, assumeSDR:false};
}

export function checkedGrade(value: Grade | undefined): Grade | undefined {
  if (value === undefined) return;
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      typeof value.look !== 'string' || !Object.hasOwn(looks, value.look) ||
      Object.keys(value).some(k => !Object.hasOwn(preset(value.look), k)) ||
      !Number.isFinite(value.exposure) || Math.abs(value.exposure) > 0.7 ||
      (value.temperature !== null && (!Number.isInteger(value.temperature) ||
       value.temperature < 4500 || value.temperature > 8500)) ||
      ![value.denoise,value.sharpen,value.deflicker,value.assumeSDR].every(x => typeof x === 'boolean'))
    throw Error('تنظیمات رنگ معتبر نیست.');
  return {...value};
}
