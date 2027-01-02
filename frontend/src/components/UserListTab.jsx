import React, { useState } from "react";

function UserListTab({ active, ContentComponent, contentProps = {} }) {
    const [hasOpened, setHasOpened] = useState(active);
    if (active && !hasOpened) setHasOpened(true);

    return (
        <section role="tabpanel" hidden={!active}>
            {hasOpened && <ContentComponent {...contentProps} />}
        </section>
    );
}

export default UserListTab;