import db from "../database";

export function settleCall(callId: number, callerId: number) {

    const transaction = db.transaction(() => {

        const call = db.prepare(`
            SELECT * FROM calls
            WHERE id = ? AND caller_id = ?
        `).get(callId, callerId) as any;

        if (!call || call.status !== "active") {
            return null;
        }

        const elapsed = Date.now() - call.start_time;

        const requiredMinutes = Math.max(
            1,
            Math.ceil(elapsed / 60000)
        );

        const additionalCharge = Math.max(
            0,
            requiredMinutes - call.charged_minutes
        );

        const caller = db.prepare(`
            SELECT balance FROM callers WHERE id = ?
        `).get(callerId) as any;

        const charge = Math.min(
            caller.balance,
            additionalCharge
        );

        const newBalance = caller.balance - charge;

        if (charge > 0) {

            db.prepare(`
                UPDATE callers
                SET balance = ?
                WHERE id = ?
            `).run(newBalance, callerId);

            db.prepare(`
                UPDATE calls
                SET charged_minutes = charged_minutes + ?
                WHERE id = ?
            `).run(charge, callId);
        }

        const shouldEnd =
            newBalance === 0 || charge < additionalCharge;

        if (shouldEnd) {
            db.prepare(`
                UPDATE calls
                SET status = 'ended', end_time = ?
                WHERE id = ?
            `).run(Date.now(), callId);
        }

        return {
            callId,
            elapsedSeconds: Math.floor(elapsed / 1000),
            chargedMinutes: call.charged_minutes + charge,
            chargedNow: charge,
            balance: newBalance,
            status: shouldEnd ? "ended" : "active"
        };
    });

    return transaction();
}