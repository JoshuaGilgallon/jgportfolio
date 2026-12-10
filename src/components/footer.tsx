import { cacheLife } from "next/cache";
import { site } from "@/lib/site";
import s from "./footer.module.css";

async function Year() {
  "use cache";
  cacheLife("days");
  return <>{new Date().getFullYear()}</>;
}

export function Footer() {
  return (
    // margin-top auto pins it to the bottom on short pages (globals.css)
    <footer className={`page ${s.site}`} data-site-footer>
      <div className={s.footer}>
        <p>
          © <Year /> {site.fullName}
        </p>
      </div>
    </footer>
  );
}
