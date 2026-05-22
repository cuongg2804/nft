import { Router } from "express";
import adminRouter from "./admin/ticketAdmin.router";
import clientRouter from "./client/ticketClient.router";

const router = Router();

router.use("/admin", adminRouter);
router.use("/client", clientRouter);
router.get("/", (_req, res) => res.redirect("/client/marketplace"));

export default router;
