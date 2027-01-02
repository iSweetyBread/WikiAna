import React from "react";
import { Link } from "react-router-dom";
import "./NotFound.css";

function NotFound(){
    return (
        <div className="not-found-container">
            <h1 className="not-found-code">404</h1>
            <h2>Page not found</h2>
            <Link to="/" className="not-found-button">Return to homepage</Link>
        </div>
    );
}

export default NotFound;