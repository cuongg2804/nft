import path from "path";
import { TicketAttribute } from "../model/ticket.types";

const PINATA_FILE_ENDPOINT = "https://api.pinata.cloud/pinning/pinFileToIPFS";
const PINATA_JSON_ENDPOINT = "https://api.pinata.cloud/pinning/pinJSONToIPFS";

export interface PinataUploadResult {
  cid: string;
  uri: string;
  gatewayUrl: string;
}

export interface TicketMetadataInput {
  name: string;
  description?: string;
  imageURI: string;
  category?: string;
  location?: string;
  eventDate?: string;
  ticketType?: string;
  price?: number;
  currency?: string;
  attributes?: TicketAttribute[];
}

const pinataJwt = () => {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) throw new Error("Missing PINATA_JWT in .env");
  return jwt;
};

const ipfsURI = (cid: string) => `ipfs://${cid}`;
const gatewayURL = (cid: string) => `https://gateway.pinata.cloud/ipfs/${cid}`;

const safeName = (value: string, fallback: string) => {
  const slug = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return slug || fallback;
};

const pinFile = async (buffer: Buffer, fileName: string, mimeType: string): Promise<PinataUploadResult> => {
  const body = new FormData();
  const fileBytes = new Uint8Array(new ArrayBuffer(buffer.length));
  fileBytes.set(buffer);
  body.append("file", new Blob([fileBytes.buffer], { type: mimeType }), fileName);
  body.append("pinataMetadata", JSON.stringify({ name: fileName }));

  const response = await fetch(PINATA_FILE_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${pinataJwt()}`,
    },
    body,
  });

  if (!response.ok) {
    throw new Error(`Pinata image upload failed: ${await response.text()}`);
  }

  const data = (await response.json()) as { IpfsHash?: string };
  if (!data.IpfsHash) throw new Error("Pinata image upload did not return IpfsHash");

  return {
    cid: data.IpfsHash,
    uri: ipfsURI(data.IpfsHash),
    gatewayUrl: gatewayURL(data.IpfsHash),
  };
};

export const uploadTicketImageToIPFS = async (input: {
  file?: Express.Multer.File;
  imageUrl?: string;
  name: string;
}): Promise<PinataUploadResult> => {
  if (input.file?.buffer) {
    const ext = path.extname(input.file.originalname || "") || ".png";
    const fileName = `${safeName(input.name, "ticket-image")}${ext}`;
    return pinFile(input.file.buffer, fileName, input.file.mimetype || "image/png");
  }

  const imageUrl = (input.imageUrl || "").trim();
  if (!imageUrl) throw new Error("Can upload anh hoac nhap URL anh truoc khi mint.");

  const response = await fetch(imageUrl);
  if (!response.ok) throw new Error(`Khong tai duoc anh tu URL: ${response.status}`);

  const mimeType = response.headers.get("content-type") || "image/png";
  if (!mimeType.startsWith("image/")) throw new Error("URL anh khong tra ve image content-type.");

  const buffer = Buffer.from(await response.arrayBuffer());
  const ext = path.extname(new URL(imageUrl).pathname) || ".png";
  return pinFile(buffer, `${safeName(input.name, "ticket-image")}${ext}`, mimeType);
};

export const buildTicketMetadata = (input: TicketMetadataInput) => ({
  name: input.name,
  description: input.description || "",
  image: input.imageURI,
  attributes: [
    { trait_type: "Category", value: input.category || "" },
    { trait_type: "Location", value: input.location || "" },
    { trait_type: "Event Date", value: input.eventDate || "" },
    { trait_type: "Ticket Type", value: input.ticketType || "" },
    { trait_type: "Price", value: `${input.price || 0} ${input.currency || "ETH"}` },
    ...(input.attributes || []),
  ].filter((attribute) => attribute.value !== ""),
});

export const uploadTicketMetadataToIPFS = async (
  metadata: ReturnType<typeof buildTicketMetadata>,
  name: string
): Promise<PinataUploadResult> => {
  const response = await fetch(PINATA_JSON_ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${pinataJwt()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      pinataMetadata: {
        name: `${safeName(name, "ticket-metadata")}.json`,
      },
      pinataContent: metadata,
    }),
  });

  if (!response.ok) {
    throw new Error(`Pinata metadata upload failed: ${await response.text()}`);
  }

  const data = (await response.json()) as { IpfsHash?: string };
  if (!data.IpfsHash) throw new Error("Pinata metadata upload did not return IpfsHash");

  return {
    cid: data.IpfsHash,
    uri: ipfsURI(data.IpfsHash),
    gatewayUrl: gatewayURL(data.IpfsHash),
  };
};
