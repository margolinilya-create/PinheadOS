import { describe, it, expect } from 'vitest';
import { clipRibHatching } from './clipRibs';
import bomberFront from '../seed/flats/bomber-basic-front.svg?raw';
import hoodieFront from '../seed/flats/hoodie-classic-front.svg?raw';
import sweatshirtBack from '../seed/flats/sweatshirt-classic-back.svg?raw';
import sweatshirtFront from '../seed/flats/sweatshirt-classic-front.svg?raw';
import tshirtFront from '../seed/flats/tshirt-regular-front.svg?raw';

const SEED: Record<string, string> = {
  'bomber-basic-front': bomberFront,
  'hoodie-classic-front': hoodieFront,
  'sweatshirt-classic-back': sweatshirtBack,
  'sweatshirt-classic-front': sweatshirtFront,
  'tshirt-regular-front': tshirtFront,
};
const seed = (name: string) => SEED[name];
const parse = (svg: string) => new DOMParser().parseFromString(svg, 'image/svg+xml');
const HATCH = '#868686';

const drawn = (svg: string) => [...parse(svg).querySelectorAll('path')].filter((p) => !p.closest('clipPath'));

function hatchClips(svg: string, stroke = HATCH) {
  return [...parse(svg).querySelectorAll('path')]
    .filter((p) => p.getAttribute('stroke') === stroke && p.getAttribute('fill') === 'none')
    .map((p) => p.getAttribute('clip-path'));
}

function clipD(svg: string, ref: string | null) {
  const id = ref?.match(/^url\(#(.+)\)$/)?.[1];
  return id ? parse(svg).querySelector(`clipPath[id="${id}"] path`)?.getAttribute('d') ?? null : null;
}

describe('clipRibHatching', () => {
  it('свитшот, спина: каждый штрих рибаны обрезан по своей детали — две манжеты, низ, горловина', () => {
    const out = clipRibHatching(seed('sweatshirt-classic-back'));
    const clips = hatchClips(out);
    expect(clips).toHaveLength(181);
    expect(clips.every((c) => c?.startsWith('url(#'))).toBe(true);
    expect(new Set(clips).size).toBe(4);
    expect(parse(out).querySelectorAll('clipPath')).toHaveLength(4);
  });

  it('свитшот, перед: радиальные штрихи воротника режутся по полосе воротника, а не по спинке за горловиной', () => {
    const src = seed('sweatshirt-classic-front');
    const out = clipRibHatching(src);
    const band = drawn(src)[164].getAttribute('d')!.split(/(?=M)/)[0].trim();
    const radial = drawn(out)[200].getAttribute('clip-path');
    expect(clipD(out, radial)).toBe(band);
  });

  it('бомбер, перед: длинные штрихи воротника режутся по половине воротника, а не по полочке, где кончаются', () => {
    const src = seed('bomber-basic-front');
    const out = clipRibHatching(src);
    const halfCollar = drawn(src)[254].getAttribute('d')!.split(/(?=M)/)[0].trim();
    expect(drawn(src)[300].getAttribute('d')).toMatch(/^M /);
    expect(clipD(out, drawn(out)[300].getAttribute('clip-path'))).toBe(halfCollar);
  });

  it('контуры, швы и заливка не меняются', () => {
    const src = seed('sweatshirt-classic-back');
    const others = (svg: string) => [...parse(svg).querySelectorAll('path')]
      .filter((p) => p.getAttribute('stroke') !== HATCH && !p.closest('clipPath'))
      .map((p) => p.outerHTML);
    expect(others(clipRibHatching(src))).toEqual(others(src));
  });

  it('флэт без рибаны возвращается как был', () => {
    const src = seed('tshirt-regular-front');
    expect(clipRibHatching(src)).toBe(src);
  });

  it('повторный вызов ничего не добавляет', () => {
    const once = clipRibHatching(seed('hoodie-classic-front'));
    expect(clipRibHatching(once)).toBe(once);
  });

  it('id обрезок у вида свой: перед и спина в одном PDF не путаются', () => {
    const ids = (svg: string) => [...parse(svg).querySelectorAll('clipPath')].map((c) => c.id);
    const front = ids(clipRibHatching(seed('sweatshirt-classic-front')));
    const back = ids(clipRibHatching(seed('sweatshirt-classic-back')));
    expect(front.filter((id) => back.includes(id))).toEqual([]);
  });
});
