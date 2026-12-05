const { PrismaClient } = require('@prisma/client');
const { deactivateExpiredOffers, isOfferCurrentlyActive } = require('./productOffers.service');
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
  const parsedTotalStock = totalStock !== undefined && totalStock !== null && totalStock !== '' ? Number(totalStock) : 0;
  if (!Number.isInteger(parsedTotalStock) || parsedTotalStock < 0) {
    throw { status: 400, message: 'Total stock must be a non-negative integer.' };
  }
  const parsedPrice = parseFloat(price);
  const parsedReorderLevel = parseInt(reducedPrice, 10) || 0;
  const parsedWeight = Weight !== undefined && Weight !== null && Weight !== '' ? parseFloat(Weight) : null;

  if (!productCode || !productName || !brand || !Number.isFinite(parsedPrice) || parsedPrice < 0) {
    throw { status: 400, message: 'Product code, name, brand, and valid non-negative price are required.' };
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
      availability: parsedTotalStock === 0 ? 'Out of Stock' : (availability || 'In Stock'),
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

// Public customer storefront: published products across all sellers or scoped to one store (:sellerId)
const getAllProductsService = async (sellerId = null) => {
  await deactivateExpiredOffers();
  const parsedSellerId = sellerId ? parsePositiveInt(sellerId) : null;
  const products = await prisma.product.findMany({
    where: {
      isPublished: true,
      ...(parsedSellerId ? { sellerId: parsedSellerId } : {}),
    },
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
      productOffers: {
        where: { isActive: true },
      },
    },
    orderBy: { createdAt: 'desc' },
  });

  return products.map(normalizeProductInformation);
};

const getPublicStorefrontService = async (sellerId) => {
  const parsedSellerId = parsePositiveInt(sellerId);
  if (!parsedSellerId) {
    throw { status: 400, message: 'Invalid seller ID.' };
  }

  const [seller, businessProfile, products] = await Promise.all([
    prisma.userRegistration.findUnique({
      where: { id: parsedSellerId },
      select: { id: true, firstName: true, lastName: true, customerType: true },
    }),
    prisma.businessProfile.findUnique({
      where: { sellerId: parsedSellerId },
      select: { companyName: true, city: true, state: true, country: true, websiteUrl: true },
    }),
    getAllProductsService(parsedSellerId),
  ]);

  if (!seller || seller.customerType !== 'seller') {
    throw { status: 404, message: 'Seller storefront not found.' };
  }

  return {
    sellerId: parsedSellerId,
    storeName: businessProfile?.companyName || `${seller.firstName} ${seller.lastName}`.trim() || 'FashionFlair Store',
    location: [businessProfile?.city, businessProfile?.state].filter(Boolean).join(', '),
    websiteUrl: businessProfile?.websiteUrl || null,
    products,
  };
};

