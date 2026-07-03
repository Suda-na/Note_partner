import React from "react";
import { Link } from "react-router-dom";
import "./Auth.scss";

const NotFound = () => {
  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-card__logo">
          <h1>404</h1>
          <p>页面不存在</p>
        </div>
        <div style={{ textAlign: "center", marginTop: "16px" }}>
          <Link to="/note" style={{ color: "#2F80ED" }}>
            返回首页
          </Link>
        </div>
      </div>
    </div>
  );
};

export default NotFound;
