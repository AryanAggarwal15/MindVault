import React, { useEffect, useState } from "react";
import BrainImg from "../assets/b.png";
import LaptopImg from "../assets/c.png";
import UploadImg from "../assets/d.png";
import MintImg from "../assets/e.png";
import ShareImg from "../assets/f.png";
import CardImg from "../assets/g.png";
import { useNavigate } from "react-router-dom";

const LandingPage = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);

  useEffect(() => {
    const storedUser = localStorage.getItem("user");
    if (storedUser) {
      setUser(JSON.parse(storedUser));
    }
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    navigate("/");
  };

  return (
    <div className="bg-[rgba(0,1,32,255)] text-white">
      <nav className="w-full flex items-center justify-between px-8 py-4 ">
        <h1 className="text-2xl font-bold hover:text-white">MindVault</h1>
        <div className="flex space-x-10 font-semibold text-sm px-16 text-gray-300">
          <a href="#mission" className="text-xl hover:text-white">
            Mission
          </a>
          <a href="#community" className="text-xl hover:text-white">
            Community
          </a>
          <a href="#beyond" className="text-xl hover:text-white">
            Beyond
          </a>
          <a href="#brain" className="text-xl hover:text-white">
            Brain
          </a>
        </div>

        <div className="flex items-center gap-4">
          {user ? (
            <>
              <span className="text-xl">Welcome, {user.name} 👋</span>
              <button
                onClick={handleLogout}
                className="border border-red-500 rounded-xl px-5 py-2 hover:bg-red-600 text-xl hover:text-white"
              >
                Logout
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => navigate("/auth", { state: { mode: "login" } })}
                className="border border-blue-500 rounded-xl px-5 py-2 hover:bg-[#0d23c8] text-xl hover:text-white"
              >
                Log In
              </button>
              <button
                onClick={() => navigate("/auth", { state: { mode: "signup" } })}
                className="border border-blue-500 hover:bg-[#0d23c8] rounded-xl px-5 py-2 text-xl hover:text-white"
              >
                Sign Up
              </button>
            </>
          )}
        </div>
      </nav>

      <div className="flex items-center justify-center px-6 py-24">
        <section className="w-full max-w-6xl flex flex-col md:flex-row items-center justify-between gap-12">
          <div className="flex-1 text-center md:text-left">
            <h1 className="text-4xl md:text-5xl font-bold mb-4 leading-tight">
              Own Your Knowledge.
              <br />
              Prove Your Originality.
            </h1>
            <p className="text-lg text-gray-300 mb-8 max-w-lg">
              MindVault is an AI + Web3 powered marketplace where creators mint
              their knowledge as NFTs ensuring originality, ownership, and fair
              rewards.
            </p>
            <div className="flex justify-center md:justify-start gap-4">
              <button
                onClick={() => {
                  const storedUser = localStorage.getItem("user");
                  if (storedUser) {
                    navigate("/dashboard"); // Go to Dashboard if logged in
                  } else {
                    navigate("/auth", { state: { mode: "login" } }); // Redirect to login if not
                  }
                }}
                className="bg-[#0d23c8] hover:bg-blue-700 rounded-xl px-7 py-3 font-semibold"
              >
                Dashboard
              </button>
              <button className="border border-blue-500 rounded-xl px-7 py-3 font-semibold text-blue-300 hover:bg-blue-900 hover:text-white">
                Learn More
              </button>
            </div>
          </div>

          <div className="flex-1 flex justify-center md:justify-end relative">
            <div className="absolute w-40 h-40 bg-[#000b5a] rounded-full blur-3xl opacity-60 top-10 right-20"></div>
            <div className="absolute w-28 h-28 bg-[#000b5a] rounded-full blur-2xl opacity-70 top-[-100px] right-[40px]"></div>
            <img src={LaptopImg} alt="Laptop" className="w-64 md:w-80" />
            <img
              src={BrainImg}
              alt="Brain"
              className="absolute top-[-80px] right-[60px] w-32 md:w-40"
            />
          </div>
        </section>
      </div>

      <div className="px-6 py-16 flex justify-center">
        <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-2 gap-12">
          <div>
            <h2 className="text-2xl font-bold mb-6">Problem</h2>
            <ul className="space-y-4 text-gray-300">
              <li className="flex items-start">
                <span className="text-red-500 text-med mr-2">✗</span> Plagiarism
                everywhere
              </li>
              <li className="flex items-start">
                <span className="text-red-500 mr-2">✗</span> Writers don't own
                their work
              </li>
              <li className="flex items-start">
                <span className="text-red-500 mr-2">✗</span> Readers can't
                verify originality
              </li>
            </ul>
          </div>
          <div>
            <h2 className="text-2xl font-bold mb-6">Solution</h2>
            <ul className="space-y-4 text-gray-300">
              <li className="flex items-start">
                <span className="text-green-400 mr-2">✓</span> AI originality
                check
              </li>
              <li className="flex items-start">
                <span className="text-green-400 mr-2">✓</span> Mint
                essays/research as NFTs
              </li>
              <li className="flex items-start">
                <span className="text-green-400 mr-2">✓</span> Transparent
                marketplace with crypto payments
              </li>
            </ul>
          </div>
        </div>
      </div>

      <div className="px-6 py-20 flex justify-center">
        <div className="w-full max-w-6xl grid grid-cols-1 md:grid-cols-2 gap-12 items-center">
          <div>
            <h2 className="text-3xl font-bold mb-10 -mt-56">How It Works</h2>
            <div className="flex justify-between gap-12">
              <div className="flex flex-col items-center text-center">
                <img src={UploadImg} alt="Upload" className="w-12 h-12 mb-2" />
                <p className="font-semibold">Upload content</p>
                <p className="text-gray-400 text-sm">AI checks originality</p>
              </div>
              <div className="flex flex-col items-center text-center">
                <img src={MintImg} alt="Mint NFT" className="w-12 h-12 mb-2" />
                <p className="font-semibold">Mint NFT</p>
                <p className="text-gray-400 text-sm">
                  Ownership + timestamp secured
                </p>
              </div>
              <div className="flex flex-col items-center text-center">
                <img
                  src={ShareImg}
                  alt="Sell or Share"
                  className="w-12 h-12 mb-2"
                />
                <p className="font-semibold">Sell, license, or share</p>
                <p className="text-gray-400 text-sm">on the marketplace</p>
              </div>
            </div>
          </div>
          <div className="flex justify-center">
            <div className="bg-[#01002a] rounded-2xl p-6 w-80 shadow-lg border border-blue-900">
              <img
                src={CardImg}
                alt="NFT Example"
                className="rounded-lg mb-4"
              />
              <h3 className="font-bold text-lg mb-1">
                Quantum Computing: A New Era
              </h3>
              <p className="text-blue-400 font-semibold text-xl mb-1">96%</p>
              <p className="text-gray-400 text-m mb-4">by Alice</p>
              <div className="flex justify-between text-m text-gray-300 mb-4">
                <span>FETH</span>
                <span>0.5 ETH</span>
              </div>
              <button className="bg-[#0d23c8] hover:bg-blue-700 rounded-xl px-5 py-2 w-full font-semibold">
                View Marketplace
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LandingPage;
