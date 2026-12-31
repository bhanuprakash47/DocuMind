import multer from "multer";

export const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const storage = multer.memoryStorage();

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE_BYTES,
    files: 1,
  },
});

export const uploadSingleFile = (req, res, next) => {
  upload.single("file")(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof multer.MulterError) {
      if (err.code === "LIMIT_FILE_SIZE") {
        return res.status(413).json({
          message: "File exceeds the 5 MB upload limit.",
          code: "LIMIT_FILE_SIZE",
        });
      }
      return res.status(400).json({
        message: err.message || "Invalid file upload.",
        code: err.code,
      });
    }

    return next(err);
  });
};

export default uploadSingleFile;
