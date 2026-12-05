const service = require('../../../Services/Private Services/category_Service/mainCategories.service');

const getMainCategories = async (req, res) => {
  try {
    const sellerId = req.userId;
    const limit = parseInt(req.query.limit, 10) || 10;
    const offset = parseInt(req.query.offset, 10) || 0;
    const page = req.query.page ? parseInt(req.query.page, 10) : null;
    const search = req.query.search || '';

    const { categories, total, pagination } = await service.findAllMainCategories(sellerId, {
      limit,
      offset,
      page,
      search,
    });

    res.status(200).json({
      success: true,
      data: categories,
      total,
      limit,
      offset,
      pagination,
      noMainCategory: categories.length === 0,
    });
  } catch (err) {
    console.error('Error fetching main categories:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
  }
};

const getMainCategoryWithDetails = async (req, res) => {
  const { id } = req.params;
  try {
    const mainCategory = await service.findMainCategoryByIdWithDetails(id, req.userId);
    res.status(200).json(mainCategory);
  } catch (err) {
    console.error('Error fetching main category details:', err);
    res.status(err.status || 500).json({ message: err.message || 'Internal server error' });
  }
};

const mainCategories = async (req, res) => {
  const { MainCategoryName, Main_Description } = req.body;
  try {
    if (typeof MainCategoryName !== 'string' || !MainCategoryName.trim()) {
      return res.status(400).json({ message: 'Main category name is required' });
    }

    const sellerId = req.userId;
    const existingCategory = await service.findMainCategoryByNameForSeller(MainCategoryName, sellerId);
    if (existingCategory) {
      return res.status(400).json({ error: 'Main category name already exists', message: 'Main category name already exists' });
    }

    const newCategory = await service.createMainCategory(MainCategoryName, Main_Description, sellerId);
    res.status(201).json({ message: 'Main category successfully inserted', category: newCategory });
  } catch (err) {
    console.error('Error creating main category:', err);
    if (err.code === 'P2002') {
      return res.status(400).json({ error: 'Main category name already exists', message: 'Main category name already exists' });
    }
    res.status(err.status || 500).json({ error: 'Internal server error', message: err.message || 'Internal server error' });
  }
};

const updateMainCategoryById = async (req, res) => {
  const { id } = req.params;
  const { categoryName, description } = req.body;
  try {
    const updatedCategory = await service.updateMainCategoryById(id, categoryName, description, req.userId);
    res.status(200).json({ message: 'Main category updated successfully', updatedCategory });
  } catch (err) {
    console.error('Error updating main category:', err);
    res.status(err.status || 500).json({ error: err.message || 'Error updating main category', message: err.message || 'Error updating main category' });
  }
};

const deleteMainCategory = async (req, res) => {
  const { id } = req.params;
  try {
    await service.deleteMainCategoryWithOwnership(id, req.userId);
    res.status(200).json({ message: 'Main category and its subcategories successfully deleted', deletedSuccess: true });
  } catch (err) {
    console.error('Error deleting main category:', err);
    res.status(err.status || 500).json({ error: err.message || 'Internal server error', message: err.message || 'Internal server error' });
  }
};

const getMainCategoryBySubCategory = async (req, res) => {
  try {
    const rows = await service.findPublicMainCategoryBySubCategory();
    res.status(200).json(rows);
  } catch (err) {
    console.error('Error fetching public storefront categories:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = {
  getMainCategories,
  mainCategories,
  getMainCategoryWithDetails,
  updateMainCategoryById,
  deleteMainCategory,
  getMainCategoryBySubCategory,
};
