const service = require('../../../Services/Private Services/category_Service/subCategories.service');

const subCategories = async (req, res) => {
  try {
    const sellerId = req.userId;
    const { MainCategoryId, SubCategoryName, CategoryTypeId, Sub_Description } = req.body;
    const Image = req.file;

    if (!MainCategoryId || !SubCategoryName || !SubCategoryName.trim() || !CategoryTypeId) {
      return res.status(400).json({ message: 'Main Category ID, Sub Category Name, and Category Type ID are required' });
    }

    const mainCategory = await service.validateMainCategory(MainCategoryId, sellerId);

    const categoryTypeExists = await service.validateCategoryType(CategoryTypeId);
    if (!categoryTypeExists) {
      return res.status(404).json({ message: 'Category Type not found' });
    }

    let imageBuffer = null;
    if (Image) {
      const result = service.saveImageToFileSystem(Image);
      imageBuffer = result.imageBuffer;
    }

    const newSubCategory = await service.createSubCategory({
      sellerId,
      subCategoryName: SubCategoryName.trim(),
      description: Sub_Description || null,
      images: imageBuffer,
      categoryId: mainCategory.categoryId,
      categoryTypeId: parseInt(CategoryTypeId, 10),
    });

    res.status(201).json({
      message: 'SubCategory created successfully',
      subCategory: newSubCategory,
    });
  } catch (error) {
    console.error('Error creating subcategory:', error);
    res.status(error.status || 500).json({ message: error.message || 'Internal server error' });
  }
};

const updateSubCategoryById = async (req, res) => {
  const { id } = req.params;
  const { name, description, mainCategoryId, categoryTypeId } = req.body;

  try {
    const sellerId = req.userId;
    const parsedMainCategoryId = parseInt(mainCategoryId, 10);

    if (isNaN(parsedMainCategoryId)) {
      return res.status(400).json({ error: 'Main Category ID must be a valid number', message: 'Main Category ID must be a valid number' });
    }

    const updateData = {
      subCategoryName: typeof name === 'string' && name.trim() ? name.trim() : undefined,
      description: description !== undefined ? description : undefined,
      categoryId: parsedMainCategoryId,
    };

    if (categoryTypeId !== undefined && categoryTypeId !== null && categoryTypeId !== '') {
      const parsedTypeId = parseInt(categoryTypeId, 10);
      if (!Number.isInteger(parsedTypeId) || parsedTypeId <= 0) {
        return res.status(400).json({ message: 'Invalid Category Type ID' });
      }
      updateData.categoryTypeId = parsedTypeId;
    }

    const updatedSubCategory = await service.updateSubCategory(id, updateData, sellerId);

    res.status(200).json({
      message: 'Subcategory updated successfully',
      updatedSubCategory,
    });
  } catch (err) {
    console.error('Error updating subcategory:', err);
    res.status(err.status || 500).json({ error: err.message || 'Error updating subcategory', message: err.message || 'Error updating subcategory' });
  }
};

const getSubcategories = async (req, res) => {
  try {
    const sellerId = req.userId;
    const hasPagination = req.query.page !== undefined || req.query.limit !== undefined;
    const result = await service.findAllSubCategories(sellerId, {
      page: req.query.page,
      limit: req.query.limit,
      search: req.query.search,
    });

    const list = hasPagination ? result.rows : result;
    const subCategoriesWithBase64Images = list.map((s) => ({
      ...s,
      mainCategoryName: s.mainCategory?.categoryName || '',
      categoryTypeName: s.categoryType?.typeName || '',
      images: s.images ? Buffer.from(s.images).toString('base64') : null,
    }));

    if (hasPagination) {
      return res.status(200).json({
        success: true,
        data: subCategoriesWithBase64Images,
        pagination: result.pagination,
      });
    }

    res.status(200).json(subCategoriesWithBase64Images);
  } catch (err) {
    console.error('Error fetching subcategories:', err);
    res.status(err.status || 500).json({ error: 'Internal server error' });
  }
};

const getSubcategoriesById = async (req, res) => {
  const { id } = req.params;
  try {
    const subCategory = await service.findSubCategoryById(id, req.userId);
    res.status(200).json(subCategory);
  } catch (err) {
    console.error('Error fetching subcategory by ID:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
  }
};

const deleteSubCategoryById = async (req, res) => {
  const { id } = req.params;
  try {
    await service.deleteSubCategoryWithOwnership(id, req.userId);
    res.status(200).json({ message: 'Subcategory deleted successfully', deletedSuccess: true });
  } catch (err) {
    console.error('Error deleting subcategory:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
  }
};

const getCategoryTypes = async (req, res) => {
  try {
    const categoryTypes = await service.findAllCategoryTypes();
    if (categoryTypes.length === 0) {
      return res.status(200).json([]);
    }

    res.status(200).json(categoryTypes);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = {
  subCategories,
  getSubcategoriesById,
  getSubcategories,
  updateSubCategoryById,
  deleteSubCategoryById,
  getCategoryTypes,
};
