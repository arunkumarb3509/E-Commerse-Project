const { signInVerifyOtpService } = require('../../../Services/Public Services/signIn_Service/signInVerifyOTP.service');

const signInVerifyOTP = async (req, res) => {
  const { email, otp, guestUserId } = req.body;

  try {
    const result = await signInVerifyOtpService(email, otp, guestUserId);
    return res.status(result.status).json(result.data);
  } catch (error) {
    console.error('Sign-in verification controller error:', error.code || 'UNKNOWN');
    return res.status(500).json({ message: 'Database error' });
  }
};

module.exports = { signInVerifyOTP };
