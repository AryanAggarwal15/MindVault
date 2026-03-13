import React, { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate, useLocation } from "react-router-dom";

const AuthPage = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const computeIsSignUp = () => {
    const fromState = location.state?.mode;
    const fromQuery = new URLSearchParams(location.search).get("mode");
    const mode = (fromState || fromQuery || "").toLowerCase();
    return mode === "signup";
  };

  const [isSignUp, setIsSignUp] = useState(computeIsSignUp);

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    dob: "",
    password: "",
    confirmPassword: "",
  });

  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    setIsSignUp(computeIsSignUp());
  }, [location.key, location.search, location.state]);

  const handleChange = (e) => {
    setFormData((p) => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleSignup = async (e) => {
    e.preventDefault();
    if (formData.password !== formData.confirmPassword) {
      setMessage({ type: "error", text: "Passwords do not match ❌" });
      return;
    }
    try {
      const res = await axios.post("http://localhost:5000/api/auth/signup", formData);
      setMessage({ type: "success", text: "Signup successful ✅" });
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setTimeout(() => navigate("/"), 1500);
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.msg || "Signup failed ❌" });
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await axios.post("http://localhost:5000/api/auth/login", {
        email: formData.email,
        password: formData.password,
      });
      setMessage({ type: "success", text: "Login successful 🎉" });
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("user", JSON.stringify(res.data.user));
      setTimeout(() => navigate("/"), 1500);
    } catch (err) {
      setMessage({ type: "error", text: err.response?.data?.msg || "Login failed ❌" });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-r from-[#0f172a] to-[#312e81]">
      <div className="relative w-[900px] h-[550px] shadow-2xl rounded-3xl overflow-hidden flex bg-white">

        <div
          className={`absolute top-0 left-0 w-1/2 h-full flex flex-col items-center justify-center px-10 transition-all duration-700 ${
            isSignUp ? "-translate-x-full opacity-0" : "translate-x-0 opacity-100"
          }`}
        >
          <form onSubmit={handleLogin} className="w-full flex flex-col items-center text-center">
            <h1 className="text-3xl font-bold text-gray-800 mb-6">Log In</h1>

            {message.text && !isSignUp && (
              <div
                className={`mb-4 px-4 py-2 rounded-lg text-sm font-medium ${
                  message.type === "success"
                    ? "bg-green-100 text-green-700 border border-green-400"
                    : "bg-red-100 text-red-700 border border-red-400"
                }`}
              >
                {message.text}
              </div>
            )}

            <input
              type="email"
              name="email"
              placeholder="Email"
              required
              className="bg-gray-100 px-4 py-3 rounded-lg w-full mb-4 outline-none focus:ring-2 focus:ring-indigo-400"
              onChange={handleChange}
            />
            <input
              type="password"
              name="password"
              placeholder="Password"
              required
              className="bg-gray-100 px-4 py-3 rounded-lg w-full mb-6 outline-none focus:ring-2 focus:ring-indigo-400"
              onChange={handleChange}
            />
            <button
              type="submit"
              className="bg-indigo-600 text-white font-semibold px-10 py-2 rounded-lg shadow-md hover:bg-indigo-700 transition"
            >
              Log In
            </button>
          </form>
        </div>

        
        <div
          className={`absolute top-0 left-0 w-1/2 h-full flex flex-col items-center justify-center px-10 transition-all duration-700 ${
            isSignUp ? "translate-x-0 opacity-100" : "translate-x-full opacity-0"
          }`}
        >
          <form onSubmit={handleSignup} className="w-full flex flex-col items-center text-center">
            <h1 className="text-3xl font-bold text-gray-800 mb-6">Create Account</h1>

            
            {message.text && isSignUp && (
              <div
                className={`mb-4 px-4 py-2 rounded-lg text-sm font-medium ${
                  message.type === "success"
                    ? "bg-green-100 text-green-700 border border-green-400"
                    : "bg-red-100 text-red-700 border border-red-400"
                }`}
              >
                {message.text}
              </div>
            )}

            <input
              type="text"
              name="name"
              placeholder="Full Name"
              required
              className="bg-gray-100 px-4 py-3 rounded-lg w-full mb-3 outline-none focus:ring-2 focus:ring-indigo-400"
              onChange={handleChange}
            />
            <input
              type="email"
              name="email"
              placeholder="Email"
              required
              className="bg-gray-100 px-4 py-3 rounded-lg w-full mb-3 outline-none focus:ring-2 focus:ring-indigo-400"
              onChange={handleChange}
            />
            <input
              type="date"
              name="dob"
              required
              className="bg-gray-100 px-4 py-3 rounded-lg w-full mb-3 outline-none focus:ring-2 focus:ring-indigo-400"
              onChange={handleChange}
            />
            <input
              type="password"
              name="password"
              placeholder="Password"
              required
              pattern="^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*]).{5,}$"
              title="At least 5 chars, 1 uppercase, 1 number, 1 special char"
              className="bg-gray-100 px-4 py-3 rounded-lg w-full mb-3 outline-none focus:ring-2 focus:ring-indigo-400"
              onChange={handleChange}
            />
            <input
              type="password"
              name="confirmPassword"
              placeholder="Confirm Password"
              required
              className="bg-gray-100 px-4 py-3 rounded-lg w-full mb-5 outline-none focus:ring-2 focus:ring-indigo-400"
              onChange={handleChange}
            />
            <button
              type="submit"
              className="bg-indigo-600 text-white font-semibold px-10 py-2 rounded-lg shadow-md hover:bg-indigo-700 transition"
            >
              Sign Up
            </button>
          </form>
        </div>

        <div className="absolute top-0 right-0 w-1/2 h-full bg-gradient-to-r from-indigo-500 to-indigo-700 text-white flex flex-col items-center justify-center px-8 transition-all duration-700">
          {isSignUp ? (
            <>
              <h1 className="text-3xl font-bold mb-4">Welcome Back!</h1>
              <p className="text-sm mb-6 opacity-90">
                Already have an account? Sign in to continue.
              </p>
              <button
                onClick={() => setIsSignUp(false)}
                className="border border-white px-6 py-2 rounded-lg hover:bg-white hover:text-indigo-700 transition"
              >
                Log In
              </button>
            </>
          ) : (
            <>
              <h1 className="text-3xl font-bold mb-4">Hello, Friend!</h1>
              <p className="text-sm mb-6 opacity-90">
                Don’t have an account? Create one and start your journey with us.
              </p>
              <button
                onClick={() => setIsSignUp(true)}
                className="border border-white px-6 py-2 rounded-lg hover:bg-white hover:text-indigo-700 transition"
              >
                Sign Up
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default AuthPage;
