import assert from 'node:assert/strict';
import test from 'node:test';
import story from '../assets/story-language.js';

test('Russian prose is opt-in, keeps the English original, and skips untranslated prompts', () => {
  const line = 'Letter from the Last Morning';
  assert.equal(story.get(line), 'Письмо о последнем рассвете');
  assert.equal(story.get('Try the hearth'), null);
  assert.equal(story.get('toString'), null);
  const button = {}, passage = {textContent:line}, math = {textContent:'6 × 4'};
  assert(story.bind(button,[passage,math]));
  assert.equal(button.textContent,'Читать по-русски');
  button.onclick();
  assert.equal(passage.textContent,story.get(line));
  assert.equal(passage.lang,'ru');
  assert.equal(math.textContent,'6 × 4');
  button.onclick();
  assert.equal(passage.textContent,line);
  assert.equal(passage.lang,'en');
  assert(!story.bind(button,[math]));
  assert.equal(button.hidden,true);
  assert.equal(button.onclick,null);
});
