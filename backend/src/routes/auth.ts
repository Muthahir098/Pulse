import { Router } from "express";
import { randomUUID } from "crypto";
import db from "../database";

const router = Router();

// Request OTP
router.post("/otp/request", (req, res) => {
    const { phone } = req.body;

    if (!phone) {
        return res.status(400).json({
            message: "Phone number is required"
        });
    }

    const caller = db.prepare(
        "SELECT * FROM callers WHERE phone = ?"
    ).get(phone) as any;

    if (!caller) {
        return res.status(404).json({
            message: "Caller not found"
        });
    }

    const code = Math.floor(
        100000 + Math.random() * 900000
    ).toString();

    const expiresAt = Date.now() + 5 * 60 * 1000;

    db.prepare(`
        INSERT INTO otp_codes (phone, code, expires_at)
        VALUES (?, ?, ?)
    `).run(phone, code, expiresAt);

    res.json({
        message: "OTP generated successfully",
        devOnlyCode: code
    });
});

// Verify OTP
router.post("/otp/verify", (req, res) => {
    const { phone, code } = req.body;

    const otp = db.prepare(`
        SELECT * FROM otp_codes
        WHERE phone = ? AND code = ? AND expires_at > ?
        ORDER BY id DESC LIMIT 1
    `).get(phone, code, Date.now()) as any;

    if (!otp) {
        return res.status(400).json({
            message: "Invalid or expired OTP"
        });
    }

    const caller = db.prepare(
        "SELECT * FROM callers WHERE phone = ?"
    ).get(phone) as any;

    if (!caller) {
        return res.status(404).json({
            message: "Caller not found"
        });
    }

    const token = randomUUID();

    db.prepare(`
        INSERT INTO sessions (token, caller_id, expires_at)
        VALUES (?, ?, ?)
    `).run(token, caller.id, Date.now() + 24 * 60 * 60 * 1000);

    db.prepare(
        "DELETE FROM otp_codes WHERE phone = ?"
    ).run(phone);

    res.json({
        message: "Login successful",
        token,
        caller: {
            id: caller.id,
            phone: caller.phone,
            balance: caller.balance
        }
    });
});

export default router;