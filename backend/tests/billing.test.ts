import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import db from "../src/database";
import { settleCall } from "../src/services/billing";

const callerId = 1;
const listenerId = 1;

const originalDateNow = Date.now;

beforeEach(() => {
    db.prepare("DELETE FROM calls").run();

    db.prepare(`
        UPDATE callers SET balance = 5 WHERE id = ?
    `).run(callerId);
});

after(() => {
    Date.now = originalDateNow;
});

// Test 1: Duplicate heartbeats in the same minute charge only once
test("Two heartbeats in same minute charge only once", () => {
    const startTime = 1000000;

    // First minute has already been charged
    db.prepare(`
        UPDATE callers SET balance = 4 WHERE id = ?
    `).run(callerId);

    db.prepare(`
        INSERT INTO calls
        (caller_id, listener_id, start_time, status, charged_minutes)
        VALUES (?, ?, ?, 'active', 1)
    `).run(callerId, listenerId, startTime);

    const callId = (db.prepare(
        "SELECT MAX(id) AS id FROM calls"
    ).get() as any).id;

    Date.now = () => startTime + 15000;

    const firstResult = settleCall(callId, callerId);

    Date.now = () => startTime + 30000;

    const secondResult = settleCall(callId, callerId);

    assert.equal(firstResult?.chargedNow, 0);
    assert.equal(secondResult?.chargedNow, 0);
    assert.equal(secondResult?.balance, 4);
});

// Test 2: Call automatically ends when wallet reaches zero
test("Call automatically ends when wallet reaches zero", () => {
    const startTime = 2000000;

    db.prepare(`
        UPDATE callers SET balance = 1 WHERE id = ?
    `).run(callerId);

    db.prepare(`
        INSERT INTO calls
        (caller_id, listener_id, start_time, status, charged_minutes)
        VALUES (?, ?, ?, 'active', 1)
    `).run(callerId, listenerId, startTime);

    const callId = (db.prepare(
        "SELECT MAX(id) AS id FROM calls"
    ).get() as any).id;

    Date.now = () => startTime + 61000;

    const result = settleCall(callId, callerId);

    assert.equal(result?.balance, 0);
    assert.equal(result?.status, "ended");
    assert.equal(result?.chargedNow, 1);
});

// Test 3: A 61-second call costs exactly ₹2
test("61 seconds costs exactly ₹2", () => {
    const startTime = 3000000;

    // First minute was already charged, leaving ₹4
    db.prepare(`
        UPDATE callers SET balance = 4 WHERE id = ?
    `).run(callerId);

    db.prepare(`
        INSERT INTO calls
        (caller_id, listener_id, start_time, status, charged_minutes)
        VALUES (?, ?, ?, 'active', 1)
    `).run(callerId, listenerId, startTime);

    const callId = (db.prepare(
        "SELECT MAX(id) AS id FROM calls"
    ).get() as any).id;

    Date.now = () => startTime + 61000;

    const result = settleCall(callId, callerId);

    assert.equal(result?.chargedMinutes, 2);
    assert.equal(result?.chargedNow, 1);
    assert.equal(result?.balance, 3);
});