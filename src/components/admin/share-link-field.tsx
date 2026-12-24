import { CopyButton } from "../copy-button";
import s from "./admin.module.css";

// the entry's short link, made with the entry and never changed
export function ShareLinkField({ link, live }: { link: string; live: boolean }) {
  return (
    <div className={s.field}>
      <span className={s.label}>Share link</span>
      <CopyButton value={link} shown={link.replace(/^https?:\/\//, "")} className={`${s.input} ${s.shareLink} sq`} valueClassName={s.shareLinkText}>
        <span className="visually-hidden">Copy </span>
      </CopyButton>
      <span className={s.hint}>{live ? "Leads here even if the slug changes." : "Works once this is published."}</span>
    </div>
  );
}
