import React from "react";
import useUserInfo from "../hooks/useUserInfo";
import "./UserListCard.css";

const formatDate = (date) => (date ? new Date(date).toLocaleDateString("en-GB", { timeZone: "UTC" }) : "Unknown");

function UserListCard({ user }) {
    const goGetInfo = useUserInfo(user.name);

    return (
        <div className="user-card">
            <div className="user-card-text">
                <div className="user-card-name">{user.name}</div>
                <div className="user-card-meta">
                    <span>ID {user.userid}</span>
                    <span>{user.editcount ?? 0} edits</span>
                    <span>Joined {formatDate(user.registration)}</span>
                </div>
            </div>
            <button type="button" className="user-card-button" onClick={goGetInfo}>Get Info</button>
        </div>
    );
}

export default UserListCard;