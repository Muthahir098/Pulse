import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import app from "../src/server";
import db from "../src/database";

const callerId = 1;
const token = "pulse-double-tap-test-token";

beforeEach(() => {
    db.prepare("DELETE FROM calls").run();

    db.prepare(`
        UPDATE callers SET balance = 5 WHERE id = ?
    `).run(callerId);

    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);

    db.prepare(`
        INSERT INTO sessions (token, caller_id, expires_at)
        VALUES (?, ?, ?)
    `).run(token, callerId, Date.now() + 3600000);
});

after(() => {
    db.prepare("DELETE FROM calls").run();
    db.prepare("DELETE FROM sessions WHERE token = ?").run(token);
});

test("Double-tapping Start Call creates only one call and charges ₹1", async () => {
    const firstResponse = await request(app)
        .post("/calls")
        .set("Authorization", `Bearer ${token}`)
        .send({ listener_id: 1 });

    const secondResponse = await request(app)
        .post("/calls")
        .set("Authorization", `Bearer ${token}`)
        .send({ listener_id: 1 });

    assert.equal(firstResponse.status, 200);
    assert.equal(secondResponse.status, 200);

    assert.equal(firstResponse.body.existing, false);
    assert.equal(secondResponse.body.existing, true);

    assert.equal(
        firstResponse.body.call.id,
        secondResponse.body.call.id
    );

    const balance = db.prepare(`
        SELECT balance FROM callers WHERE id = ?
    `).get(callerId) as { balance: number };

    const activeCalls = db.prepare(`
        SELECT COUNT(*) AS count FROM calls
        WHERE caller_id = ? AND status = 'active'
    `).get(callerId) as { count: number };

    assert.equal(balance.balance, 4);
    assert.equal(activeCalls.count, 1);
});