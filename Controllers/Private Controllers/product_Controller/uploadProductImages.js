const { PrismaClient } = require('@prisma/client');
const fs = require('fs');
const path = require('path');
const prisma = new PrismaClient();

const uploadProductImage = async (req, res) => {
  try {
    const rawProductId = Array.isArray(req.body.productId) ? req.body.productId[0] : req.body.productId;
    const parsedProductId = parseInt(rawProductId, 10);
    const sellerId = req.userId;
    const titles = req.body;

    if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
      return res.status(400).json({ message: 'Valid Product ID is required' });
    }

    const product = await prisma.product.findUnique({
      where: { productId: parsedProductId },
      select: { productId: true, sellerId: true },
    });

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (product.sellerId !== sellerId) {
      return res.status(403).json({ message: 'Access denied. You do not own this product.' });
    }

    if (!req.files || Object.keys(req.files).length === 0) {
      return res.status(400).json({ message: 'No image files provided' });
    }

    const productDirectoryPath = path.join(__dirname, '../../../assets/Product Image', String(parsedProductId));

    if (!fs.existsSync(productDirectoryPath)) {
      fs.mkdirSync(productDirectoryPath, { recursive: true });
    }

    const savedImages = [];

    for (let i = 1; i <= 5; i++) {
      const fileKey = `Image${i}`;
      const titleKey = `Image_Title${i}`;

      if (req.files[fileKey]) {
        const file = req.files[fileKey][0];
        const safeName = path.basename(file.originalname);
        const filePath = path.join(productDirectoryPath, safeName);

        fs.writeFileSync(filePath, file.buffer);

        const imageUrl = `/assets/Product Image/${parsedProductId}/${safeName}`;
        const imageTitle = titles[titleKey] || safeName;

        const productImage = await prisma.productImage.create({
          data: {
            productId: parsedProductId,
            imageName: safeName,
            imageTitle,
            images: file.buffer,
            imageUrl,
            createdBy: sellerId,
            modifiedBy: sellerId,
          },
        });

        savedImages.push(productImage);
      }
    }

    res.status(201).json({
      message: 'Product images uploaded and saved successfully',
      savedImages,
    });
  } catch (error) {
    console.error('Error during file upload:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

const getProductImageById = async (req, res) => {
  try {
    const parsedProductId = parseInt(req.params.id, 10);

    if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
      return res.status(400).json({ message: 'Valid Product ID is required' });
    }

    const product = await prisma.product.findUnique({
      where: { productId: parsedProductId },
      select: { productId: true, sellerId: true },
    });

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (product.sellerId !== req.userId) {
      return res.status(403).json({ message: 'Access denied. You do not own this product.' });
    }

    const productImages = await prisma.productImage.findMany({
      where: { productId: parsedProductId },
    });

    const productImagesWithBase64 = productImages.map((image) => ({
      ...image,
      images: image.images ? Buffer.from(image.images).toString('base64') : null,
    }));

    res.status(200).json({
      message: productImages.length > 0
        ? 'Product images retrieved successfully'
        : 'No images found for the given product ID',
      productImages: productImagesWithBase64,
      noImagesFound: productImages.length === 0,
    });
  } catch (error) {
    console.error('Error retrieving product images:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

module.exports = {
  uploadProductImage,
  getProductImageById,
};
