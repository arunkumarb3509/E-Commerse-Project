const service = require('../../../Services/Private Services/category_Service/mainCategories.service');

// const getMainCategories = async (req, res) => {
//   try {
//     const categories = await service.findAllMainCategories();
//     if (categories.length === 0) {
//       return res.status(404).json({ message: 'No main categories found', noMainCategory: true });
//     }
//     res.status(200).json(categories);
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ error: 'Internal server error' });
//   }
// };

const getMainCategories = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;  // default 10
    const offset = parseInt(req.query.offset) || 0;

    const { categories, total } = await service.findAllMainCategories(limit, offset);

    if (categories.length === 0) {
      return res.status(404).json({ message: 'No main categories found', noMainCategory: true });
    }

    res.status(200).json({
      data: categories,
      total,
      limit,
      offset
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
};


const getMainCategoryWithDetails = async (req, res) => {
  const { id } = req.params;
  try {
    const mainCategory = await service.findMainCategoryByIdWithDetails(id);
    if (!mainCategory) {
      return res.status(404).json({ message: 'Main category not found' });
    }
    res.status(200).json(mainCategory);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const mainCategories = async (req, res) => {
  const { MainCategoryName, Main_Description } = req.body;
  try {
    const existingCategory = await service.findMainCategoryByName(MainCategoryName);
    if (existingCategory) {
      return res.status(400).json({ error: 'Main category name already exists' });
    }

    const newCategory = await service.createMainCategory(MainCategoryName, Main_Description);
    res.status(201).json({ message: 'Main category successfully inserted', category: newCategory });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const updateMainCategoryById = async (req, res) => {
  const { id } = req.params;
  const { categoryName, description } = req.body;
  try {
    const updatedCategory = await service.updateMainCategoryById(id, categoryName, description);
    res.status(200).json({ message: 'Main category updated successfully', updatedCategory });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Error updating main category' });
  }
};

const deleteMainCategory = async (req, res) => {
  const { id } = req.params;
  try {
    await service.deleteSubCategoriesByMainCategoryId(id);
    await service.deleteMainCategoryById(id);
    res.status(200).json({ message: 'Main category and its subcategories successfully deleted', deletedSuccess: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const findMainCategoryBySubCategory = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id || isNaN(Number(id))) {
      return res.status(400).json({
        success: false,
        message: 'Valid Main Category ID is required'
      });
    }

    const result = await service.findMainCategoryBySubCategory(id);

    return res.status(200).json({
      success: true,
      message: 'Subcategories fetched successfully',
      data: result
    });

  } catch (error) {
    console.error('Find Subcategory Error:', error);

    return res.status(500).json({
      success: false,
      message: 'Failed to fetch subcategories',
      error: error.message
    });
  }
};


module.exports = {
  getMainCategories,
  mainCategories,
  getMainCategoryWithDetails,
  updateMainCategoryById,
  deleteMainCategory,
  findMainCategoryBySubCategory
};
