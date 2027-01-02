import React, { useState } from "react";
import UserListTab from "../components/UserListTab";
import UserListBlock from "../components/UserListBlock";
import "./UserList.css";
import BlockedUserListBlock from "../components/BlockedUserListBlock";
import TopEditorListBlock from "../components/TopEditorListBlock";
import TopEditorsTodayBlock from "../components/TopEditorsTodayBlock";

const tabs = [
    {
        id: "all", 
        title: "All users", 
        component: UserListBlock 
    },
    { 
        id: "blocked", 
        title: "Blocked users", 
        component: BlockedUserListBlock 
    },
    { 
        id: "top", 
        title: "Top editors", 
        component: TopEditorListBlock 
    },
    { 
        id: "today", 
        title: "Top editors today", 
        component: TopEditorsTodayBlock 
    },
];

function UserList() {
    const [activeId, setActiveId] = useState(tabs[0].id);

    return (
        <main className="user-list-page">
            <h1>Explore users</h1>

            <div className="user-tabs" role="tablist">
                {tabs.map((tab) => (
                    <button key={tab.id} type="button" role="tab" aria-selected={tab.id === activeId} onClick={() => setActiveId(tab.id)}>
                        {tab.title}
                    </button>
                ))}
            </div>

            {tabs.map((tab) => (
                <UserListTab key={tab.id} active={tab.id === activeId} ContentComponent={tab.component} />
            ))}
        </main>
    );
}

export default UserList;