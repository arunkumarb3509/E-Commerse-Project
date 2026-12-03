const service = require('../../../Services/Private Services/customerLogin_Service/loggedCustomer.service');

const loggedInUserDetails = async (req, res) => {
  const requestedId = parseInt(req.params.userId, 10);

  if (!Number.isInteger(requestedId) || requestedId <= 0) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  if (requestedId !== req.userId) {
    return res.status(403).json({ message: 'Access denied. Cannot view another user profile.' });
  }

  try {
    const loggedUserDetails = await service.getUserDetailsById(req.userId);

    if (!loggedUserDetails) {
      return res.status(404).json({ message: 'loggedUserId not found' });
    }

    const safeData = service.safeJsonStringify(loggedUserDetails);

    res.status(200).json({
      message: 'loggedUser Details Successfully',
      loggedUserDetails: safeData,
    });
  } catch (err) {
    console.error('Error fetching user details:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

const updateSellerDetails = async (req, res) => {
  const requestedId = parseInt(req.params.userId, 10);

  if (!Number.isInteger(requestedId) || requestedId <= 0) {
    return res.status(400).json({ message: 'Invalid user ID' });
  }

  if (requestedId !== req.userId) {
    return res.status(403).json({ message: 'Access denied. Cannot modify another user profile.' });
  }

  try {
    const updatedUser = await service.updateSellerDetailsService(req.userId, req.body);

    if (!updatedUser) {
      return res.status(404).json({ message: 'User not found' });
    }

    const safeData = service.safeJsonStringify(updatedUser);

    res.status(200).json({
      message: 'Profile Updated Successfully',
      loggedUserDetails: safeData,
    });
  } catch (err) {
    console.error('Error updating user details:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

module.exports = {
  loggedInUserDetails,
  updateSellerDetails,
};
