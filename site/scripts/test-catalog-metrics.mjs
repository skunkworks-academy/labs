import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { availableLabs, catalogueMetrics, normalise } from '../src/components/catalogMetrics.mjs';

const records = JSON.parse(readFileSync(new URL('../../catalog/labs.json', import.meta.url), 'utf8'));
const available = availableLabs(records);
const metrics = catalogueMetrics(available);
const expectedTracks = new Set(records.filter(r => normalise(r.status) === 'available')
  .map(r => normalise(r.track)).filter(Boolean));
assert.ok(available.length > 0, 'Existing approved lab list must not be empty');
assert.ok(available.every(r => normalise(r.status) === 'available'));
assert.equal(metrics.tracks.length, expectedTracks.size);
assert.equal(metrics.totalMinutes, available.reduce((n, r) => n + Number(r.durationMinutes || 0), 0));
assert.equal(new Set(available.map(r => r.id)).size, available.length);
console.log(`Verified real catalogue: ${available.length} available, ${metrics.tracks.length} tracks, ${metrics.totalMinutes} guided minutes.`);
