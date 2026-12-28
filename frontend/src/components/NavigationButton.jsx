import React from "react";
import { useNavigate } from "react-router-dom";
import "./NavigationButton.css";

function NavigationButton({title, to, onClick}){
    const navigate = useNavigate();

    const handleClick = () => {
        if (onClick){
            onClick()
        } else if (to){
            navigate(to);
        }
    };

    return (
        <button type="button" className="navigation-button" onClick={handleClick}>{title}</button>
    );
}

export default NavigationButton;