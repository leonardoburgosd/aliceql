import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./app/App";
import { ErdWindowApp } from "./app/ErdWindowApp";
import { disableNativeContextMenu } from "./services/platform/nativeMenuService";
import "./assets/styles/App.css";

const isErdWindow = new URLSearchParams(window.location.search).get("window") === "erd";

disableNativeContextMenu();

ReactDOM.createRoot(document.getElementById("root") as HTMLElement).render(
  <React.StrictMode>
    {isErdWindow ? <ErdWindowApp /> : <App />}
  </React.StrictMode>,
);
