const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const parsePositiveInt = (val) => {
  const parsed = parseInt(val, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const verifySellerCategoryOwnership = async (sellerId, categoryId, subCategoryId) => {
  const parsedCategoryId = parsePositiveInt(categoryId);
  if (!parsedCategoryId) {
    throw { status: 400, message: 'Valid main category ID is required.' };
  }

  const mainCategory = await prisma.mainCategory.findUnique({
    where: { categoryId: parsedCategoryId },
  });

  if (!mainCategory) {
    throw { status: 404, message: 'Selected main category not found.' };
  }

  if (mainCategory.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. Selected main category does not belong to your seller account.' };
  }

  let parsedSubCategoryId = null;
  if (subCategoryId !== undefined && subCategoryId !== null && subCategoryId !== '') {
    parsedSubCategoryId = parsePositiveInt(subCategoryId);
    if (!parsedSubCategoryId) {
      throw { status: 400, message: 'Invalid subcategory ID.' };
    }

    const subCategory = await prisma.subCategory.findUnique({
      where: { subCategoryId: parsedSubCategoryId },
    });

    if (!subCategory) {
      throw { status: 404, message: 'Selected subcategory not found.' };
    }

    if (subCategory.sellerId !== sellerId) {
      throw { status: 403, message: 'Access denied. Selected subcategory does not belong to your seller account.' };
    }

    if (subCategory.categoryId !== parsedCategoryId) {
      throw { status: 400, message: 'Selected subcategory does not belong to the selected main category.' };
    }
  }

  return { parsedCategoryId, parsedSubCategoryId };
};

const createProductService = async (productData, sellerId) => {
  const {
    categoryId, subCategoryId, categoryTypeId, materialType, returnPolicy,
    careInstructions, productCode, productName, brand, price, totalStock,
    reducedPrice, availability, productDescription, Weight, Dimension,
    ShippingClass, metaTitle, metaDescription, keywords, selectedSizes,
    sizeStockMapping, isPublished
  } = productData;

  const { parsedCategoryId, parsedSubCategoryId } = await verifySellerCategoryOwnership(
    sellerId,
    categoryId,
    subCategoryId
  );

  const parsedCategoryTypeId = parsePositiveInt(categoryTypeId);
  const parsedTotalStock = parseInt(totalStock, 10) || 0;
  const parsedPrice = parseFloat(price);
  const parsedReorderLevel = parseInt(reducedPrice, 10) || 0;
  const parsedWeight = Weight !== undefined && Weight !== null && Weight !== '' ? parseFloat(Weight) : null;

  if (!productCode || !productName || !brand || !Number.isFinite(parsedPrice)) {
    throw { status: 400, message: 'Product code, name, brand, and valid price are required.' };
  }

  const existingProductCode = await prisma.product.findFirst({ where: { productCode } });
  if (existingProductCode) {
    throw { status: 400, message: 'A product code already exists.', errorType: 'productExists' };
  }

  const newProduct = await prisma.product.create({
    data: {
      sellerId,
      productCode,
      productName,
      productDescription: productDescription || '',
      price: parsedPrice,
      totalStock: parsedTotalStock,
      stockQuantity: parsedTotalStock,
      reorderLevel: parsedReorderLevel,
      availability: availability || 'In Stock',
      brand,
      materialType: materialType || null,
      isPublished: isPublished !== false,
      createdBy: String(sellerId),
      modifiedBy: String(sellerId),
      categoryId: parsedCategoryId,
      subcategoryId: parsedSubCategoryId,
      categoryTypeId: parsedCategoryTypeId,
    }
  });

  const seoInformation = await prisma.sEOInformation.create({
    data: {
      productId: newProduct.productId,
      metaTitle: metaTitle || null,
      metaDescription: metaDescription || null,
      keywords: keywords || null,
      returnPolicy: returnPolicy || null,
      careInstructions: careInstructions || null,
    }
  });

  const shippingInformation = await prisma.shippingInformation.create({
    data: {
      productId: newProduct.productId,
      weight: Number.isFinite(parsedWeight) ? parsedWeight : null,
      dimensions: Dimension || null,
      shippingClass: ShippingClass || null,
    }
  });

  if (Array.isArray(selectedSizes) && typeof sizeStockMapping === 'object' && sizeStockMapping !== null) {
    const productSizes = selectedSizes.map((size) => ({
      productId: newProduct.productId,
      sizeId: size,
      totalQuantity: parseInt(sizeStockMapping[size], 10) || 0,
      stockQuantity: parseInt(sizeStockMapping[size], 10) || 0,
    }));

    if (productSizes.length > 0) {
      await prisma.productSize.createMany({ data: productSizes, skipDuplicates: true });
    }
  }

  return { newProduct, seoInformation, shippingInformation };
};

// Public customer storefront: all published products across sellers (no private seller metadata)
const getAllProductsService = async () => {
  const products = await prisma.product.findMany({
    where: { isPublished: true },
    include: {
      subcategory: {
        select: { subCategoryId: true, subCategoryName: true, categoryId: true, categoryTypeId: true },
      },
      mainCategory: {
        select: { categoryId: true, categoryName: true },
      },
      productImages: true,
      productSizes: true,
      seoInformation: true,
      shippingInformation: true,
      categoryType: true,
      productOffers: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  return products.map(normalizeProductInformation);
};

// Private seller management: strictly authenticated seller's own products
const getSellerProductsService = async (sellerId) => {
  const products = await prisma.product.findMany({
    where: { sellerId },
    include: {
      subcategory: true,
      mainCategory: true,
      productImages: true,
      productSizes: true,
      seoInformation: true,
      shippingInformation: true,
      categoryType: true,
      productOffers: true,
    },
    orderBy: { createdAt: 'desc' },
  });

  return products.map(normalizeProductInformation);
};

// Private seller single product lookup with ownership verification
const getProductByIdService = async (id, sellerId) => {
  const parsedId = parsePositiveInt(id);
  if (!parsedId) {
    throw { status: 400, message: 'Invalid product ID' };
  }

  const product = await prisma.product.findUnique({
    where: { productId: parsedId },
    include: {
      seoInformation: true,
      shippingInformation: true,
      categoryType: true,
      mainCategory: true,
      subcategory: true,
      productSizes: true,
      productImages: true,
      productOffers: true,
    }
  });

  if (!product) {
    throw { status: 404, message: 'Product not found', noProductData: true };
  }

  if (product.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. You do not own this product.' };
  }

  return normalizeProductInformation({
    ...product,
    productImages: product.productImages.map((img) => ({
      ...img,
      images: img.images ? img.images.toString('base64') : null
    })),
  });
};

// Public storefront lookup by productCode
const getProductByCodeService = async (productCode) => {
  const product = await prisma.product.findFirst({
    where: { productCode, isPublished: true },
    include: {
      seoInformation: true,
      shippingInformation: true,
      categoryType: true,
      mainCategory: true,
      subcategory: true,
      productSizes: true,
      productImages: true,
      productOffers: true,
    }
  });

  if (!product) return null;

  return normalizeProductInformation({
    ...product,
    productImages: product.productImages.map((img) => ({
      ...img,
      images: img.images ? img.images.toString('base64') : null
    }))
  });
};

const updateProductService = async (productId, data, sellerId) => {
  const parsedProductId = parsePositiveInt(productId);
  if (!parsedProductId) {
    throw { status: 400, message: 'Invalid product ID' };
  }

  const existing = await prisma.product.findUnique({
    where: { productId: parsedProductId },
  });

  if (!existing) {
    throw { status: 404, message: 'Product not found' };
  }

  if (existing.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. You do not own this product.' };
  }

  const {
    categoryId, subCategoryId, categoryTypeId, materialType, returnPolicy,
    careInstructions, productCode, productName, brand, price, totalStock,
    reorderLevel, availability, productDescription, weight, dimension,
    shippingClass, metaTitle, metaDescription, keywords, selectedSizes,
    sizeStockMapping, isPublished
  } = data;

  const { parsedCategoryId, parsedSubCategoryId } = await verifySellerCategoryOwnership(
    sellerId,
    categoryId !== undefined ? categoryId : existing.categoryId,
    subCategoryId !== undefined ? subCategoryId : existing.subcategoryId
  );

  const parsedCategoryTypeId = categoryTypeId !== undefined && categoryTypeId !== null && categoryTypeId !== ''
    ? parsePositiveInt(categoryTypeId)
    : existing.categoryTypeId;

  const parsedTotalStock = totalStock !== undefined ? parseInt(totalStock, 10) : existing.totalStock;
  const parsedPrice = price !== undefined ? parseFloat(price) : existing.price;
  const parsedReorder = reorderLevel !== undefined ? parseInt(reorderLevel, 10) : existing.reorderLevel;
  const parsedWeight = weight !== undefined && weight !== null && weight !== '' ? parseFloat(weight) : null;

  if (productCode && productCode !== existing.productCode) {
    const duplicateCode = await prisma.product.findFirst({
      where: { productCode, NOT: { productId: parsedProductId } },
    });
    if (duplicateCode) {
      throw { status: 400, message: 'A product with this product code already exists.' };
    }
  }

  const updatedProduct = await prisma.product.update({
    where: { productId: parsedProductId },
    data: {
      productCode: productCode || existing.productCode,
      productName: productName || existing.productName,
      productDescription: productDescription !== undefined ? productDescription : existing.productDescription,
      price: Number.isFinite(parsedPrice) ? parsedPrice : existing.price,
      totalStock: Number.isFinite(parsedTotalStock) ? parsedTotalStock : existing.totalStock,
      stockQuantity: Number.isFinite(parsedTotalStock) ? parsedTotalStock : existing.stockQuantity,
      reorderLevel: Number.isFinite(parsedReorder) ? parsedReorder : existing.reorderLevel,
      availability: availability || existing.availability,
      brand: brand || existing.brand,
      materialType: materialType !== undefined ? materialType : existing.materialType,
      isPublished: typeof isPublished === 'boolean' ? isPublished : existing.isPublished,
      modifiedBy: String(sellerId),
      categoryId: parsedCategoryId,
      subcategoryId: parsedSubCategoryId,
      categoryTypeId: parsedCategoryTypeId,
    }
  });

  const existingSeoInformation = await prisma.sEOInformation.findFirst({
    where: { productId: parsedProductId },
    orderBy: { seoId: 'asc' },
  });
  const updatedSeoInformation = existingSeoInformation
    ? await prisma.sEOInformation.update({
        where: { seoId: existingSeoInformation.seoId },
        data: { metaTitle, metaDescription, keywords, returnPolicy, careInstructions },
      })
    : await prisma.sEOInformation.create({
        data: { productId: parsedProductId, metaTitle, metaDescription, keywords, returnPolicy, careInstructions },
      });

  const existingShippingInformation = await prisma.shippingInformation.findFirst({
    where: { productId: parsedProductId },
    orderBy: { shippingId: 'asc' },
  });
  const shippingData = {
    weight: Number.isFinite(parsedWeight) ? parsedWeight : null,
    dimensions: dimension || null,
    shippingClass: shippingClass || null,
  };
  const updatedShippingInformation = existingShippingInformation
    ? await prisma.shippingInformation.update({
        where: { shippingId: existingShippingInformation.shippingId },
        data: shippingData,
      })
    : await prisma.shippingInformation.create({
        data: { productId: parsedProductId, ...shippingData },
      });

  if (Array.isArray(selectedSizes) && typeof sizeStockMapping === 'object' && sizeStockMapping !== null) {
    await prisma.productSize.deleteMany({ where: { productId: parsedProductId } });

    const newSizes = selectedSizes.map((size) => ({
      productId: parsedProductId,
      sizeId: size,
      totalQuantity: parseInt(sizeStockMapping[size], 10) || 0,
      stockQuantity: parseInt(sizeStockMapping[size], 10) || 0,
    }));

    if (newSizes.length > 0) {
      await prisma.productSize.createMany({ data: newSizes, skipDuplicates: true });
    }
  }

  return { updatedProduct, updatedSeoInformation, updatedShippingInformation };
};

const deleteProductService = async (productId, sellerId) => {
  const parsedProductId = parsePositiveInt(productId);
  if (!parsedProductId) {
    throw { status: 400, message: 'Invalid product ID' };
  }

  const existing = await prisma.product.findUnique({
    where: { productId: parsedProductId },
  });

  if (!existing) {
    throw { status: 404, message: 'Product not found' };
  }

  if (existing.sellerId !== sellerId) {
    throw { status: 403, message: 'Access denied. You do not own this product.' };
  }

  const orderCount = await prisma.orderItem.count({
    where: { productId: parsedProductId },
  });

  if (orderCount > 0) {
    throw {
      status: 400,
      message: 'Cannot delete a product that already has customer orders. Unpublish it instead.',
    };
  }

  await prisma.$transaction(async (tx) => {
    await tx.addToCart.deleteMany({ where: { productId: parsedProductId } });
    await tx.customerSavedOrder.deleteMany({ where: { productId: parsedProductId } });
    await tx.productOffer.deleteMany({ where: { productId: parsedProductId } });
    await tx.productImage.deleteMany({ where: { productId: parsedProductId } });
    await tx.productSize.deleteMany({ where: { productId: parsedProductId } });
    await tx.sEOInformation.deleteMany({ where: { productId: parsedProductId } });
    await tx.shippingInformation.deleteMany({ where: { productId: parsedProductId } });
    await tx.product.delete({ where: { productId: parsedProductId } });
  });

  return { deleted: true, productId: parsedProductId };
};

// Public storefront category type listing
const getProductsByCategoryTypeService = async (categoryTypeId) => {
  return await prisma.product.findMany({
    where: { categoryTypeId: parseInt(categoryTypeId, 10), isPublished: true },
    include: {
      mainCategory: { select: { categoryId: true, categoryName: true } },
      subcategory: { select: { subCategoryId: true, subCategoryName: true } },
      categoryType: true,
      productImages: true,
      productOffers: true,
    }
  });
};

// Real seller-scoped dashboard analytics & recent orders
const getSellerDashboardService = async (sellerId) => {
  const [products, mainCategoryCount, subCategoryCount, orderItems] = await Promise.all([
    prisma.product.findMany({
      where: { sellerId },
      include: {
        mainCategory: { select: { categoryName: true } },
        productImages: { take: 1, select: { imageUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.mainCategory.count({ where: { sellerId } }),
    prisma.subCategory.count({ where: { sellerId } }),
    prisma.orderItem.findMany({
      where: { product: { sellerId } },
      include: {
        product: {
          select: {
            productId: true,
            productName: true,
            productCode: true,
            mainCategory: { select: { categoryName: true } },
          },
        },
        order: {
          select: {
            orderId: true,
            createdAt: true,
            customer: { select: { firstName: true, lastName: true } },
            address: { select: { paymentMethod: true, city: true, state: true } },
          },
        },
      },
      orderBy: { orderId: 'desc' },
    }),
  ]);

  const totalProducts = products.length;
  const totalStock = products.reduce((sum, p) => sum + (Number(p.stockQuantity) || 0), 0);
  const lowStockProducts = products.filter((p) => (Number(p.stockQuantity) || 0) <= (Number(p.reorderLevel) || 5));
  const outOfStockCount = products.filter((p) => (Number(p.stockQuantity) || 0) <= 0).length;

  const orderMap = new Map();
  const productSalesMap = new Map();
  const categoryBreakdownMap = new Map();
  const monthlySalesMap = new Map();

  let totalRevenue = 0;
  let totalUnitsSold = 0;

  for (const item of orderItems) {
    const unitPrice = Number(item.discountPrice || item.price || 0);
    const qty = Number(item.quantity) || 1;
    const lineTotal = unitPrice * qty;
    totalRevenue += lineTotal;
    totalUnitsSold += qty;

    if (item.order) {
      const existingOrder = orderMap.get(item.order.orderId) || {
        orderId: item.order.orderId,
        createdAt: item.order.createdAt,
        customerName: item.order.customer
          ? `${item.order.customer.firstName} ${item.order.customer.lastName}`.trim()
          : 'Customer',
        paymentMethod: item.order.address?.paymentMethod || 'N/A',
        location: item.order.address ? `${item.order.address.city}, ${item.order.address.state}` : '',
        itemsCount: 0,
        sellerRevenue: 0,
        products: [],
      };
      existingOrder.itemsCount += qty;
      existingOrder.sellerRevenue = Number((existingOrder.sellerRevenue + lineTotal).toFixed(2));
      existingOrder.products.push(item.product?.productName || 'Product');
      orderMap.set(item.order.orderId, existingOrder);

      if (item.order.createdAt) {
        const dt = new Date(item.order.createdAt);
        const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
        const label = dt.toLocaleString('en-US', { month: 'short', year: '2-digit' });
        const cur = monthlySalesMap.get(key) || { label, revenue: 0 };
        cur.revenue = Number((cur.revenue + lineTotal).toFixed(2));
        monthlySalesMap.set(key, cur);
      }
    }

    if (item.product) {
      const prodStat = productSalesMap.get(item.product.productId) || {
        productId: item.product.productId,
        productName: item.product.productName,
        productCode: item.product.productCode,
        sold: 0,
        revenue: 0,
      };
      prodStat.sold += qty;
      prodStat.revenue = Number((prodStat.revenue + lineTotal).toFixed(2));
      productSalesMap.set(item.product.productId, prodStat);
    }
  }

  for (const prod of products) {
    const catName = prod.mainCategory?.categoryName || 'Uncategorized';
    categoryBreakdownMap.set(catName, (categoryBreakdownMap.get(catName) || 0) + 1);
  }

  const recentOrders = Array.from(orderMap.values()).slice(0, 10);
  const topProducts = Array.from(productSalesMap.values())
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, 5);
  const monthlySales = Array.from(monthlySalesMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);
  const categoryBreakdown = Array.from(categoryBreakdownMap.entries()).map(([category, count]) => ({
    category,
    count,
  }));

  return {
    summary: {
      totalProducts,
      mainCategoryCount,
      subCategoryCount,
      totalStock,
      lowStockCount: lowStockProducts.length,
      outOfStockCount,
      totalOrders: orderMap.size,
      totalUnitsSold,
      totalRevenue: Number(totalRevenue.toFixed(2)),
    },
    recentOrders,
    topProducts,
    lowStockProducts: lowStockProducts.slice(0, 8).map((p) => ({
      productId: p.productId,
      productCode: p.productCode,
      productName: p.productName,
      stockQuantity: p.stockQuantity,
      reorderLevel: p.reorderLevel,
      availability: p.availability,
    })),
    monthlySales,
    categoryBreakdown,
  };
};

const getSellerOrdersService = async (sellerId) => {
  const orderItems = await prisma.orderItem.findMany({
    where: { product: { sellerId } },
    include: {
      product: {
        select: {
          productId: true,
          productCode: true,
          productName: true,
          brand: true,
        },
      },
      order: {
        select: {
          orderId: true,
          createdAt: true,
          customer: { select: { firstName: true, lastName: true, email: true } },
          address: {
            select: { address: true, city: true, state: true, zipCode: true, paymentMethod: true },
          },
        },
      },
    },
    orderBy: { orderId: 'desc' },
  });

  const grouped = new Map();
  for (const item of orderItems) {
    if (!item.order) continue;
    const ord = grouped.get(item.order.orderId) || {
      orderId: item.order.orderId,
      createdAt: item.order.createdAt,
      customerName: item.order.customer
        ? `${item.order.customer.firstName} ${item.order.customer.lastName}`.trim()
        : 'Customer',
      address: item.order.address,
      items: [],
      sellerTotal: 0,
    };
    const lineTotal = Number(item.discountPrice || item.price || 0) * (Number(item.quantity) || 1);
    ord.sellerTotal = Number((ord.sellerTotal + lineTotal).toFixed(2));
    ord.items.push({
      orderItemId: item.orderItemId,
      productId: item.productId,
      productCode: item.product?.productCode,
      productName: item.product?.productName,
      quantity: item.quantity,
      price: item.price,
      discountPrice: item.discountPrice,
    });
    grouped.set(item.order.orderId, ord);
  }

  return Array.from(grouped.values());
};

const normalizeProductInformation = (product) => ({
  ...product,
  seoInformation: product.seoInformation?.[0] || null,
  shippingInformation: product.shippingInformation?.[0] || null,
});

module.exports = {
  createProductService,
  getAllProductsService,
  getSellerProductsService,
  getProductByIdService,
  getProductByCodeService,
  updateProductService,
  deleteProductService,
  getProductsByCategoryTypeService,
  getSellerDashboardService,
  getSellerOrdersService,
};
