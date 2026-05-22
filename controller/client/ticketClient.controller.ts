import { Request, Response } from "express";
import {
  canManageTicket,
  getTicketingState,
  getMyTickets,
  getTicketDetail,
  getTransactionHistory,
  listTicketForSale,
  listTickets,
  ticketCategories,
  ticketingStats,
  transferTicketNFT,
  unlistTicket,
} from "../../service/ticketMarketplace.service";
import { currentWallet, queryString, routeTokenId, safeClientPath } from "../shared/ticketRequest.helpers";

export const redirectClient = (_req: Request, res: Response) => res.redirect("/client/marketplace");

export const ticketListings = async (req: Request, res: Response) => {
  const walletAddress = currentWallet(req);
  const query = {
    search: String(req.query.search || ""),
    category: String(req.query.category || ""),
    status: String(req.query.status || ""),
    price: String(req.query.price || ""),
    sort: String(req.query.sort || "newest"),
  };

  const [stats, tickets, categories] = await Promise.all([ticketingStats(), listTickets(query), ticketCategories()]);

  return res.render("client/marketplace", {
    title: "Client - NFT Ticket Listings",
    walletAddress,
    stats,
    tickets,
    query,
    categories,
    success: req.query.success || null,
    error: req.query.error || null,
  });
};

export const detail = async (req: Request, res: Response) => {
  const walletAddress = currentWallet(req);
  const ticket = await getTicketDetail(routeTokenId(req));
  if (!ticket) return res.status(404).send("Khong tim thay ve NFT.");

  return res.render("client/detail", {
    title: ticket.name,
    walletAddress,
    ticket,
    history: await getTransactionHistory(ticket.tokenId),
    canManage: canManageTicket(ticket, walletAddress),
    success: req.query.success || null,
    error: req.query.error || null,
  });
};

export const myTickets = async (req: Request, res: Response) => {
  const walletAddress = currentWallet(req);
  const [tickets, state] = await Promise.all([getMyTickets(walletAddress), getTicketingState(walletAddress)]);
  const normalizedWallet = walletAddress.toLowerCase();
  const sellingTickets = tickets.filter((ticket) => ticket.isListed);
  const walletTransactions = state.transactions
    .filter(
      (transaction) =>
        transaction.from.toLowerCase() === normalizedWallet || transaction.to.toLowerCase() === normalizedWallet
    )
    .slice(0, 12);

  return res.render("client/my-tickets", {
    title: "My Tickets",
    walletAddress,
    walletState: state.wallet,
    tickets,
    sellingTickets,
    transactions: walletTransactions,
    success: req.query.success || null,
    error: req.query.error || null,
  });
};

export const listForSale = async (req: Request, res: Response) => {
  const walletAddress = currentWallet(req);
  const price = Number(req.body.price || 0);
  const ticket = await getTicketDetail(routeTokenId(req));
  const backTo = safeClientPath(String(req.body.backTo || ""), `/client/tickets/${routeTokenId(req)}`);

  if (!ticket) return res.status(404).send("Khong tim thay ve NFT.");
  if (!canManageTicket(ticket, walletAddress)) {
    return res.redirect(queryString(backTo, walletAddress, { error: "Chi owner hien tai moi duoc list ve." }));
  }
  if (!price || price <= 0) {
    return res.redirect(queryString(backTo, walletAddress, { error: "Gia ban phai lon hon 0." }));
  }

  await listTicketForSale(ticket.tokenId, walletAddress, price);
  return res.redirect(queryString(backTo, walletAddress, { success: "Da list ve NFT trong database." }));
};

export const unlist = async (req: Request, res: Response) => {
  const walletAddress = currentWallet(req);
  const ticket = await getTicketDetail(routeTokenId(req));
  const backTo = safeClientPath(String(req.body.backTo || ""), `/client/tickets/${routeTokenId(req)}`);

  if (!ticket) return res.status(404).send("Khong tim thay ve NFT.");
  if (!canManageTicket(ticket, walletAddress)) {
    return res.redirect(queryString(backTo, walletAddress, { error: "Chi owner hien tai moi duoc unlist ve." }));
  }

  await unlistTicket(ticket.tokenId, walletAddress);
  return res.redirect(queryString(backTo, walletAddress, { success: "Da bo niem yet ve NFT." }));
};

export const transfer = async (req: Request, res: Response) => {
  const walletAddress = currentWallet(req);
  const toWallet = String(req.body.toWallet || "").trim();
  const ticket = await getTicketDetail(routeTokenId(req));
  const backTo = `/client/tickets/${routeTokenId(req)}`;

  if (!ticket) return res.status(404).send("Khong tim thay ve NFT.");
  if (!canManageTicket(ticket, walletAddress)) {
    return res.redirect(queryString(backTo, walletAddress, { error: "Chi vi dang so huu NFT moi co quyen transfer ve nay." }));
  }
  if (!/^0x[a-fA-F0-9]{40}$/.test(toWallet)) {
    return res.redirect(queryString(backTo, walletAddress, { error: "Dia chi vi nhan khong hop le." }));
  }
  if (!req.body.blockchainTxHash) {
    return res.redirect(queryString(backTo, walletAddress, { error: "Can txHash transfer on-chain truoc khi cap nhat he thong." }));
  }

  const updatedTicket = await transferTicketNFT(ticket.tokenId, walletAddress, toWallet, req.body.blockchainTxHash);
  if (!updatedTicket) {
    return res.redirect(queryString(backTo, walletAddress, { error: "Khong the cap nhat DB sau giao dich transfer." }));
  }

  return res.redirect(queryString(backTo, toWallet, { success: "Transfer ve NFT thanh cong." }));
};
