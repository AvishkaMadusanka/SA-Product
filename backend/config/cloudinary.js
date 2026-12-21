const cloudinary = require('cloudinary').v2;
const logger = require('../utils/logger');

let configured = false;

const isCloudinaryEnabled = () =>
  Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );

const ensureConfigured = () => {
  if (!configured && isCloudinaryEnabled()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET
    });
    configured = true;
  }
};

/**
 * Uploads a base64 Data URI image to Cloudinary and returns the secure URL.
 * If Cloudinary is not configured or the input is already a URL/path, returns it unchanged.
 */
const uploadImageIfNeeded = async (imageInput, folder = 'sa-product') => {
  if (!imageInput || typeof imageInput !== 'string') {
    return imageInput;
  }

  const trimmed = imageInput.trim();
  if (!trimmed.startsWith('data:image/') || !isCloudinaryEnabled()) {
    return trimmed;
  }

  ensureConfigured();

  try {
    const result = await cloudinary.uploader.upload(trimmed, {
      folder,
      resource_type: 'image',
      transformation: [{ quality: 'auto', fetch_format: 'auto' }]
    });
    return result.secure_url;
  } catch (err) {
    logger.error('Cloudinary upload failed', { error: err.message, folder });
    throw new Error('Failed to upload image to Cloudinary');
  }
};

module.exports = {
  cloudinary,
  isCloudinaryEnabled,
  uploadImageIfNeeded
};

