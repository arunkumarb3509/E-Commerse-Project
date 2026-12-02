const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const businessProfile = async (req, res) => {
  const {
    companyName, companyOwnerName, email, whatsappnumber, websiteUrl,
    streetAddress, city, country, state, zipcode, phone
  } = req.body;

  try {
    // Insert into business_profile table
    await prisma.businessProfile.create({
      data: {
        companyName,
        companyOwnerName,
        email,
        whatsappNumber: whatsappnumber,
        websiteUrl,
        streetAddress,
        city,
        country,
        state,
        zipcode,
        phone
      }
    });

    res.status(201).json({ message: 'User registered successfully' , createdBusinesssProfile:true});
  } catch (error) {
    console.error('Business profile error:', error.code || 'UNKNOWN');
    res.status(500).json({ message: 'Error registering user' });
  }
};

module.exports = {
  businessProfile
};
