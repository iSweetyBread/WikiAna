import React from "react";
import { Link } from "react-router-dom";
import "./Navbar.css";

function Navbar(){
    return (
        <nav className="navbar">
            <Link to="/" className="navbar-logo">WikiAna</Link>

            <div className="navbar-links">
                <Link to="/">Home</Link>
                <Link to="/articles">Article List</Link>
                <Link to="/global/users/">User List</Link>
                <Link to="/global/edits/">Recent Edits</Link>
            </div>
        </nav>
    );
}

export default Navbar;