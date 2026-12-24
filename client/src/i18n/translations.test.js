import { expect, test } from 'vitest';
import ar from './ar.json';
import en from './en.json';
import fr from './fr.json';

const flatten = (object, prefix = '') =>
    Object.entries(object).flatMap(([key, value]) =>
        typeof value === 'object' ? flatten(value, `${prefix}${key}.`) : [[prefix + key, value]]
    );
const placeholders = (text) => (text.match(/{{\w+}}/g) ?? []).sort();

test.each([
    ['French', fr],
    ['Arabic', ar]
])('%s has the same texts and placeholders as English', (_, translation) => {
    const translated = Object.fromEntries(flatten(translation));
    const english = flatten(en);
    expect(Object.keys(translated).sort()).toEqual(english.map(([key]) => key).sort());
    for (const [key, text] of english) {
        expect(translated[key], key).toBeTruthy();
        expect(placeholders(translated[key]), key).toEqual(placeholders(text));
    }
});
