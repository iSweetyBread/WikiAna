import React from "react";
import { Routes, Route } from "react-router-dom";
import MainPage from "./pages/MainPage";
import MainLayout from "./layouts/MainLayout";
import NotFound from "./pages/NotFound";
import ArticlePage from "./pages/ArticlePage";
import ArticleList from "./pages/ArticleList";
import UserPage from "./pages/UserPage";
import UserList from "./pages/UserList";
import RecentEdits from "./pages/RecentEdits";

function App(){
  return (
    <div>
      <Routes>
        <Route element={<MainLayout/>}>
          <Route path="/" element={<MainPage/>}/>
          <Route path="/articles" element={<ArticleList/>}/>
          <Route path="/article/:title/info/" element={<ArticlePage/>}/>
          <Route path="/user/:username/info/" element={<UserPage/>}/>
          <Route path="*" element={<NotFound />}/>
          <Route path="global/users/" element={<UserList/>}/>
          <Route path="global/edits/" element={<RecentEdits/>}/>
        </Route>
      </Routes>
    </div>
  );
}

export default App;