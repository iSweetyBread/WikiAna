import React from "react";
import SearchBar from "../components/SearchBar";
import NavigationButton from "../components/NavigationButton";
import "./MainPage.css";

function MainPage(){
    return (
        <div className="mainPage-container">
            <div className="mainPage-content">
                <h1>Welcome!</h1>
                <p>Find the page</p>
                <SearchBar />
                <div className="mainPage-buttons">
                    <NavigationButton title="Most visited pages" to="/" />
                    <NavigationButton title="Random page" to="/" />
                </div>
            </div>
        </div>
    );
}

export default MainPage;