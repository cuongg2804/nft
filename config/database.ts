import mongoose from "mongoose";

export const connect = async () => {
  try {
    const uri = process.env.DATABASE || process.env.MONGO_URI;
    if (!uri) throw new Error("Thieu URI ket noi co so du lieu trong bien moi truong.");

    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.log("Ket noi thanh cong den co so du lieu");
  } catch (error) {
    console.error("Ket noi that bai den co so du lieu:", error);
    throw error;
  }
};
