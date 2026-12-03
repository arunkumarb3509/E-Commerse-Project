const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const businessProfile = async (req, res) => {
  const sellerId = req.userId;
  const {
    companyName, companyOwnerName, email, whatsappnumber, websiteUrl,
    streetAddress, city, country, state, zipcode, phone
  } = req.body;

  try {
    const profile = await prisma.businessProfile.upsert({
      where: { sellerId },
      create: {
        sellerId,
        companyName,
        companyOwnerName,
        email,
        whatsappNumber: whatsappnumber || null,
        websiteUrl: websiteUrl || null,
        streetAddress,
        city,
        country,
        state,
        zipcode: String(zipcode),
        phone: phone ? String(phone) : null,
      },
      update: {
        companyName,
        companyOwnerName,
        email,
        whatsappNumber: whatsappnumber || null,
        websiteUrl: websiteUrl || null,
        streetAddress,
        city,
        country,
        state,
        zipcode: String(zipcode),
        phone: phone ? String(phone) : null,
      },
    });

    res.status(201).json({
      message: 'Business profile saved successfully',
      createdBusinesssProfile: true,
      profile,
    });
  } catch (error) {
    console.error('Business profile error:', error.code || error.message);
    if (error.code === 'P2002') {
      return res.status(400).json({ message: 'A business profile with this email already exists.' });
    }
    res.status(500).json({ message: 'Error saving business profile' });
  }
};

const getBusinessProfile = async (req, res) => {
  try {
    const profile = await prisma.businessProfile.findUnique({
      where: { sellerId: req.userId },
    });

    res.status(200).json({
      success: true,
      profile: profile || null,
    });
  } catch (error) {
    console.error('Error fetching business profile:', error);
    res.status(500).json({ message: 'Error fetching business profile' });
  }
};

module.exports = {
  businessProfile,
  getBusinessProfile,
};
