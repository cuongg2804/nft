import { Router } from "express";
import * as ticketAdminController from "../../controller/admin/ticketAdmin.controller";
import { uploadTicketImage, uploadTicketImageMemory } from "../../middleware/upload.middleware";

const router = Router();

router.get("/", ticketAdminController.redirectAdmin);
router.get("/dashboard", ticketAdminController.dashboard);
router.post("/tickets/prepare-metadata", uploadTicketImageMemory.single("image"), ticketAdminController.prepareTicketMetadata);
router.post("/tickets", uploadTicketImage.single("image"), ticketAdminController.mintTicket);

export default router;
