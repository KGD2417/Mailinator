/**
 * Self-check for the personalization + compliance logic — the two places where
 * a silent bug would go out to real inboxes.
 * Run: npx tsx server/src/lib/personalize.test.ts
 */
import assert from 'node:assert/strict';
import { contactVars, render, usedVariables } from './personalize.js';
import { ensureCompliance, htmlToText } from './compliance.js';

const contact = {
  email: 'rahul@abcfitness.example',
  firstName: 'Rahul',
  lastName: 'Sharma',
  company: 'ABC Fitness',
  industry: 'Fitness',
  city: null,
  attributes: '{"plan":"premium"}',
};

const vars = contactVars(contact, { UNSUBSCRIBE_URL: 'https://x/u' });

// substitution
assert.equal(render('Hi {{FIRSTNAME}},', vars), 'Hi Rahul,');
assert.equal(render('{{COMPANY}} in {{INDUSTRY}}', vars), 'ABC Fitness in Fitness');
assert.equal(render('{{FULLNAME}}', vars), 'Rahul Sharma');

// custom attributes come through, case-insensitively
assert.equal(render('{{PLAN}}', vars), 'premium');

// fallbacks: missing, null and empty all fall back
assert.equal(render('Hi {{FIRSTNAME | default: "there"}}', vars), 'Hi Rahul');
assert.equal(render('Hi {{CITY | default: "your city"}}', vars), 'Hi your city');
assert.equal(render('Hi {{NOPE | default: "there"}}', vars), 'Hi there');
assert.equal(render("Hi {{NOPE | default: 'there'}}", vars), 'Hi there');

// no fallback + no value => empty string, never a stray {{TOKEN}} in the inbox
assert.equal(render('Hi {{NOPE}}!', vars), 'Hi !');

// whitespace tolerance
assert.equal(render('{{  FIRSTNAME  }}', vars), 'Rahul');

assert.deepEqual(usedVariables('{{A}} {{B | default: "x"}} {{A}}').sort(), ['A', 'B']);

// compliance: footer is appended only when the author has not placed one
const withFooter = ensureCompliance('<p>hi</p>', 'TriSparc', 'contact@trisparc.co');
assert.match(withFooter, /\{\{UNSUBSCRIBE_URL\}\}/);
assert.equal(ensureCompliance('<a href="{{UNSUBSCRIBE_URL}}">out</a>', 'T', 'c@t.co').includes('border-top'), false);

// and the placeholder resolves to a real link at send time
assert.match(render(withFooter, vars), /https:\/\/x\/u/);
assert.doesNotMatch(render(withFooter, vars), /\{\{/);

assert.equal(htmlToText('<p>Hello</p><p>World</p>'), 'Hello\n\nWorld');
assert.match(htmlToText('<a href="https://t.co">click</a>'), /click \(https:\/\/t\.co\)/);

console.log('personalize + compliance: all assertions passed');
