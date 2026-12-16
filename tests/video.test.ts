import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBlankGift } from '../src/gift/encode.ts';
import { renderGlobe } from '../src/globe/render.ts';
import { extractSvg } from '../src/gift/video.ts';

const styles = ['classic', 'pink', 'blue', 'night'] as const;
const worlds = ['cozy-house', 'tree-gifts', 'fairy-clearing'] as const;

for (const style of styles) {
  for (const world of worlds) {
    test(`video SVG is valid standalone XML (${style} / ${world})`, () => {
      const gift = { ...createBlankGift(), style, world };
      const svg = extractSvg(renderGlobe({ gift, size: 'hero', lit: true }));
      const svgTag = svg.match(/<svg\b[^>]*>/)![0];

      // A duplicated attribute makes <img> refuse to load the SVG.
      const attrs = [...svgTag.matchAll(/\s([\w:-]+)=/g)].map((m) => m[1]);
      assert.equal(new Set(attrs).size, attrs.length, `duplicate attribute in ${svgTag}`);
      assert.ok(attrs.includes('xmlns'));
      assert.ok(attrs.includes('width') && attrs.includes('height'));
      assert.ok(svg.includes('.globe-window'), 'lit styles are embedded');
    });
  }
}
