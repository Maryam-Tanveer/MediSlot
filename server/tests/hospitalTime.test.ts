import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  addDaysToDateStr,
  getHospitalDayUtcBounds,
  getHospitalNowParts,
  getHospitalTodayStr,
  getHospitalWallTimeMs,
  toDbDate,
} from '../src/lib/hospitalTime.js';

describe('hospitalTime (Asia/Karachi PKT UTC+5)', () => {
  it('resolves midnight-to-5am PKT to the local PKT calendar date, not previous UTC date', () => {
    // 2026-12-18 20:30:00 UTC === 2026-12-19 01:30:00 PKT
    const utcNight = new Date('2026-12-18T20:30:00.000Z');
    const parts = getHospitalNowParts(utcNight, 'Asia/Karachi');

    assert.equal(parts.dateStr, '2026-12-19');
    assert.equal(parts.hours, 1);
    assert.equal(parts.minutes, 30);
    assert.equal(parts.totalMinutes, 90);
    assert.equal(getHospitalTodayStr(utcNight, 'Asia/Karachi'), '2026-12-19');
  });

  it('converts PKT wall-clock appointment slot to exact UTC timestamp', () => {
    // 10:00 AM PKT === 05:00 AM UTC
    const ms = getHospitalWallTimeMs('2026-12-19', '10:00', 'Asia/Karachi');
    assert.equal(new Date(ms).toISOString(), '2026-12-19T05:00:00.000Z');
  });

  it('computes exact UTC bounds for a full PKT calendar day', () => {
    const { start, end } = getHospitalDayUtcBounds('2026-12-19', 'Asia/Karachi');
    assert.equal(start.toISOString(), '2026-12-18T19:00:00.000Z');
    assert.equal(end.toISOString(), '2026-12-19T18:59:59.999Z');
  });

  it('adds calendar days and builds UTC midnight @db.Date cleanly', () => {
    assert.equal(addDaysToDateStr('2026-12-31', 1), '2027-01-01');
    assert.equal(toDbDate('2026-12-19').toISOString(), '2026-12-19T00:00:00.000Z');
  });
});
