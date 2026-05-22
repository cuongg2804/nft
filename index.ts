import express from "express";
import dotenv from "dotenv";
import path from "path";
import mongoose from "mongoose";
import router from "./router/index.router";
import * as database from "./config/database";
import { formatDateTime, prepareTicketingData, shortWallet, statusLabel, transactionLabel } from "./service/ticketMarketplace.service";

dotenv.config({ path: path.resolve(__dirname, "../.env"), override: true });
dotenv.config({ override: false });

const app = express();

app.set("view engine", "pug");
app.set("views", path.join(__dirname, "view"));
app.locals.statusLabel = statusLabel;
app.locals.transactionLabel = transactionLabel;
app.locals.formatDateTime = formatDateTime;
app.locals.shortWallet = shortWallet;
app.locals.ticketContractAddress = process.env.TICKET_CONTRACT_ADDRESS || process.env.CONTRACT_ADDRESS || "";

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use(router);

const start = async () => {
  await database.connect();
  if (mongoose.connection.readyState === 1) {
    await prepareTicketingData();
  }

  const port = process.env.PORT || 4000;
  app.listen(port, () => {
    console.log(`NFT2 NFT Ticketing System running at http://localhost:${port}`);
  });
};

start();
