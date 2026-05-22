import { Request, Response } from "express";
import { TicketAttribute } from "../../model/ticket.types";
import {
  getAllTransactions,
  getListedTickets,
  listTickets,
  mintTicketNFT,
  ticketCategories,
  ticketingStats,
} from "../../service/ticketMarketplace.service";
import {
  buildTicketMetadata,
  uploadTicketImageToIPFS,
  uploadTicketMetadataToIPFS,
} from "../../service/pinata.service";
import { currentWallet, queryString } from "../shared/ticketRequest.helpers";

const parseAttributes = (raw?: string): TicketAttribute[] => {
  if (!raw) return [];

  return raw
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [trait, ...valueParts] = line.split(":");
      return {
        trait_type: (trait || "Quyền lợi").trim(),
        value: (valueParts.join(":") || "Giá trị").trim(),
      };
    });
};

const dashboardViewData = async (req: Request, options: Record<string, any> = {}) => {
  const walletAddress = currentWallet(req);
  const [stats, tickets, listedTickets, transactions, categories] = await Promise.all([
    ticketingStats(),
    listTickets({ sort: "newest" }),
    getListedTickets(),
    getAllTransactions(),
    ticketCategories(),
  ]);

  return {
    title: "Admin - NFT Ticketing System",
    walletAddress,
    stats,
    tickets,
    listedTickets,
    transactions,
    categories,
    form: options.form || {},
    success: options.success || req.query.success || null,
    error: options.error || req.query.error || null,
  };
};

export const redirectAdmin = (_req: Request, res: Response) => res.redirect("/admin/dashboard");

export const dashboard = async (req: Request, res: Response) => {
  return res.render("admin/dashboard", await dashboardViewData(req));
};

export const prepareTicketMetadata = async (req: Request, res: Response) => {
  try {
    if (!req.body.name?.trim()) {
      return res.status(400).json({ error: "Can nhap ten su kien / ve NFT." });
    }

    if (!req.body.eventDate?.trim()) {
      return res.status(400).json({ error: "Can nhap ngay gio su kien." });
    }

    const imageUpload = await uploadTicketImageToIPFS({
      file: req.file,
      imageUrl: String(req.body.imageUrl || ""),
      name: req.body.name,
    });

    const metadata = buildTicketMetadata({
      name: req.body.name,
      description: req.body.description,
      imageURI: imageUpload.uri,
      category: req.body.category,
      location: req.body.location,
      eventDate: req.body.eventDate,
      ticketType: req.body.ticketType,
      price: Number(req.body.price || 0),
      currency: req.body.currency || "ETH",
      attributes: parseAttributes(req.body.attributes),
    });

    const metadataUpload = await uploadTicketMetadataToIPFS(metadata, req.body.name);

    return res.json({
      imageCID: imageUpload.cid,
      imageURI: imageUpload.uri,
      imageGatewayUrl: imageUpload.gatewayUrl,
      metadataCID: metadataUpload.cid,
      metadataURI: metadataUpload.uri,
      metadataGatewayUrl: metadataUpload.gatewayUrl,
      tokenURI: metadataUpload.uri,
    });
  } catch (error) {
    return res.status(400).json({ error: (error as Error).message });
  }
};

export const mintTicket = async (req: Request, res: Response) => {
  const walletAddress = currentWallet(req);

  if (!walletAddress) {
    res.status(400);
    return res.render(
      "admin/dashboard",
      await dashboardViewData(req, { form: req.body, error: "Cần kết nối ví trước khi tạo vé NFT." })
    );
  }

  if (!req.body.name?.trim()) {
    res.status(400);
    return res.render(
      "admin/dashboard",
      await dashboardViewData(req, { form: req.body, error: "Cần nhập tên sự kiện / vé NFT." })
    );
  }

  if (!req.body.eventDate?.trim()) {
    res.status(400);
    return res.render(
      "admin/dashboard",
      await dashboardViewData(req, { form: req.body, error: "Cần nhập ngày giờ sự kiện." })
    );
  }

  const image = String(req.body.imageURI || "") || (req.file ? `/uploads/${req.file.filename}` : String(req.body.imageUrl || ""));

  if (!image.trim()) {
    res.status(400);
    return res.render(
      "admin/dashboard",
      await dashboardViewData(req, { form: req.body, error: "Cần upload ảnh hoặc nhập URL ảnh sự kiện." })
    );
  }

  if (!String(req.body.metadataURI || "").trim()) {
    res.status(400);
    return res.render(
      "admin/dashboard",
      await dashboardViewData(req, { form: req.body, error: "Can upload metadata IPFS truoc khi mint NFT." })
    );
  }

  try {
    await mintTicketNFT({
      name: req.body.name,
      description: req.body.description,
      image,
      category: req.body.category,
      location: req.body.location,
      eventDate: req.body.eventDate,
      ticketType: req.body.ticketType,
      price: Number(req.body.price || 0),
      metadataURI: req.body.metadataURI,
      attributes: parseAttributes(req.body.attributes),
      creator: walletAddress,
      currency: req.body.currency || "ETH",
      listNow: req.body.listNow === "on",
      blockchainMintRequested: true,
      blockchainTokenId: req.body.blockchainTokenId,
      blockchainTxHash: req.body.blockchainTxHash,
    });
  } catch (error) {
    res.status(400);
    return res.render("admin/dashboard", await dashboardViewData(req, { form: req.body, error: (error as Error).message }));
  }

  return res.redirect(
    queryString("/admin/dashboard", walletAddress, {
      success: "Tạo vé NFT thành công",
    })
  );
};
