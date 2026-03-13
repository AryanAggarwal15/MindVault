import User from './auth.model.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';


export const signup = async (req, res) => {
  const { name, email, dob, password, confirmPassword } = req.body;

  if (!name || !email || !dob || !password || !confirmPassword)
    return res.status(400).json({ msg: 'Please fill all fields' });

  if (password !== confirmPassword)
    return res.status(400).json({ msg: 'Passwords do not match' });

  
  const passwordRegex = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*])[A-Za-z\d!@#$%^&*]{5,}$/;
  if (!passwordRegex.test(password)) {
    return res.status(400).json({
      msg: 'Password must be at least 5 characters long, contain 1 uppercase letter, 1 number, and 1 special character'
    });
  }

  try {
    let existingUser = await User.findOne({ email });
    if (existingUser)
      return res.status(400).json({ msg: 'Email already registered' });

    const hashedPassword = await bcrypt.hash(password, 10);

    const newUser = new User({
      name,
      email,
      dob,
      password: hashedPassword,
    });

    await newUser.save();

    const token = jwt.sign({ id: newUser._id }, process.env.JWT_SECRET);

    res.status(201).json({
      token,
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        dob: newUser.dob,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};

export const login = async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password)
    return res.status(400).json({ msg: 'Please provide email and password' });

  try {
    const user = await User.findOne({ email });
    if (!user)
      return res.status(400).json({ msg: 'User not found' });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res.status(400).json({ msg: 'Invalid password' });

    
    const isAdmin = user.email === 'anshpvt04@gmail.com';

    const token = jwt.sign(
      { id: user._id, isAdmin },
      process.env.JWT_SECRET,
    );

    res.json({
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        dob: user.dob,
        isAdmin,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ msg: 'Server error' });
  }
};
