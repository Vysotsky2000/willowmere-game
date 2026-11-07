import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {findArtwork} from '../tools/assets/check-cutouts.mjs';

test('every live or concept artwork file has a location-specific cutout audit record',()=>{
 const directory=new URL('../qa/cutout-audits/',import.meta.url);
 const audits=readdirSync(directory).filter(f=>f.endsWith('.md'));
 assert.ok(audits.length>=21,'each of the ten houses and eleven other locations needs an independent audit');
 const review=audits.map(f=>readFileSync(new URL(f,directory),'utf8')).join('\n');
 const unreviewed=findArtwork().filter(asset=>!review.includes(asset));
 assert.deepEqual(unreviewed,[],`unreviewed art requires scene/cutout classification: ${unreviewed.join(', ')}`);
});
