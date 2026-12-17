import React from "react";
import { MeflixRibbonLogo } from "./Icons.jsx";

export const TopBar = () => {
  return (
    <header className="minimal-topbar">
      <div className="minimal-header-row">
        <MeflixRibbonLogo className="minimal-brand-logo" />
      </div>
    </header>
  );
};
