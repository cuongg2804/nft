import fs from "fs";
import multer from "multer";
import path from "path";

const uploadDir = path.join(__dirname, "../public/uploads");

fs.mkdirSync(uploadDir, { recursive: true });

export const uploadTicketImage = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || ".png");
      cb(null, `${Date.now()}-${Math.random().toString(16).slice(2)}${ext}`);
    },
  }),
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Chỉ chấp nhận file ảnh."));
    cb(null, true);
  },
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});

export const uploadTicketImageMemory = multer({
  storage: multer.memoryStorage(),
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith("image/")) return cb(new Error("Chá»‰ cháº¥p nháº­n file áº£nh."));
    cb(null, true);
  },
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
});
