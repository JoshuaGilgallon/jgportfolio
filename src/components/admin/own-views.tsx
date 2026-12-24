"use client";

import { useEffect, useState } from "react";
import { ownViews, setOwnViews } from "@/lib/own-views";
import s from "./admin.module.css";

// a browser that opens admin is josh's, so stop counting it unless told otherwise
export function SkipOwnViews() {
  useEffect(() => {
    if (ownViews() === null) setOwnViews("off");
  }, []);
  return null;
}

export function OwnViewsToggle() {
  const [on, setOn] = useState(false);
  // only known in the browser
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => setOn(ownViews() === "on"), []);

  return (
    <label className={`${s.field} ${s.toggleField} sq`}>
      <span className={s.toggleText}>
        <span className={s.toggleLabel}>Count my visits</span>
        <span className={s.hint}>From this browser. Off keeps you out of the numbers.</span>
      </span>
      <input
        type="checkbox"
        role="switch"
        className={s.switch}
        checked={on}
        onChange={(e) => {
          setOn(e.target.checked);
          setOwnViews(e.target.checked ? "on" : "off");
        }}
      />
    </label>
  );
}
