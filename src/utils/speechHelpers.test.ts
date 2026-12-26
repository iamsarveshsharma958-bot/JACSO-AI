import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  appendDictatedText,
  chunkTextForSpeech,
  detectSpeechLocale,
  mapSpeechRecognitionError,
  pickPreferredVoice,
  resolveDictationLang,
  stripMarkdownForSpeech,
  type VoiceLike,
} from './speechHelpers.ts';

describe('speechHelpers', () => {
  it('strips markdown symbols, links, tables, and code fences cleanly', () => {
    const raw = [
      '## Heading',
      'Here is **bold** and `code`.',
      'See [docs](https://example.com).',
      '```js',
      'console.log(1);',
      '```',
      '| A | B |',
    ].join('\n');
    const cleaned = stripMarkdownForSpeech(raw);
    assert.ok(!cleaned.includes('##'));
    assert.ok(!cleaned.includes('**'));
    assert.ok(!cleaned.includes('console.log'));
    assert.ok(cleaned.includes('Heading'));
    assert.ok(cleaned.includes('docs'));
    assert.ok(cleaned.includes('code block omitted'));
  });

  it('detects Hindi Devanagari script for TTS locale automatically', () => {
    assert.equal(detectSpeechLocale('नमस्ते दुनिया', 'auto'), 'hi-IN');
    assert.equal(detectSpeechLocale('Hello world', 'hi'), 'hi-IN');
    assert.equal(detectSpeechLocale('Hello world', 'auto'), 'en-IN');
  });

  it('resolves dictation language respecting explicit override', () => {
    assert.equal(resolveDictationLang('auto', null), 'en-IN');
    assert.equal(resolveDictationLang('hi', null), 'hi-IN');
    assert.equal(resolveDictationLang('en', 'hi-IN'), 'hi-IN');
    assert.equal(resolveDictationLang('hi', 'en-IN'), 'en-IN');
  });

  it('chunks long English and Hindi replies at natural sentence and danda boundaries', () => {
    const longHindi =
      'पहला वाक्य यहाँ पूरा होता है। दूसरा वाक्य भी काफ़ी लंबा और स्पष्ट है। तीसरा वाक्य उदाहरण के लिए जोड़ा गया है।';
    const chunks = chunkTextForSpeech(longHindi, 50);
    assert.ok(chunks.length >= 2);
    assert.ok(chunks.every((c) => c.length <= 50));

    const longWordy = 'word '.repeat(80).trim();
    const wordChunks = chunkTextForSpeech(longWordy, 60);
    assert.ok(wordChunks.length >= 5);
    assert.ok(wordChunks.every((c) => c.length <= 60));
  });

  it('picks preferred, exact-locale, or fallback voices accurately', () => {
    const voices: VoiceLike[] = [
      { name: 'Google US English', lang: 'en-US', voiceURI: 'en-us' },
      { name: 'Google India English', lang: 'en-IN', voiceURI: 'en-in' },
      { name: 'Google हिन्दी', lang: 'hi-IN', voiceURI: 'hi-in' },
    ];
    assert.equal(pickPreferredVoice(voices, 'hi-IN')?.voiceURI, 'hi-in');
    assert.equal(pickPreferredVoice(voices, 'en-IN')?.voiceURI, 'en-in');
    assert.equal(pickPreferredVoice(voices, 'en-IN', 'en-us')?.voiceURI, 'en-us');
  });

  it('maps speech recognition error codes in English and Hindi', () => {
    assert.match(mapSpeechRecognitionError('not-allowed', 'en-IN'), /permission denied/i);
    assert.match(mapSpeechRecognitionError('not-allowed', 'hi-IN'), /अनुमति/);
    assert.match(mapSpeechRecognitionError('no-speech', 'en-IN'), /No speech/i);
  });

  it('appends dictated transcripts cleanly without duplicate spacing', () => {
    assert.equal(appendDictatedText('', '  hello  '), 'hello');
    assert.equal(appendDictatedText('Namaste ', 'dost'), 'Namaste dost');
    assert.equal(appendDictatedText('Existing', '   '), 'Existing');
  });
});
