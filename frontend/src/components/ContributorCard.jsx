import React from "react";
import "./ContributorCard.css"
import useUserInfo from "../hooks/useUserInfo";

function ContributorCard({ contrib_name }){
    const goGetInfo = useUserInfo(contrib_name);

    return (
        <div className="contributor-card">
            <div className="contributor-title">{contrib_name}</div>

            <div className="contributor-actions">
                <button className="info-button" onClick={goGetInfo}>Get Info</button>
            </div>
        </div>
    );
}

export default ContributorCard;