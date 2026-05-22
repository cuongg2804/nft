import { Router } from "express";
import * as ticketClientController from "../../controller/client/ticketClient.controller";

const router = Router();

router.get("/", ticketClientController.redirectClient);
router.get("/marketplace", ticketClientController.ticketListings);
router.get("/tickets", ticketClientController.ticketListings);
router.get("/my-tickets", ticketClientController.myTickets);
router.get("/tickets/:tokenId", ticketClientController.detail);
router.post("/tickets/:tokenId/list", ticketClientController.listForSale);
router.post("/tickets/:tokenId/unlist", ticketClientController.unlist);
router.post("/tickets/:tokenId/transfer", ticketClientController.transfer);

export default router;
