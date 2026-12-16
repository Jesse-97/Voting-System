import { useNavigate } from "react-router-dom";
import React, { useState } from "react";
import "./register.css";
import Toast from "./Toast.js";
import { API_BASE_URL } from "./api.js";

export default function Register() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [repassword, setRePassword] = useState("");
  const [toast, setToast] = useState(null);

  const navigate = useNavigate();

  const handleRePasswordSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!username || !email || !password) {
      setToast({ msg: "Please enter username, email and password", type: "error" });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setToast({ msg: "Enter a valid email address", type: "error" });
      return;
    }
    if (password.length < 8) {
      setToast({ msg: "Password must be at least 8 characters", type: "error" });
      return;
    }
    if (password !== repassword) {
      setToast({ msg: "Passwords do not match", type: "error" });
      return;
    }

    if (!repassword) {
      setToast({ msg: "Please re-enter your password", type: "error" });
      return;
    }


    try {
      const res = await fetch(`${API_BASE_URL}/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ username, email: email.trim(), password }),
      });

      const data = await res.json().catch((err) => {
        console.warn("Could not parse JSON:", err);
        return {};
      });

      if (res.status === 201) {
        setToast({ msg: "Registration successful", type: "success" });
        navigate("/");
      } else {
        setToast({ msg: data.message || "Registration failed", type: "error" });
      }
    } catch (err) {
      console.error("Network error:", err);
      setToast({
        msg: "Network error with server",
        type: "error",
      });
    }
  };

  return (
    <>
      <div className="register-root">
        <div className="video-background">
          <video autoPlay muted loop playsInline preload="auto">
            <source src="/damascus.mp4" type="video/mp4" />
          </video>
        </div>
        <div className="content">
          <div className="register-container">
            <div className="input-container">
              <div className="input-row-container">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 640 640"
                  style={{ width: "25px", height: "25px" }}
                >
                  <path
                    fill="#a3a3a3"
                    d="M320 312C386.3 312 440 258.3 440 192C440 125.7 386.3 72 320 72C253.7 72 200 125.7 200 192C200 258.3 253.7 312 320 312zM290.3 368C191.8 368 112 447.8 112 546.3C112 562.7 125.3 576 141.7 576L498.3 576C514.7 576 528 562.7 528 546.3C528 447.8 448.2 368 349.7 368L290.3 368z"
                  />
                </svg>
                <form onSubmit={handleRePasswordSubmit}>
                  <input
                    type="text"
                    placeholder="Username..."
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                  />
                </form>
              </div>
              <div className="input-row-container">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 640 640"
                  style={{ width: "25px", height: "25px" }}
                >
                  <path
                    fill="#bababa"
                    d="M112 128C85.5 128 64 149.5 64 176C64 191.1 71.1 205.3 83.2 214.4L291.2 370.4C308.3 383.2 331.7 383.2 348.8 370.4L556.8 214.4C568.9 205.3 576 191.1 576 176C576 149.5 554.5 128 528 128L112 128zM64 260L64 448C64 483.3 92.7 512 128 512L512 512C547.3 512 576 483.3 576 448L576 260L377.6 408.8C343.5 434.4 296.5 434.4 262.4 408.8L64 260z"
                  />
                </svg>
                <form onSubmit={handleRePasswordSubmit}>
                  <input
                    type="email"
                    placeholder="Email..."
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </form>
              </div>
              <div className="input-row-container">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 640 640"
                  style={{ width: "25px", height: "25px" }}
                >
                  <path
                    fill="#bababa"
                    d="M256 160L256 224L384 224L384 160C384 124.7 355.3 96 320 96C284.7 96 256 124.7 256 160zM192 224L192 160C192 89.3 249.3 32 320 32C390.7 32 448 89.3 448 160L448 224C483.3 224 512 252.7 512 288L512 512C512 547.3 483.3 576 448 576L192 576C156.7 576 128 547.3 128 512L128 288C128 252.7 156.7 224 192 224z"
                  />
                </svg>
                <form onSubmit={handleRePasswordSubmit}>
                  <input
                    type="password"
                    placeholder="Password..."
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </form>
              </div>
              <div className="input-row-container">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 640 640"
                  style={{ width: "25px", height: "25px" }}
                >
                  <path
                    fill="#bababa"
                    d="M256 160L256 224L384 224L384 160C384 124.7 355.3 96 320 96C284.7 96 256 124.7 256 160zM192 224L192 160C192 89.3 249.3 32 320 32C390.7 32 448 89.3 448 160L448 224C483.3 224 512 252.7 512 288L512 512C512 547.3 483.3 576 448 576L192 576C156.7 576 128 547.3 128 512L128 288C128 252.7 156.7 224 192 224z"
                  />
                </svg>
                <form onSubmit={handleRePasswordSubmit}>
                  <input
                    type="password"
                    placeholder="Re-enter password..."
                    value={repassword}
                    onChange={(e) => setRePassword(e.target.value)}
                  />
                </form>
              </div>
              {toast && (
                <Toast
                  message={toast.msg}
                  type={toast.type}
                  onClose={() => setToast(null)}
                />
              )}
            </div>
            <div className="registeration-container">
              <div className="register-text-container">
                <h2>Already have an account?</h2>
              </div>
              <div className="register-button-container">
                <button onClick={() => navigate("/")}>Login</button>
              </div>
            </div>
          </div>
          <div className="button-container">
            <button onClick={handleRePasswordSubmit}>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 640 640"
                width={"30px"}
                height={"30px"}
              >
                <path
                  fill="#bababa"
                  d="M320 576C461.4 576 576 461.4 576 320C576 178.6 461.4 64 320 64C178.6 64 64 178.6 64 320C64 461.4 178.6 576 320 576zM361 417C351.6 426.4 336.4 426.4 327.1 417C317.8 407.6 317.7 392.4 327.1 383.1L366.1 344.1L216 344.1C202.7 344.1 192 333.4 192 320.1C192 306.8 202.7 296.1 216 296.1L366.1 296.1L327.1 257.1C317.7 247.7 317.7 232.5 327.1 223.2C336.5 213.9 351.7 213.8 361 223.2L441 303.2C450.4 312.6 450.4 327.8 441 337.1L361 417.1z"
                />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
