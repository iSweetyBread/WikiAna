import React from "react";
import SearchBar from "../components/SearchBar";
import NavigationButton from "../components/NavigationButton";
import "./MainPage.css";
import useRandomArticle from "../hooks/useRandomArticle";

function MainPage(){
    const goToRandomArticle = useRandomArticle();

    return (
        <div className="mainPage-container">
            <div className="mainPage-content">
                <h1>Welcome!</h1>
                <p>Find the page</p>
                <SearchBar />
                <div className="mainPage-buttons">
                    <NavigationButton title="Most visited pages" to="/articles" />
                    <NavigationButton title="Random page" onClick={goToRandomArticle} />
                </div>
            </div>
        </div>
    );
}

export default MainPage;