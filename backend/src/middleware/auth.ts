import { Request, Response, NextFunction } from "express";
import db from "../database";

export function authenticate(
    req: Request,
    res: Response,
    next: NextFunction
) {
    const header = req.headers.authorization;

    if (!header || !header.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Authentication required"
        });
    }

    const token = header.split(" ")[1];

    const session = db.prepare(`
        SELECT caller_id FROM sessions
        WHERE token = ? AND expires_at > ?
    `).get(token, Date.now()) as { caller_id: number } | undefined;

    if (!session) {
        return res.status(401).json({
            message: "Invalid or expired token"
        });
    }

    (req as any).callerId = session.caller_id;

    next();
}