import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const directory=new URL('../assets/music/',import.meta.url);
const sources=JSON.parse(readFileSync(new URL('sources.json',directory),'utf8'));

test('all five recorded assets reproduce the uploaded MP3 bytes exactly',()=>{
  assert.equal(sources.length,5);
  assert.equal(new Set(sources.map(source=>source.source)).size,5);
  for(const source of sources){
    const encoded=source.chunks.map(chunk=>readFileSync(new URL(chunk,directory),'utf8').trim()).join('');
    assert.match(encoded,/^[A-Za-z0-9+/]+={0,2}$/);
    const audio=Buffer.from(encoded,'base64');
    assert.equal(audio.length,source.bytes,source.source);
    assert.equal(createHash('sha256').update(audio).digest('hex'),source.sha256,source.source);
    assert.equal(audio.toString('base64'),encoded,source.source);
  }
});
