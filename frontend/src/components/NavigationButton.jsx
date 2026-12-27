import React from "react";
import { useNavigate } from "react-router-dom";
import "./NavigationButton.css";

function NavigationButton({title, to}){
    const navigate = useNavigate();

    return (
        <button className="navigation-button" onClick={() => navigate(to)}>{title}</button>
    );
}

export default NavigationButton;