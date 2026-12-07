import { Router } from "express";
import db from "../database";
import { authenticate } from "../middleware/auth";

const router = Router();

// Get wallet balance
router.get("/", authenticate, (req, res) => {

    const callerId = (req as any).callerId;

    const caller = db.prepare(`
        SELECT balance FROM callers
        WHERE id = ?
    `).get(callerId) as { balance: number };

    res.json({
        balance: caller.balance,
        currency: "INR"
    });
});

// Add money to wallet
router.post("/topups", authenticate, (req, res) => {

    const callerId = (req as any).callerId;
    const { amount } = req.body;

    if (!Number.isInteger(amount) || amount <= 0) {
        return res.status(400).json({
            message: "Enter a valid positive amount"
        });
    }

    db.prepare(`
        UPDATE callers
        SET balance = balance + ?
        WHERE id = ?
    `).run(amount, callerId);

    const caller = db.prepare(`
        SELECT balance FROM callers
        WHERE id = ?
    `).get(callerId) as { balance: number };

    res.json({
        message: "Wallet topped up successfully",
        balance: caller.balance,
        currency: "INR"
    });
});

export default router;