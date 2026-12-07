import { Router } from "express";
import db from "../database";
import { authenticate } from "../middleware/auth";
import { settleCall } from "../services/billing";

const router = Router();

// Start call
router.post("/", authenticate, (req, res) => {

    const callerId = (req as any).callerId;
    const listenerId = Number(req.body.listener_id);

    if (!Number.isInteger(listenerId) || listenerId <= 0) {
        return res.status(400).json({
            message: "Valid listener_id is required"
        });
    }

    const transaction = db.transaction(() => {

        const existingCall = db.prepare(`
            SELECT * FROM calls
            WHERE caller_id = ? AND status = 'active'
        `).get(callerId) as any;

        if (existingCall) {
            return {
                call: existingCall,
                existing: true
            };
        }

        const listener = db.prepare(`
            SELECT * FROM listeners WHERE id = ?
        `).get(listenerId);

        if (!listener) {
            throw new Error("Listener not found");
        }

        const caller = db.prepare(`
            SELECT balance FROM callers WHERE id = ?
        `).get(callerId) as any;

        if (caller.balance < 1) {
            throw new Error("Insufficient wallet balance");
        }

        db.prepare(`
            UPDATE callers
            SET balance = balance - 1
            WHERE id = ?
        `).run(callerId);

        const result = db.prepare(`
            INSERT INTO calls
            (caller_id, listener_id, start_time,
             status, charged_minutes)
            VALUES (?, ?, ?, 'active', 1)
        `).run(callerId, listenerId, Date.now());

        return {
            call: db.prepare(`
                SELECT * FROM calls WHERE id = ?
            `).get(result.lastInsertRowid),
            existing: false
        };
    });

    try {
        const result = transaction();

        res.status(200).json({
            message: "Call connected successfully",
            ...result
        });

    } catch (error: any) {
        res.status(400).json({
            message: error.message
        });
    }
});

// Heartbeat
router.post("/:id/heartbeat", authenticate, (req, res) => {

    const callerId = (req as any).callerId;
    const callId = Number(req.params.id);

    const result = settleCall(callId, callerId);

    if (!result) {
        return res.status(404).json({
            message: "Active call not found"
        });
    }

    res.json(result);
});

// End call
router.post("/:id/end", authenticate, (req, res) => {

    const callerId = (req as any).callerId;
    const callId = Number(req.params.id);

    const result = settleCall(callId, callerId);

    if (!result) {
        return res.status(404).json({
            message: "Active call not found"
        });
    }

    if (result.status === "active") {
        db.prepare(`
            UPDATE calls
            SET status = 'ended', end_time = ?
            WHERE id = ? AND caller_id = ?
        `).run(Date.now(), callId, callerId);

        result.status = "ended";
    }

    res.json({
        message: "Call ended successfully",
        ...result
    });
});

export default router;