// Private seller management: strictly authenticated seller's own products (with optional backend pagination & search)
const getSellerProductsService = async (sellerId, { page, limit, search } = {}) => {
  await deactivateExpiredOffers();
  const hasPagination = page !== undefined || limit !== undefined;
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(100, Math.max(1, parseInt(limit, 10) || 10));
  const term = (search || '').trim();

  const where = {
    sellerId,
    ...(term
      ? {
          OR: [
            { productCode: { contains: term, mode: 'insensitive' } },
            { productName: { contains: term, mode: 'insensitive' } },
            { brand: { contains: term, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [products, totalRecords] = await Promise.all([
    prisma.product.findMany({
      where,
      include: {
        subcategory: true,
        mainCategory: true,
        productImages: true,
        productSizes: true,
        seoInformation: true,
        shippingInformation: true,
        categoryType: true,
        productOffers: { where: { isActive: true }, orderBy: { offerId: 'desc' } },
      },
      orderBy: { createdAt: 'desc' },
      ...(hasPagination ? { skip: (safePage - 1) * safeLimit, take: safeLimit } : {}),
    }),
    prisma.product.count({ where }),
  ]);

  const normalized = products.map(normalizeProductInformation);
  if (!hasPagination) {
    return normalized;
  }

  return {
    data: normalized,
    pagination: {
      currentPage: safePage,
      limit: safeLimit,
      totalRecords,
      totalPages: Math.max(1, Math.ceil(totalRecords / safeLimit)),
    },
  };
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
  await deactivateExpiredOffers();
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
      productOffers: {
        where: { isActive: true },
        orderBy: { offerId: 'desc' },
      },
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
    careInstructions, productCode, productName, brand, price, totalStock, stockQuantity,
    reorderLevel, availability, productDescription, weight, dimension,
    shippingClass, metaTitle, metaDescription, keywords, selectedSizes,
    sizeStockMapping, isPublished
  } = data;

  let parsedCategoryId = existing.categoryId;
  let parsedSubCategoryId = existing.subcategoryId;
  if (categoryId !== undefined || subCategoryId !== undefined) {
    const validated = await verifySellerCategoryOwnership(
      sellerId,
      categoryId !== undefined ? categoryId : existing.categoryId,
      subCategoryId !== undefined ? subCategoryId : existing.subcategoryId
    );
    parsedCategoryId = validated.parsedCategoryId;
    parsedSubCategoryId = validated.parsedSubCategoryId;
  }

  const parsedCategoryTypeId = categoryTypeId !== undefined
    ? (categoryTypeId !== null && categoryTypeId !== '' ? parsePositiveInt(categoryTypeId) : existing.categoryTypeId)
    : existing.categoryTypeId;

  const parsedPrice = price !== undefined && price !== null && price !== '' ? parseFloat(price) : existing.price;
  if (price !== undefined && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
    throw { status: 400, message: 'Price must be a valid non-negative number.' };
  }

  let nextTotalStock = existing.totalStock;
  let nextStockQty = existing.stockQuantity;
  if (totalStock !== undefined && totalStock !== null && totalStock !== '') {
    const parsed = parseInt(totalStock, 10);
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw { status: 400, message: 'Total stock must be a non-negative integer.' };
    }
    nextTotalStock = parsed;
    nextStockQty = stockQuantity !== undefined ? parseInt(stockQuantity, 10) : parsed;
  } else if (stockQuantity !== undefined && stockQuantity !== null && stockQuantity !== '') {
    const parsed = parseInt(stockQuantity, 10);
    if (!Number.isInteger(parsed) || parsed < 0) {
      throw { status: 400, message: 'Stock quantity must be a non-negative integer.' };
    }
    nextStockQty = parsed;
  }

  const parsedReorder = reorderLevel !== undefined && reorderLevel !== null && reorderLevel !== ''
    ? parseInt(reorderLevel, 10)
    : existing.reorderLevel;

  if (productCode && productCode !== existing.productCode) {
    const duplicateCode = await prisma.product.findFirst({
      where: { productCode, NOT: { productId: parsedProductId } },
    });
    if (duplicateCode) {
      throw { status: 400, message: 'A product with this product code already exists.' };
    }
  }

  const productUpdateData = {
    modifiedBy: String(sellerId),
    categoryId: parsedCategoryId,
    subcategoryId: parsedSubCategoryId,
    categoryTypeId: parsedCategoryTypeId,
  };
  if (productCode !== undefined && productCode !== '') productUpdateData.productCode = productCode;
  if (productName !== undefined && productName !== '') productUpdateData.productName = productName;
  if (productDescription !== undefined) productUpdateData.productDescription = productDescription;
  if (price !== undefined && Number.isFinite(parsedPrice)) productUpdateData.price = parsedPrice;
  if (totalStock !== undefined) productUpdateData.totalStock = nextTotalStock;
  if (totalStock !== undefined || stockQuantity !== undefined) productUpdateData.stockQuantity = nextStockQty;
  if (reorderLevel !== undefined && Number.isFinite(parsedReorder)) productUpdateData.reorderLevel = parsedReorder;
  if (availability !== undefined && availability !== '') productUpdateData.availability = availability;
  if (brand !== undefined && brand !== '') productUpdateData.brand = brand;
  if (materialType !== undefined) productUpdateData.materialType = materialType;
  if (typeof isPublished === 'boolean') productUpdateData.isPublished = isPublished;

  const updatedProduct = await prisma.product.update({
    where: { productId: parsedProductId },
    data: productUpdateData,
  });

  const existingSeoInformation = await prisma.sEOInformation.findFirst({
    where: { productId: parsedProductId },
    orderBy: { seoId: 'asc' },
  });
  const seoPatch = {};
  if (metaTitle !== undefined) seoPatch.metaTitle = metaTitle;
  if (metaDescription !== undefined) seoPatch.metaDescription = metaDescription;
  if (keywords !== undefined) seoPatch.keywords = keywords;
  if (returnPolicy !== undefined) seoPatch.returnPolicy = returnPolicy;
  if (careInstructions !== undefined) seoPatch.careInstructions = careInstructions;

  const updatedSeoInformation = Object.keys(seoPatch).length > 0
    ? (existingSeoInformation
        ? await prisma.sEOInformation.update({
            where: { seoId: existingSeoInformation.seoId },
            data: seoPatch,
          })
        : await prisma.sEOInformation.create({
            data: { productId: parsedProductId, ...seoPatch },
          }))
    : existingSeoInformation;

  const existingShippingInformation = await prisma.shippingInformation.findFirst({
    where: { productId: parsedProductId },
    orderBy: { shippingId: 'asc' },
  });
  const shippingPatch = {};
  if (weight !== undefined && weight !== null && weight !== '') {
    const parsedWeight = parseFloat(weight);
    if (Number.isFinite(parsedWeight)) shippingPatch.weight = parsedWeight;
  }
  if (dimension !== undefined) shippingPatch.dimensions = dimension;
  if (shippingClass !== undefined) shippingPatch.shippingClass = shippingClass;

  const updatedShippingInformation = Object.keys(shippingPatch).length > 0
    ? (existingShippingInformation
        ? await prisma.shippingInformation.update({
            where: { shippingId: existingShippingInformation.shippingId },
            data: shippingPatch,
          })
        : await prisma.shippingInformation.create({
            data: { productId: parsedProductId, ...shippingPatch },
          }))
    : existingShippingInformation;

  if (Array.isArray(selectedSizes) && typeof sizeStockMapping === 'object' && sizeStockMapping !== null) {
    await prisma.productSize.deleteMany({ where: { productId: parsedProductId } });

    const newSizes = selectedSizes.map((size) => ({
      productId: parsedProductId,
      sizeId: size,
      totalQuantity: Math.max(0, parseInt(sizeStockMapping[size], 10) || 0),
      stockQuantity: Math.max(0, parseInt(sizeStockMapping[size], 10) || 0),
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
  await deactivateExpiredOffers();
  const products = await prisma.product.findMany({
    where: { categoryTypeId: parseInt(categoryTypeId, 10), isPublished: true },
    include: {
      mainCategory: { select: { categoryId: true, categoryName: true } },
      subcategory: { select: { subCategoryId: true, subCategoryName: true } },
      categoryType: true,
      productImages: true,
      productOffers: {
        where: { isActive: true },
        orderBy: { offerId: 'desc' },
      },
    }
  });
  return products.map(normalizeProductInformation);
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

const getSellerOrdersService = async (sellerId, { page = 1, limit = 10, status = '', search = '' } = {}) => {
  const orderItems = await prisma.orderItem.findMany({
    where: {
      product: { sellerId },
      ...(status ? { itemStatus: status } : {}),
    },
    include: {
      product: {
        select: {
          productId: true,
          productCode: true,
          productName: true,
          brand: true,
          stockQuantity: true,
        },
      },
      order: {
        select: {
          orderId: true,
          createdAt: true,
          orderStatus: true,
          paymentStatus: true,
          paymentMethod: true,
          customer: { select: { firstName: true, lastName: true } },
          address: {
            select: { address: true, city: true, state: true, zipCode: true, phone: true, paymentMethod: true },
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
      orderStatus: item.itemStatus || item.order.orderStatus || 'PLACED',
      paymentStatus: item.order.paymentStatus || 'PENDING',
      paymentMethod: item.order.paymentMethod || item.order.address?.paymentMethod || 'ONLINE',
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
      remainingStock: item.product?.stockQuantity ?? 0,
      quantity: item.quantity,
      selectedSize: item.selectedSize || null,
      price: item.price,
      discountPrice: item.discountPrice,
      itemStatus: item.itemStatus || 'PLACED',
    });
    grouped.set(item.order.orderId, ord);
  }

  let allOrders = Array.from(grouped.values());
  const term = (search || '').trim().toLowerCase();
  if (term) {
    allOrders = allOrders.filter(
      (o) =>
        String(o.orderId).includes(term) ||
        o.customerName.toLowerCase().includes(term) ||
        o.items.some((i) => (i.productName || '').toLowerCase().includes(term) || (i.productCode || '').toLowerCase().includes(term))
    );
  }

  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
  const totalRecords = allOrders.length;
  const totalPages = Math.max(1, Math.ceil(totalRecords / safeLimit));
  const start = (safePage - 1) * safeLimit;
  const paginated = allOrders.slice(start, start + safeLimit);

  return {
    data: paginated,
    pagination: {
      currentPage: Math.min(safePage, totalPages),
      limit: safeLimit,
      totalRecords,
      totalPages,
    },
  };
};

const updateSellerOrderStatusService = async (orderId, sellerId, nextStatus) => {
  const parsedOrderId = parsePositiveInt(orderId);
  if (!parsedOrderId) {
    throw { status: 400, message: 'Invalid order ID.' };
  }

  const ALLOWED_STATUSES = ['PLACED', 'CONFIRMED', 'PACKED', 'SHIPPED', 'DELIVERED'];
  const normalized = String(nextStatus || '').trim().toUpperCase();
  if (!ALLOWED_STATUSES.includes(normalized)) {
    throw { status: 400, message: `Invalid status. Allowed: ${ALLOWED_STATUSES.join(', ')}` };
  }

  const order = await prisma.order.findUnique({
    where: { orderId: parsedOrderId },
    include: {
      items: {
        include: { product: { select: { sellerId: true } } },
      },
    },
  });

  if (!order) {
    throw { status: 404, message: 'Order not found.' };
  }

  const sellerItems = order.items.filter((i) => i.product && i.product.sellerId === sellerId);
  if (sellerItems.length === 0) {
    throw { status: 403, message: 'Access denied. You do not have items in this order.' };
  }

  if (order.orderStatus === 'CANCELLED') {
    throw { status: 400, message: 'Cannot update status of a cancelled order.' };
  }

  await prisma.$transaction(async (tx) => {
    await tx.orderItem.updateMany({
      where: {
        orderId: parsedOrderId,
        orderItemId: { in: sellerItems.map((i) => i.orderItemId) },
      },
      data: { itemStatus: normalized },
    });

    await tx.order.update({
      where: { orderId: parsedOrderId },
      data: { orderStatus: normalized },
    });
  });

  return { orderId: parsedOrderId, status: normalized, updatedItems: sellerItems.length };
};

const normalizeProductInformation = (product) => {
  const now = new Date();
  const activeOffers = (product.productOffers || []).filter((offer) => isOfferCurrentlyActive(offer, now));
  return {
    ...product,
    productOffers: activeOffers,
    seoInformation: product.seoInformation?.[0] || null,
    shippingInformation: product.shippingInformation?.[0] || null,
  };
};

module.exports = {
  createProductService,
  getAllProductsService,
  getPublicStorefrontService,
  getSellerProductsService,
  getProductByIdService,
  getProductByCodeService,
  updateProductService,
  deleteProductService,
  getProductsByCategoryTypeService,
  getSellerDashboardService,
  getSellerOrdersService,
  updateSellerOrderStatusService,
};
