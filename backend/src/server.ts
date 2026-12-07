import express from "express";
import cors from "cors";
import authRoutes from "./routes/auth";
import db from "./database";
import walletRoutes from "./routes/wallet";
import callRoutes from "./routes/calls";

const app = express();

app.use(cors());
app.use(express.json());

app.use("/auth", authRoutes);
app.use("/wallet", walletRoutes);
app.use("/calls", callRoutes);

app.get("/", (req, res) => {
    res.json({
        message: "Pulse API is running successfully!"
    });
});

// Check database
app.get("/database", (req, res) => {
    const callers = db.prepare("SELECT * FROM callers").all();
    const listeners = db.prepare("SELECT * FROM listeners").all();

    res.json({
        callers,
        listeners
    });
});

const PORT = 5000;

// Start server only when this file is run directly
if (require.main === module) {
    app.listen(PORT, () => {
        console.log(`Pulse server running on port ${PORT}`);
    });
}

export default app;