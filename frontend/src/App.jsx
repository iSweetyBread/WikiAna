import React from "react";
import { Routes, Route, Link } from "react-router-dom";
import MainPage from "./pages/MainPage";

// Page importing example
// import Home from ".pages/Home"

function App(){
  return (
    <div>
      <Routes>
        {/* page route example */}
        {/* <Route path="/" element={<Home />} /> */}
        {/* <Route path="*" element={<Home />} /> */}

        <Route path="/" element={<MainPage />} />
      </Routes>
    </div>
  );
}

export default App;